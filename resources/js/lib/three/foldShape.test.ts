import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from '../dieline';
import { foldShape, rulingDirection } from './foldShape';
import { tessellate } from './tessellate';

describe('curved-crease flaps', () => {
    const params: BoxParams = { style: 'pillow', length: 118, width: 70, depth: 25, thickness: 0.5, unit: 'mm', construction: 'folding' };
    const { panels } = generateDieline(params);
    const flaps = panels.filter((p) => p.hingePath && p.parentId);

    /**
     * Worst angle (degrees) between a mesh triangle and the surface normals at its corners, over the
     * mesh the 3D view draws. A closing flap whose points turn inconsistently (some barely, some the
     * other way round) shows here as triangles at right angles to their own normals: on screen, a
     * row of dark teeth along the end of the box (39–90°). A flap on its way bends a little out of
     * true (up to ~21° on the big lens flaps of a pillow box): that is the smooth part of the motion.
     */
    const worstTilt = (id: string, progress: number) => {
        const flap = panels.find((p) => p.id === id)!;
        const shape = foldShape(panels, progress);
        const mesh = tessellate(flap.polygon, flap.holes, 4, rulingDirection(panels, id) ?? undefined);
        const placed = mesh.points.map((p) => shape.place(id, p));
        let worst = 0;
        for (let t = 0; t < mesh.triangles.length; t += 3) {
            const [a, b, c] = [0, 1, 2].map((k) => placed[mesh.triangles[t + k]]);
            const face = b.point.clone().sub(a.point).cross(c.point.clone().sub(a.point));
            // Slivers along the crease (under 1 mm²) have no reliable face normal of their own.
            if (face.length() < 2) continue;
            face.normalize();
            for (const v of [a, b, c]) worst = Math.max(worst, (Math.acos(Math.min(1, face.dot(v.normal))) * 180) / Math.PI);
        }
        return worst;
    };

    it('stay smooth all the way while the ends close', () => {
        expect(flaps.length).toBe(8);
        for (const flap of flaps) {
            for (let progress = 0.6; progress <= 1.0001; progress += 0.02) {
                expect(worstTilt(flap.id, progress), `${flap.id} at ${progress.toFixed(2)}`).toBeLessThan(25);
            }
        }
    });
});
