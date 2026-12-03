import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { generateDieline } from '../dieline';
import { buildAssembly } from './assembly';
import { computeFitDistance, pieceWorldBounds } from './cameraFraming';
import { foldedBounds } from './foldShape';

function assertBoxFitsCamera(bounds: Box3, dir: [number, number, number]) {
    const viewDir = new Vector3(...dir).normalize();
    const center = bounds.getCenter(new Vector3());
    const dist = computeFitDistance(bounds, viewDir, { fovDeg: 35, aspect: 1 });

    const cam = new PerspectiveCamera(35, 1, 1, dist * 20);
    cam.position.copy(center).addScaledVector(viewDir, dist);
    cam.lookAt(center);
    cam.updateMatrixWorld();

    const { min, max } = bounds;
    for (let ix = 0; ix < 2; ix++) {
        for (let iy = 0; iy < 2; iy++) {
            for (let iz = 0; iz < 2; iz++) {
                const p = new Vector3(ix ? max.x : min.x, iy ? max.y : min.y, iz ? max.z : min.z).project(cam);
                expect(Math.abs(p.x)).toBeLessThanOrEqual(0.85);
                expect(Math.abs(p.y)).toBeLessThanOrEqual(0.8);
                expect(p.z).toBeGreaterThan(-1);
                expect(p.z).toBeLessThan(1);
            }
        }
    }
}

describe('3D camera framing', () => {
    it('fits both folded and flat mailer dielines cleanly inside the 35deg viewport', () => {
        const result = generateDieline({
            style: 'mailer',
            length: 220,
            width: 160,
            depth: 70,
            thickness: 1.5,
            unit: 'mm',
            construction: 'corrugated',
        });

        const folded = foldedBounds(result.panels, 1);
        const flat = foldedBounds(result.panels, 0);

        for (const dir of [
            [0.35, 0.45, 1],
            [-0.35, 0.45, -1],
            [0, 1, 0.0001],
        ] as [number, number, number][]) {
            assertBoxFitsCamera(folded, dir);
            assertBoxFitsCamera(flat, dir);
        }
    });

    it('frames rigid magnetic closure box including hinged open lid', () => {
        const result = generateDieline({
            style: 'rigid-magnetic',
            length: 220,
            width: 160,
            depth: 70,
            thickness: 2,
            unit: 'mm',
            construction: 'rigid',
        });

        for (const progress of [0, 0.9, 1]) {
            const box = new Box3();
            for (const piece of buildAssembly('rigid-magnetic', result, progress, 2)) {
                box.union(pieceWorldBounds(piece));
            }
            assertBoxFitsCamera(box, [0.35, 0.45, 1]);
            assertBoxFitsCamera(box, [0, 1, 0.0001]);
        }
    });
});
