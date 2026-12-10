import { Vector3 } from 'three';
import type { Panel } from '../../types/design';
import { pointInPolygon } from '../dieline/geometry';
import { buildFoldTree, panelMatrices, toWorld } from './foldTree';

/** Flex only the locking tips in the 3D preview, keeping the printed dieline intact. */
export function burgerClipOffsets(panels: Panel[], progress: number, thickness: number): Map<number, Vector3> {
    const out = new Map<number, Vector3>();
    if (progress <= 0.85 || !panels.some((p) => p.id === 'back-upper') || !panels.some((p) => p.id === 'lid-corner-left')) return out;
    const front = panels.find((p) => p.id === 'front');
    if (!front || front.polygon.length !== 12) return out;
    const matrices = panelMatrices(buildFoldTree(panels), 1);
    const frontMatrix = matrices.get(front.id);
    if (!frontMatrix) return out;
    const t = Math.min(1, (progress - 0.85) / 0.15);
    const blend = t * t * (3 - 2 * t);
    for (const [side, indices] of [['left', [4 + 4, 5 + 4]], ['right', [4, 5]]] as const) {
        const wall = panels.find((p) => p.id === `lid-${side}`);
        const wm = wall && matrices.get(wall.id);
        if (!wall || !wm) continue;
        const intoWall = wm.clone().invert().multiply(frontMatrix);
        const intoFront = intoWall.clone().invert();
        const cx = wall.polygon.reduce((s, p) => s + p.x, 0) / wall.polygon.length;
        const cy = wall.polygon.reduce((s, p) => s + p.y, 0) / wall.polygon.length;
        for (const index of indices) {
            const original = toWorld(front.polygon[index]);
            const target = original.clone().applyMatrix4(intoWall);
            let x = -target.x, y = target.z;
            if (!pointInPolygon({ x, y }, wall.polygon)) {
                let best = Infinity, bx = x, by = y;
                wall.polygon.forEach((a, i) => {
                    const b = wall.polygon[(i + 1) % wall.polygon.length];
                    const dx = b.x - a.x, dy = b.y - a.y;
                    const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
                    const px = a.x + u * dx, py = a.y + u * dy;
                    const dist = Math.hypot(px - x, py - y);
                    if (dist < best) { best = dist; bx = px; by = py; }
                });
                const d = Math.hypot(cx - bx, cy - by) || 1;
                x = bx + (cx - bx) * Math.min(0.5, d) / d;
                y = by + (cy - by) * Math.min(0.5, d) / d;
            }
            target.set(-x, Math.max(target.y, thickness + 0.2), y).applyMatrix4(intoFront).sub(original).multiplyScalar(blend);
            out.set(index, target);
        }
    }
    return out;
}
