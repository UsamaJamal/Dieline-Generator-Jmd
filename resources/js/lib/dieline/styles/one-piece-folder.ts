import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { folderRoom, folderLocks } from '../flapSpecs';
import { arcPoints, pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/** How much further than its width the locking tab reaches at each side, where it holds behind the slot (mm). */
const HOOK = 2;
/** The tuck strip is this much shorter than the lid half it is on, at each end (mm). */
const STRIP_IN = 0.5;

/** The polygon with the corner `q` between `a` and `b` rounded: the points in place of the corner. */
function rounded(a: Pt, q: Pt, b: Pt, radius: number, steps = 10): Pt[] {
    const unit = (to: Pt) => { const d = Math.hypot(to.x - q.x, to.y - q.y); return { x: (to.x - q.x) / d, y: (to.y - q.y) / d, d }; };
    const [u, v] = [unit(a), unit(b)];
    const half = Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y))) / 2;
    const run = Math.min(radius / Math.tan(half), u.d * 0.98, v.d * 0.98);
    const r = run * Math.tan(half);
    if (r < 0.05) return [q];
    const mid = { x: u.x + v.x, y: u.y + v.y };
    const long = Math.hypot(mid.x, mid.y);
    const c = pt(q.x + (mid.x / long) * (r / Math.sin(half)), q.y + (mid.y / long) * (r / Math.sin(half)));
    const from = Math.atan2(q.y + u.y * run - c.y, q.x + u.x * run - c.x);
    let turn = Math.atan2(q.y + v.y * run - c.y, q.x + v.x * run - c.x) - from;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    return arcPoints(c, r, from, from + turn, steps);
}

/**
 * FEFCO 0416 one piece folder with dust and tuck flaps (Pacdora 151110, from its 155 × 155 × 52 mm sheet in 1.5 mm
 * E-flute; docs/pacdora-reverse-engineering/fefco-0416-151110.md). The base is in the middle with a wall on each
 * side; the left and right walls carry half the lid each, with a support tab at both ends that goes inside the
 * front and back walls. In paperboard the left half also has a locking tab, and the right half a tuck strip with
 * the slot for it. Sized crease to crease.
 */
