import { Vector3 } from 'three';
import type { Panel } from '../../types/design';
import { pointInPolygon } from '../dieline/geometry';
import { buildFoldTree, panelMatrices, toWorld } from './foldTree';

/**
 * The burger box's front wall and its two locking hooks: the points further out than the inner end of
 * the slot that cuts each hook free, with that slot's x. Undefined for other boxes.
 */
function frontHooks(panels: Panel[]) {
    if (!panels.some((p) => p.id === 'back-upper') || !panels.some((p) => p.id === 'lid-corner-left')) return undefined;
    const front = panels.find((p) => p.id === 'front');
    const crease = panels.find((p) => p.id === 'corner-front-left')?.hinge;
    if (!front?.hinge || !crease) return undefined;
    const middle = (front.hinge.a.x + front.hinge.b.x) / 2;
    const end = Math.max(crease.a.y, crease.b.y) + 0.01;
    const past = front.polygon.flatMap((p, i) => (p.y > end ? [{ i, x: p.x }] : []));
    const left = past.filter((p) => p.x < middle);
    const right = past.filter((p) => p.x > middle);
    const slot = { left: Math.max(...left.map((p) => p.x)), right: Math.min(...right.map((p) => p.x)) };
    return {
        front,
        slot,
        left: left.filter((p) => p.x < slot.left - 0.01).map((p) => p.i),
        right: right.filter((p) => p.x > slot.right + 0.01).map((p) => p.i),
    };
}

/** The panels with the burger box's hooks cut off: they flex (below), so they cannot be checked as flat board. */
export function withoutBurgerHooks(panels: Panel[]): Panel[] {
    const hooks = frontHooks(panels);
    if (!hooks) return panels;
    const { front, slot, left, right } = hooks;
    const polygon = front.polygon.map((p, i) => (left.includes(i) ? { ...p, x: slot.left } : right.includes(i) ? { ...p, x: slot.right } : p));
    return panels.map((p) => (p === front ? { ...p, polygon } : p));
}

/** Flex only the locking tips in the 3D preview, keeping the printed dieline intact. */
export function burgerClipOffsets(panels: Panel[], progress: number, thickness: number): Map<number, Vector3> {
    const out = new Map<number, Vector3>();
    const hooks = progress > 0.85 ? frontHooks(panels) : undefined;
    if (!hooks) return out;
    const { front } = hooks;
    const matrices = panelMatrices(buildFoldTree(panels), 1);
    const frontMatrix = matrices.get(front.id);
    if (!frontMatrix) return out;
    const t = Math.min(1, (progress - 0.85) / 0.15);
    const blend = t * t * (3 - 2 * t);
    for (const side of ['left', 'right'] as const) {
        const wall = panels.find((p) => p.id === `lid-${side}`);
        const wm = wall && matrices.get(wall.id);
        if (!wall || !wm) continue;
        const intoWall = wm.clone().invert().multiply(frontMatrix);
        const intoFront = intoWall.clone().invert();
        // The wall is concave where its tooth meets the lip. A vertex
        // average can pull the projected tip back out across that edge,
        // and changes as the fillet gets more samples. Aim down the
        // centre of the tooth towards the middle of the wall instead.
        const tooth = wall.polygon.reduce((a, b) => a.y < b.y ? a : b);
        const cx = tooth.x;
        const cy = wall.hinge ? (wall.hinge.a.y + wall.hinge.b.y) / 2 : tooth.y;
        for (const index of hooks[side]) {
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
