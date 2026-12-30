import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { folderRoom, snapBackBoard } from '../flapSpecs';
import { pt, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { lockDiagonal, lockInset, longLockFlap, sideLockFlap, wallFoot, type AutoLockSizes } from './auto-lock-flaps';
import { dims, fillet, hinge } from './parts';

/**
 * Tuck end box with a slanting top and an auto lock bottom (Pacdora 105110). The back's right corner is the highest, the
 * front's far one the lowest; the top is one flat plane, so the lid over it is a parallelogram.
 *
 *   ( lid + tuck, slanting )  dust flap              dust flap
 *   [glue][back]              [side 1]    [front]    [side 2]
 *         auto lock           side flap   auto lock  side flap
 *
 * From Hassan's own .ai of its 120.6 × 80.6 × 161.1 mm Manufacture sheet in 350 g white, and the measurements of other
 * sizes and boards on its canvas (docs/pacdora-reverse-engineering/front-open-105110.md). It has no Details panel there,
 * so no size of a flap can be set.
 */
const DEG = Math.PI / 180;

const STAGES: Record<string, [number, number]> = {
    'side-1': [0, 0.12], front: [0.04, 0.2], glue: [0.1, 0.2], 'side-2': [0.18, 0.32],
    'bottom-side-1': [0.34, 0.46], 'bottom-side-2': [0.34, 0.46], 'bottom-back': [0.42, 0.56], 'bottom-front': [0.42, 0.56],
    'top-dust-1': [0.58, 0.7], 'top-dust-2': [0.58, 0.7], 'top-tuck': [0.7, 0.8], 'top-lid': [0.78, 1],
};
/** What follows the board, read at 0.2 to 5 mm: how far the back's crease lies over the other walls' tops, the trim at the glue joint and the corner cuts at the foot. */
function frontOpenBoard(t: number) {
    const { corner, trim } = snapBackBoard(t);
    const lift = t <= 2 ? t : Math.max(2, t / 2 + 0.5);
    return t > 4.5 ? { lift, trim: 2, corner: { radius: 3, raise: 2 } } : { lift, trim, corner };
}

/** How high the front's low corner stands: 100 mm, but no further down than one and a half widths. */
export const frontOpenLow = (W: number, H: number) => Math.max(Math.min(100, H), H - 1.5 * W);

/** The slope of the top; `step` is how far the back's crease lies over the sides' tops. The fall per millimetre along the walls, and in degrees the slant and the lid's lean off a right angle. */
export function frontOpenSlope(L: number, W: number, H: number, step: number) {
    const fall = (H - step - frontOpenLow(W, H)) / (L + W);
    const slant = Math.atan(fall);
    // Two edges of the top that lie square to each other from above, each falling `fall`.
    const lean = Math.sign(fall) * Math.asin((fall * fall) / (1 + fall * fall));
    return { fall, slant, lean };
}

/** Points along a slanted crease: `x` along it from `o` on, `up` away from the wall. `dir` 1 rises to the right, -1 falls. */
const along = (o: Pt, slant: number, dir: 1 | -1) => (x: number, up: number): Pt =>
    pt(o.x + x * Math.cos(slant) - dir * up * Math.sin(slant), o.y - dir * x * Math.sin(slant) - up * Math.cos(slant));

export function frontOpenPanels(params: BoxParams): Panel[] {
    const { L, W, D: H, t } = dims(params);
    const f = resolveFlaps(params);
    const board = frontOpenBoard(t);
    const step = board.lift;
    const { fall, slant, lean } = frontOpenSlope(L, W, H, step);
    const [cos, sinLean, cosLean] = [Math.cos(slant), Math.sin(lean), Math.cos(lean)];
    const same = { side: 'outside' as const };
    const x = { side1: L, front: L + W, side2: 2 * L + W, full: 2 * (L + W) };
    const end = x.full - board.trim;
    /** The top edge of the side walls and the front: down to the front's far corner, up again to the glue joint. */
    const edge = (u: number) => step + fall * (u <= x.side2 ? u - L : 2 * x.side2 - L - u);
    const onEdge = (u: number) => pt(u, edge(u));

    const lock: AutoLockSizes = {
        L, W, y: H, t, hook: Math.round(W * 0.6) / 2, angle: 5, sideAngle: 20, step: 0, radius: 0,
        inset: lockInset(W), diagonal: W < 30 ? 4 : lockDiagonal(W), relief: board.corner.radius, below: board.corner.raise,
    };
    lock.step = lock.radius = Math.min(4, Math.round(lock.hook / 3));
    const drop = lock.relief - lock.below;
    const foot = (x0: number, x1: number, open = false) => wallFoot(lock, x0, x1, open);
    const low = H - drop;

    /* The lid over the back, and its tuck: `u` along the lid's far edge, `v` away from it. */
    const [p0, p1] = [pt(0, fall * L), pt(L, 0)];
    const long = L / cos;
    const over = W / cos;
    const lid = along(p0, slant, 1);
    const far = (u: number, v: number) => lid(u - over * sinLean, over * cosLean + v);
    /** From the lid's far edge back towards its crease, along its sides. */
    const back = (u: number, by: number) => far(u + by * sinLean, -by * cosLean);
    const gap = Math.min(1.5 * t, f.lock * 0.8);
    const tall = (f.tuck - f.lockOffset + f.lockOffset / cos) * cosLean;
    const tuckTop = [far(gap, 0), far(gap - tall * Math.tan(lean), tall), far(long - gap - tall * Math.tan(slant + lean), tall), far(long - gap, 0)];
    const rounded = fillet(fillet(tuckTop, 2, f.tuckRadius, 24, 0.95), 1, f.tuckRadius, 24, 0.95);

    /*
     * The dust flaps: `u` along the slanted crease, `v` along the side of the flap that lies against the lid. In the closed
     * top both run along the back, so on the side walls they lean by as much as the lid does.
     */
    const top = f.dust * cosLean;
    const [heel, neck] = [f.dustFoot * cosLean, (f.dustFoot + f.dustShoulderHeight) * cosLean];
    const atNeck = (f.dustFoot + f.dustShoulderHeight) * sinLean;
    // Beside the back at its left, slanting down to the front. Its far foot hangs a little below the crease.
    const one = along(onEdge(L), slant, -1);
    const sag = 2 * f.dustGap * fall;
    const oneEnd = W / cos - f.dustGap;
    const [u1, v1] = [oneEnd + sag * Math.sin(slant), -sag * cos];
    const n1 = u1 - f.dustShoulderWidth + atNeck;
    const dust1 = fillet([
        onEdge(L), one(f.dustLidGap + f.dustLidFoot * sinLean, f.dustLidFoot * cosLean), one(f.dustLidGap + f.dust * sinLean, top),
        one(n1 - (top - neck - v1) * Math.tan(f.dustAngle * DEG - lean), top),
        one(n1, neck + v1), one(u1 + f.dustFoot * sinLean, heel + v1), one(oneEnd, 0),
    ], 3, f.dustRadius, 24, 0.95);
    // Beside the glue joint at its right, slanting up to the back. That side is measured from the untrimmed corner.
    const from2 = onEdge(x.side2 + f.dustGap * cos);
    const two = along(from2, slant, 1);
    const corner = pt(x.full, edge(end));
    const [dx, dy] = [corner.x - from2.x, corner.y - from2.y];
    const [u2, v2] = [dx * cos - dy * Math.sin(slant), -dx * Math.sin(slant) - dy * cos];
    const beside = (v: number) => two(u2 - f.dustLidGap + v * sinLean, v * cosLean + v2);
    const n2 = f.dustShoulderWidth + atNeck;
    const near = beside(f.dustLidFoot);
    const dust2 = fillet([
        from2, two(f.dustFoot * sinLean, heel), two(n2, neck),
        two(n2 + (top + v2 - neck) * Math.tan(f.dustAngle * DEG + lean), top + v2),
        beside(f.dust), near,
    ], 3, f.dustRadius, 24, 0.95);
    // The last wall is trimmed at the joint: the flap's edge meets the crease just before it and runs on into the wall.
    const m = (corner.y + t - near.y) / (corner.x - near.x);
    const cutAt = near.y + m * (end - near.x);
    const joint = (near.y - m * near.x - edge(end) - fall * end) / (-fall - m);
    const meet = cutAt > edge(end) ? onEdge(joint) : onEdge(end);

    const lift = Math.tan(slant + 15 * DEG) * f.glue;
    const fold = { foldAngle: 90 };
    /** How far the top's plane stands off level, seen square to a wall: the lid turns that much further than 90 degrees, its tuck that much less. */
    const off = Math.asin(fall / Math.sqrt(1 + 2 * fall * fall)) / DEG;
    const [more, less] = [{ foldAngle: 90 + off }, { foldAngle: 90 - off }];
    const panels: Panel[] = [
        { id: 'back', name: 'Back', polygon: [p0, p1, onEdge(L), ...foot(0, L)], foldAngle: 0, ...same },
        { id: 'glue', name: 'Glue Flap', polygon: [p0, pt(-f.glue, p0.y + lift), pt(-f.glue, low - f.glue * Math.tan(15 * DEG)), pt(0, low)], hinge: hinge(p0, pt(0, low)), parentId: 'back', ...fold, side: 'inside' },
        { id: 'side-1', name: 'Side 1', polygon: [onEdge(L), one(oneEnd, 0), onEdge(x.front), ...foot(L, x.front)], hinge: hinge(onEdge(L), pt(L, low)), parentId: 'back', ...fold, ...same },
        { id: 'front', name: 'Front', polygon: [onEdge(x.front), onEdge(x.side2), ...foot(x.front, x.side2)], hinge: hinge(onEdge(x.front), pt(x.front, low)), parentId: 'side-1', ...fold, ...same },
        { id: 'side-2', name: 'Side 2', polygon: [onEdge(x.side2), from2, meet, pt(end, Math.max(cutAt, edge(end))), ...foot(x.side2, end, true)], hinge: hinge(onEdge(x.side2), pt(x.side2, low)), parentId: 'front', ...fold, ...same },
        {
            id: 'top-lid', name: 'Lid', hinge: hinge(p0, p1), parentId: 'back', ...more, ...same,
            polygon: [p0, far(0, 0), far(gap, 0), far(f.lock, 0), back(f.lock, f.lockOffset), back(long - f.lock, f.lockOffset), far(long - f.lock, 0), far(long - gap, 0), far(long, 0), p1],
            slits: [f.lock, long - f.lock].map((u) => hinge(back(u, f.lockOffset), back(u, f.lockOffset + f.lockNotch))),
        },
        {
            id: 'top-tuck', name: 'Tuck Flap', hinge: hinge(back(f.lock, f.lockOffset), back(long - f.lock, f.lockOffset)), parentId: 'top-lid', ...less, side: 'inside',
            polygon: [back(f.lock, f.lockOffset), far(f.lock, 0), ...rounded, far(long - f.lock, 0), back(long - f.lock, f.lockOffset)],
        },
        { id: 'top-dust-1', name: 'Top Dust Flap 1', polygon: dust1, hinge: hinge(onEdge(L), one(oneEnd, 0)), parentId: 'side-1', ...more, side: 'inside' },
        { id: 'top-dust-2', name: 'Top Dust Flap 2', polygon: [...dust2, meet], hinge: hinge(from2, meet), ...(meet.x < end ? { creases: [hinge(meet, onEdge(end))] } : {}), parentId: 'side-2', ...less, side: 'inside' },
        ...longLockFlap(lock, 'back', 'Back', 0, fold),
        ...longLockFlap(lock, 'front', 'Front', x.front, fold),
        sideLockFlap(lock, 'side-1', 'Side 1', L, x.front, fold),
        sideLockFlap(lock, 'side-2', 'Side 2', x.side2, end, fold, true, 0.5),
    ];
    for (const p of panels) if (signedArea(p.polygon) < 0) p.polygon.reverse();
    return panels.map((p) => ({ ...p, foldStage: STAGES[p.id] ?? STAGES[p.id.replace('-glue-tab', '')] }));
}

export function generateFrontOpen(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const room = folderRoom(t);
    const inside = D - room - frontOpenBoard(t).lift;
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    return buildDielineResult(frontOpenPanels(params), {
        bleed: resolveFlaps(params).bleed,
        bleedGlue: true,
        sizes: {
            // As Pacdora's Info gives them: 120 × 80 × 160 mm inside, 121 × 81 × 162 mm outside at 0.5 mm.
            inner: size(L - room, W - room, inside), knife: size(L, W, D), outer: size(L - room + 2 * t, W - room + 2 * t, inside + 4 * t), foldOffset: 0,
        },
    });
}