export function generateOnePieceFolder(params: BoxParams): DielineResult {
    const { L, W, D: H, t } = dims(params);
    const f = resolveFlaps(params);
    const o = f.foldOffset;
    const lid = f.lidDepth;
    const panels: Panel[] = [{ id: 'base', name: 'Base', polygon: [pt(0, 0), pt(L, 0), pt(L, W), pt(0, W)], foldAngle: 0, side: 'outside' }];

    // The relief at the base's corners: a circle that starts at the corner, then a line to the corner flap's edge.
    const r = f.relief;
    const nx = f.notchWidth;
    const far = Math.hypot(o - nx, r - nx);
    // Seen from the circle's middle, `up` out along the wall: the way to the flap's corner, then to where a line from it touches.
    const touch = Math.atan2(nx - r, o - nx) - Math.acos(Math.min(1, r / far));
    const cross = Math.asin(Math.sqrt(Math.max(0, r * r - o * o)) / r);
    const round4 = (from: number, to: number) => Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 8).map((a) => ({ x: r * Math.cos(a), up: r + r * Math.sin(a) }));

    for (const [name, Name, sy] of [['back', 'Back', -1], ['front', 'Front', 1]] as const) {
        const y = (up: number) => (sy < 0 ? -up : W + up);
        const wall = `wall-${name}`;
        const left = round4(-Math.PI / 2, cross).map((q) => pt(q.x, y(q.up)));
        const right = left.map((q) => pt(L - q.x, q.y));
        panels.push({
            id: wall, name: `${Name} Wall`, polygon: [...left, pt(o, y(H)), pt(L - o, y(H)), ...right.reverse()],
            hinge: hinge(pt(0, y(0)), pt(L, y(0))), parentId: 'base', foldAngle: 90, foldStage: [0, 0.2], side: 'outside',
        });
        for (const [side, Side, sx] of [['left', 'Left', 1], ['right', 'Right', -1]] as const) {
            const x = (v: number) => (sx > 0 ? v : L - v);
            const relief = round4(cross, touch).map((q) => pt(x(q.x), y(q.up)));
            panels.push({
                id: `corner-${side}-${name}`, name: `${Name} ${Side} Corner Flap`,
                polygon: [...relief, pt(x(o - nx), y(nx)), pt(x(o - f.cornerFlap), y(nx)), pt(x(o - f.cornerFlap), y(H - o)), pt(x(0), y(H - o)), pt(x(o), y(H))],
                hinge: hinge(relief[0], pt(x(o), y(H))), parentId: wall, foldAngle: 90, foldStage: [0.2, 0.38], side: 'outside',
            });
        }
    }

    const locks = folderLocks(t);
    for (const [side, Side, sx] of [['left', 'Left', -1], ['right', 'Right', 1]] as const) {
        /** `out` from the base's side. */
        const at = (out: number, y: number) => pt(sx < 0 ? -out : L + out, y);
        const half = `lid-${side}`;
        const edge = H + lid;
        panels.push(
            { id: `wall-${side}`, name: `${Side} Wall`, polygon: [at(0, 0), at(H, 0), at(H, W), at(0, W)], hinge: hinge(at(0, 0), at(0, W)), parentId: 'base', foldAngle: 90, foldStage: [0.38, 0.56], side: 'outside' },
            {
                id: half, name: `${Side} Lid Half`, polygon: [at(H, 0), at(H + o, o), at(edge, o), at(edge, W - o), at(H + o, W - o), at(H, W)],
                hinge: hinge(at(H, 0), at(H, W)), parentId: `wall-${side}`, foldAngle: 90, foldStage: side === 'right' ? [0.62, 0.78] : [0.78, 0.94], side: 'outside',
            },
        );
        for (const [name, Name, end] of [['back', 'Back', false], ['front', 'Front', true]] as const) {
            const y = (up: number) => (end ? W - o + up : o - up);
            const lean = f.sideTab * Math.tan((f.tabAngle * Math.PI) / 180);
            const [a, b, c, d] = [at(edge, y(0)), at(edge - lean, y(f.sideTab)), at(H + o, y(f.sideTab)), at(H + o, y(0))];
            panels.push({
                id: `support-${side}-${name}`, name: `${Side} ${Name} Support Tab`, polygon: [a, ...rounded(a, b, c, f.cornerRadius), ...rounded(b, c, d, f.cornerRadius), d],
                hinge: hinge(a, d), parentId: half, foldAngle: 90, foldStage: [0.5, 0.62], side: 'outside',
            });
        }
        if (!locks) continue;
        const mid = W / 2;
        if (side === 'left') {
            const [root, hook, tip] = [f.tab / 2, f.lockTab / 2 + HOOK, f.tongueTip / 2];
            const half4 = (s: 1 | -1) => [at(edge, mid + s * root), at(edge + f.lockGap, mid + s * hook), ...rounded(at(edge + f.lockGap, mid + s * hook), at(edge + f.lockLength, mid + s * tip), at(edge + f.lockLength, mid), f.tabRadius)];
            panels.push({ id: 'lock-tab', name: 'Locking Tab', polygon: [...half4(-1), ...half4(1).reverse()], hinge: hinge(at(edge, mid - root), at(edge, mid + root)), parentId: half, foldAngle: 5, foldStage: [0.94, 1], side: 'outside' });
        } else {
            const [y0, y1] = [o + STRIP_IN, W - o - STRIP_IN];
            const end = edge + f.closure;
            const [s0, s1, cap] = [mid - f.slotLength / 2, mid + f.slotLength / 2, f.slotHeight / 2];
            const slot = [at(edge, s0 + cap), ...arcPoints(at(edge + cap, s0 + cap), cap, Math.PI, 2 * Math.PI, 12), ...arcPoints(at(edge + cap, s1 - cap), cap, 0, Math.PI, 12)];
            panels.push({
                id: 'tuck-strip', name: 'Tuck Flap',
                polygon: [at(edge, y0), ...rounded(at(edge, y0), at(end, y0), at(end, mid), f.closureRadius), ...rounded(at(end, mid), at(end, y1), at(edge, y1), f.closureRadius), at(edge, y1)],
                holes: [slot.slice(1)], hinge: hinge(at(edge, y0), at(edge, y1)), parentId: half, foldAngle: 3, foldStage: [0.56, 0.62], side: 'outside',
            });
        }
    }

    const room = folderRoom(t);
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    return buildDielineResult(panels, {
        bleed: f.bleed,
        // The bleed goes round the sheet, not into the slot.
        sizes: {
            inner: size(L - 2 * t - room, W - 2 * t - room, H - room),
            knife: size(L, W, H),
            outer: size(L + 2 * t - room, W + 2 * t - room, H + 2 * t - room),
            foldOffset: round(o, 2),
        },
    });
}
