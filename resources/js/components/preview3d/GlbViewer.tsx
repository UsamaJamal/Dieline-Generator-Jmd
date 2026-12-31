import { extractUvLayoutFromObject } from '@/lib/three/glbUv';
import type { ResolvedFinishProps } from '@/lib/three/materials';
import type { UvFace } from '@/types/design';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { Box3, CanvasTexture, DoubleSide, Mesh, MeshPhysicalMaterial, SRGBColorSpace, Vector3, type Group, type Material, type Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

type Props = {
    glbUrl: string;
    extent?: number;
    textureCanvas?: HTMLCanvasElement | null;
    textureVersion?: number;
    reliefCanvas?: HTMLCanvasElement | null;
    bumpMap?: Texture | null;
    finishProps: ResolvedFinishProps;
    outsideColor: string;
    xRay?: boolean;
    transparent?: boolean;
    selectedPanelId: string | null;
    onSelectPanel?: (id: string | null) => void;
    onUvLayoutExtracted?: (uvLayout: UvFace[]) => void;
    onLoadError?: (message: string) => void;
};

/** Disposes every geometry and material inside a Three.js scene subtree. */
function disposeObject3D(root: Group) {
    root.traverse((obj) => {
        const mesh = obj as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
            if (!m) continue;
            m.dispose();
        }
    });
}

/**
 * Renders an uploaded GLB/glTF 3D model inside the R3F scene, extracts its UV layout
 * for the 2D canvas, and maps the live 2D Fabric texture onto the model's UVs.
 */
export default function GlbViewer({
    glbUrl,
    extent = 160,
    textureCanvas,
    textureVersion = 0,
    reliefCanvas,
    bumpMap,
    finishProps,
    outsideColor,
    xRay = false,
    transparent = false,
    selectedPanelId,
    onSelectPanel,
    onUvLayoutExtracted,
    onLoadError,
}: Props) {
    const [modelGroup, setModelGroup] = useState<Group | null>(null);
    // The preview draws only when asked, and the model's materials are changed in place below.
    const invalidate = useThree((s) => s.invalidate);
    useEffect(() => invalidate());

    // Load and normalize the GLB model whenever glbUrl changes.
    useEffect(() => {
        let cancelled = false;
        let loadedRoot: Group | null = null;
        const loader = new GLTFLoader();

        loader.load(
            glbUrl,
            (gltf) => {
                if (cancelled) {
                    disposeObject3D(gltf.scene);
                    return;
                }
                const root = gltf.scene;
                const box = new Box3().setFromObject(root);
                const size = box.getSize(new Vector3());
                const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                const scale = extent / maxDim;
                root.scale.setScalar(scale);

                // Recompute bounds after scaling so model sits centred at X/Z=0 and bottom at Y=0.
                root.updateMatrixWorld(true);
                const scaledBox = new Box3().setFromObject(root);
                const center = scaledBox.getCenter(new Vector3());
                root.position.set(-center.x, -scaledBox.min.y, -center.z);

                let meshIdx = 0;
                root.traverse((obj) => {
                    const mesh = obj as Mesh;
                    if (!mesh.isMesh) return;
                    mesh.castShadow = true;
                    mesh.receiveShadow = true;
                    if (mesh.geometry.getAttribute('uv')) {
                        meshIdx += 1;
                        mesh.userData.uvFaceId = `uv-face-${meshIdx}`;
                    }
                });

                const uvFaces = extractUvLayoutFromObject(root);
                onUvLayoutExtracted?.(uvFaces);

                loadedRoot = root;
                setModelGroup(root);
            },
            undefined,
            (err) => {
                if (cancelled) return;
                const msg = err instanceof Error ? err.message : 'Failed to load 3D GLB model.';
                onLoadError?.(msg);
            },
        );

        return () => {
            cancelled = true;
            if (loadedRoot) {
                disposeObject3D(loadedRoot);
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [glbUrl, extent]);

    // glTF UV coordinates use top-left origin -> flipY must be false.
    const mapTexture = useMemo(() => {
        if (!textureCanvas) return null;
        const t = new CanvasTexture(textureCanvas);
        t.colorSpace = SRGBColorSpace;
        t.flipY = false;
        t.anisotropy = 8;
        return t;
    }, [textureCanvas]);

    useEffect(() => {
        if (mapTexture) mapTexture.needsUpdate = true;
    }, [mapTexture, textureVersion]);
    useEffect(() => () => mapTexture?.dispose(), [mapTexture]);

    const reliefTexture = useMemo(() => {
        if (!reliefCanvas) return null;
        const t = new CanvasTexture(reliefCanvas);
        t.flipY = false;
        return t;
    }, [reliefCanvas]);

    useEffect(() => {
        if (reliefTexture) reliefTexture.needsUpdate = true;
    }, [reliefTexture, textureVersion]);
    useEffect(() => () => reliefTexture?.dispose(), [reliefTexture]);

    // Sync materials onto the GLB meshes when texture, finish, xRay, or selection changes.
    useEffect(() => {
        if (!modelGroup) return;
        const translucent = transparent || xRay;
        const createdMaterials: Material[] = [];

        modelGroup.traverse((obj) => {
            const mesh = obj as Mesh;
            if (!mesh.isMesh) return;
            const faceId = mesh.userData.uvFaceId as string | undefined;
            const selected = !!faceId && faceId === selectedPanelId;

            const mat = new MeshPhysicalMaterial({
                color: mapTexture ? (finishProps.foilTint ?? '#ffffff') : (finishProps.foilTint ?? outsideColor),
                map: mapTexture ?? null,
                bumpMap: reliefTexture ?? bumpMap ?? null,
                bumpScale: reliefTexture ? 4 : finishProps.bumpScale,
                roughness: finishProps.roughness,
                metalness: finishProps.metalness,
                clearcoat: finishProps.clearcoat,
                clearcoatRoughness: finishProps.clearcoatRoughness,
                wireframe: xRay,
                transparent: translucent,
                opacity: xRay ? 0.3 : transparent ? 0.5 : 1,
                depthWrite: !translucent,
                side: DoubleSide,
                emissive: selected ? '#18776d' : '#000000',
                emissiveIntensity: selected ? 0.25 : 0,
            });
            mesh.castShadow = !translucent;
            const old = mesh.material;
            mesh.material = mat;
            createdMaterials.push(mat);

            // Dispose replaced materials on update.
            const oldMats = Array.isArray(old) ? old : [old];
            for (const om of oldMats) om?.dispose?.();
        });

        return () => {
            for (const m of createdMaterials) m.dispose();
        };
    }, [modelGroup, mapTexture, reliefTexture, bumpMap, finishProps, outsideColor, xRay, transparent, selectedPanelId]);

    if (!modelGroup) return null;

    return (
        <primitive
            object={modelGroup}
            onClick={(e: { stopPropagation: () => void; object: Mesh }) => {
                e.stopPropagation();
                const faceId = e.object?.userData?.uvFaceId as string | undefined;
                if (faceId) onSelectPanel?.(faceId);
            }}
        />
    );
}
