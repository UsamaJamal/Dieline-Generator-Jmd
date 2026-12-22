import type { ResolvedFinishProps } from '@/lib/three/materials';
import type { Texture } from 'three';
import { DoubleSide, FrontSide } from 'three';

export const EDGE_COLOR = '#d6cfc4';
export const CORRUGATED_EDGE_TINT = '#f5ede0';

/**
 * The three materials of a board panel mesh: inside face (group 0), cut edges (group 1) and
 * printed outside face (group 2), with optional plain joins/covered seams (group 3). Shared by flat (FoldedBox) and bending (BentPanels) panels.
 */
export default function PanelMaterials({
    insideColor,
    outsideColor,
    insideTexture,
    outsideTexture,
    bumpMap,
    edgeMap,
    edgeColor,
    plainEdgeColor,
    finish,
    translucent,
    xRay,
    transparentPanel,
    selected,
    doubleSidedEdges = false,
}: {
    insideColor: string;
    outsideColor: string;
    insideTexture?: Texture | null;
    outsideTexture?: Texture | null;
    bumpMap?: Texture | null;
    edgeMap: Texture | null;
    /** Cut edges covered with wrap paper (rigid boxes): its colour. They may lie in the plane of the next panel's face, which then wins. */
    edgeColor?: string;
    plainEdgeColor?: string;
    finish?: ResolvedFinishProps;
    translucent: boolean;
    xRay?: boolean;
    transparentPanel?: boolean;
    selected: boolean;
    /** Edge walls built without a fixed winding (bent meshes) are lit from both sides. */
    doubleSidedEdges?: boolean;
}) {
    // Always pass all three values: R3F does not reset a prop that disappears, so spreading {}
    // when X-Ray / Transparent is turned off left the box see-through.
    const transparency = {
        transparent: translucent,
        opacity: xRay ? 0.28 : transparentPanel ? 0.45 : 1,
        depthWrite: !translucent,
    };
    const highlight = { emissive: selected ? '#18776d' : '#000000', emissiveIntensity: selected ? 0.25 : 0 };
    return (
        <>
            {/* three.js compiles opaque materials with alpha forced to 1 and does not recompile when
                `transparent` flips, so the materials are remounted (key) when translucency changes. */}
            <meshStandardMaterial
                key={`m0-${translucent}-${insideTexture?.uuid ?? 'flat'}`}
                attach="material-0"
                color={insideTexture ? '#ffffff' : insideColor}
                map={insideTexture ?? null}
                roughness={0.9}
                wireframe={xRay}
                {...transparency}
                {...highlight}
            />
            <meshStandardMaterial
                key={`m1-${translucent}-${edgeMap?.uuid ?? 'plain'}`}
                attach="material-1"
                color={edgeColor ?? (edgeMap ? CORRUGATED_EDGE_TINT : EDGE_COLOR)}
                polygonOffset={!!edgeColor}
                polygonOffsetFactor={edgeColor ? 1 : 0}
                polygonOffsetUnits={edgeColor ? 1 : 0}
                map={edgeMap}
                roughness={0.95}
                side={doubleSidedEdges ? DoubleSide : FrontSide}
                wireframe={xRay}
                {...transparency}
            />
            {plainEdgeColor && (
                <meshStandardMaterial
                    key={`m3-${translucent}`}
                    attach="material-3"
                    color={plainEdgeColor}
                    roughness={0.95}
                    wireframe={xRay}
                    {...transparency}
                />
            )}
            <meshPhysicalMaterial
                // A map or bump map appearing/changing needs a shader recompile: remount rather
                // than leave three on a no-texture program (which otherwise renders solid white).
                key={`m2-${translucent}-${bumpMap?.uuid ?? 'flat'}-${outsideTexture?.uuid ?? 'flat'}`}
                attach="material-2"
                color={outsideTexture ? (finish?.foilTint ?? '#ffffff') : outsideColor}
                map={outsideTexture ?? null}
                bumpMap={bumpMap ?? null}
                bumpScale={finish?.bumpScale ?? 0}
                roughness={finish?.roughness ?? 0.8}
                metalness={finish?.metalness ?? 0}
                clearcoat={finish?.clearcoat ?? 0}
                clearcoatRoughness={finish?.clearcoatRoughness ?? 0.4}
                wireframe={xRay}
                {...transparency}
                {...highlight}
            />
        </>
    );
}
