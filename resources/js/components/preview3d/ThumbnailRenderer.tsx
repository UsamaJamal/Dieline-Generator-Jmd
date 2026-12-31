import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Box3, Vector3, type PerspectiveCamera } from 'three';
import { buildAssembly } from '@/lib/three/assembly';
import { pieceWorldBounds, computeFitDistance } from '@/lib/three/cameraFraming';
import { isSteppedCarton } from '@/lib/dieline/boardRange';
import { sizeToMm } from '@/lib/dieline/geometry';
import { foldedThickness } from '@/lib/dieline/styles/sixGrid204030Profile';
import type { BoxParams, DielineResult } from '@/types/design';
import FoldedBox from './FoldedBox';

/** `fold`: how far it is shut (1, the default: all the way); colours default to plain grey board; `light` brightens it. */
export type ThumbnailLook = { fold?: number; outside?: string; inside?: string; light?: number };
type Job = { id: number; params: BoxParams; result: DielineResult; look?: ThumbnailLook };

function RenderJob({ job, onReady }: { job: Job; onReady: (id: number, image: string) => void }) {
    const { gl, scene, camera } = useThree();
    const frames = useRef(0);
    const thickness = isSteppedCarton(job.params.style) ? foldedThickness(job.params) : sizeToMm(job.params.thickness, job.params);
    const pieces = useMemo(() => buildAssembly(job.params.style, job.result, job.look?.fold ?? 1, thickness), [job, thickness]);
    useEffect(() => {
        frames.current = 0;
        const bounds = new Box3();
        pieces.forEach((piece) => bounds.union(pieceWorldBounds(piece)));
        if (bounds.isEmpty()) return;
        const centre = bounds.getCenter(new Vector3());
        const direction = new Vector3(0.65, 0.65, 1).normalize();
        const perspective = camera as PerspectiveCamera;
        const distance = computeFitDistance(bounds, direction, { fovDeg: perspective.fov, aspect: 1, fillX: 0.90, fillY: 0.92 });
        perspective.near = Math.max(distance / 1000, 0.01);
        perspective.far = Math.max(distance * 20, 1000);
        perspective.position.copy(centre).addScaledVector(direction, distance);
        perspective.lookAt(centre);
        perspective.updateProjectionMatrix();
    }, [camera, pieces]);
    useFrame(() => {
        if (++frames.current !== 3) return;
        gl.render(scene, camera);
        onReady(job.id, gl.domElement.toDataURL('image/webp', 0.92));
    });
    return <>{pieces.map((piece) => <FoldedBox key={piece.key} result={piece.result} skin={piece.skin} outsideLinesOnly={piece.outsideLinesOnly} orientation={piece.orientation} position={piece.position} scale={piece.scale} plainEdges={piece.plainEdges} seam={piece.seam} hingeRotation={piece.hingeRotation} progress={piece.fold} thickness={piece.thickness ?? thickness} construction={job.params.construction} outsideColor={job.look?.outside ?? '#e9edf0'} insideColor={job.look?.inside ?? '#e9edf0'} faceColors={{}} selectedPanelId={null} />)}</>;
}

export default function ThumbnailRenderer({ job, onReady, dpr = 1 }: { job: Job | null; onReady: (id: number, image: string) => void; dpr?: number }) {
    const light = job?.look?.light ?? 1;
    return <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, width: 256, height: 256, pointerEvents: 'none' }}>
        <Canvas camera={{ fov: 35 }} gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }} dpr={dpr}>
            <hemisphereLight args={['#ffffff', '#aab3bc', 1.1 * light]} />
            <directionalLight position={[-300, 600, 450]} intensity={1.5 * light} />
            <directionalLight position={[400, 200, 300]} intensity={0.5 * light} />
            {job && <RenderJob key={job.id} job={job} onReady={onReady} />}
        </Canvas>
    </div>;
}
