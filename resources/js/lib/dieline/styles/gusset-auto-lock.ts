import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect, round } from '../geometry';
import { buildDielineResult, withHeightOf } from '../result';
import { lockDiagonal, lockInset, longLockFlap, sideLockFlap, wallFoot, type AutoLockSizes } from './auto-lock-flaps';
import { autoLockGlueFlap, dims, hinge } from './parts';

/**
 * Tuck end box with gusseted sides and an auto lock bottom (Pacdora 116730): the front and back lean in to half
 * the box's width at the top, the sides folding in with them on two slanted creases each; a flap with two rope
 * holes from the front, and over it the lid with the same holes, whose tuck goes down the front and locks with a
 * thumb-cut tongue in a slot.
 *
 * Measured on Pacdora's 120.6 × 80.6 × 101.1 mm Manufacture sheet in 0.5 mm board
 * (tuck_end_box_variations_auto_lock_bottom_120.6×80.6×101.1_mm.ai, see
 * docs/pacdora-reverse-engineering/gusset-auto-lock-116730.md) and on the figures its Info tab gives for eight
 * other boards and three other sizes.
 */
const QUARTER = Math.PI / 2;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** From this board on Pacdora draws the box for corrugated. */
const isFlute = (t: number) => t >= 0.8;

/** Glue flap widths read at 120.6 × 80.6 (16), 200 × 80.6 (19) and 200 × 120 (25); where they change in between is our own guess. */
const glueWidth = (L: number, W: number) => (L + W >= 300 ? 25 : L + W >= 240 ? 19 : Math.min(16, W * 0.3));

/** The sizes that are not entered, in mm. */
export function gussetAutoLockSizes(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    const flute = isFlute(t);
    // The relief where two bottom creases meet a corner: a circle whose centre is `below` the crease.
    const [relief, below] = t > 2 ? [1.5, 0.75] : t > 1.25 ? [0.75, 0.375] : [0.5, 0.3];
    const tuck = D / 3;
    return {
        L, W, D, t,
        glue: glueWidth(L, W),
        /** The last side wall, at the glue joint, is this much narrower. */
        trim: flute ? 1 : 0.5,
        relief,
        below,
        drop: relief - below,
        /** The lid's crease is two boards above the side walls, the front flap's one. */
        lid: W / 2 + 5.5 * t,
        frontFlap: W / 2,
        tuck,
        tuckRadius: Math.min(tuck / 4, L / 4),
        tongue: Math.min(10, Math.max(2, tuck / 2 - 2)),
        holeX: W / 4 + 2.5 + t,
        holeY: W / 4 + 2 * t,
        lidHole: 2.5,
        flapHole: Math.max(3, 2.5 + t / 2),
        slotHeight: Math.max(3, 2.5 + t / 2),
        /** How far the bottom's hooks and glue tabs go past half the width. */
        hook: Math.floor(W * 0.3),
    };
}
type Sizes = ReturnType<typeof gussetAutoLockSizes>;

const circle = (c: Pt, r: number) => arcPoints(c, r, 0, 2 * Math.PI, 24).slice(0, -1);

/**
 * The closed box's angles, in degrees: how far the walls lean in, a wall's turn to its gusset triangle and from
 * there to the side's middle. All four pieces of a corner are rigid, so they follow from the sizes.
 */
function pinch(W: number, D: number) {
    const lean = Math.asin(Math.min(0.9, W / 4 / D));
    // At the corner's foot: the wall's edge, the slanted crease; walls along x, sides along y, z up.
    const run = D * Math.sin(lean);
    const up = D * Math.cos(lean);
    const wallEdge = [0, run, up];
    const slant = [-run, W / 4, up];
    const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const between = (a: number[], b: number[]) => {
        const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        return (Math.acos(Math.max(-1, Math.min(1, dot / (Math.hypot(...a) * Math.hypot(...b))))) * 180) / Math.PI;
    };
    // Outward normals, for a corner at the box's right end of the wall at y = 0.
    const wall = [0, -up, run];
    const triangle = cross(wallEdge, slant).map((v) => -v);
    const side = [up, 0, run];
    const first = between(wall, triangle);
    const second = between(triangle, side);
    return { lean: (lean * 180) / Math.PI, first, second };
}

function panelsOf(s: Sizes): Panel[] {
    const { L, W, D, t, trim, drop } = s;
    const same = { side: 'outside' as const };
    const { lean, first, second } = pinch(W, D);
    const [side1, front, side2] = [L, L + W, 2 * L + W];
    const end = side2 + W - trim;

    const lock: AutoLockSizes = { L, W, y: D, t, hook: s.hook, angle: 5, sideAngle: 20, step: 4, radius: 4, inset: lockInset(W), diagonal: lockDiagonal(W), relief: s.relief, below: s.below };
    const foot = (x0: number, x1: number, open = false) => wallFoot(lock, x0, x1, open);

    const wallStage: [number, number] = [0, 0.4];
    const pinchStage: [number, number] = [0.6, 0.78];
    /** Square first, then in with the pinch. */
    const both = (square: number, shut: number) => ({
        foldAngle: shut,
        foldStage: [0, pinchStage[1]] as [number, number],
        foldCurve: [{ at: wallStage[1] / pinchStage[1], angle: square }, { at: pinchStage[0] / pinchStage[1], angle: square }, { at: 1, angle: shut }],
    });
    const hole = (x: number, y: number, r: number) => circle(pt(x, y), r);

    const panels: Panel[] = [
        { id: 'back', name: 'Back', polygon: [pt(0, -2 * t), pt(L, -2 * t), pt(L, 0), ...foot(0, L), pt(0, 0)], foldAngle: 0, lean: -lean, ...same },
        {
            id: 'front',
            name: 'Front',
            polygon: [pt(front, 0), pt(front + t, 0), pt(front + t, -t), pt(front + L - t, -t), pt(front + L - t, 0), pt(front + L, 0), ...foot(front, front + L)],
            holes: [slotAt(pt(front + L / 2, -t + s.tuck / 2 + 6), 23, s.slotHeight)],
            hinge: hinge(pt(front, 0), pt(front, D - drop)),
            parentId: 'side-1-gusset-right',
            ...both(90, first),
            ...same,
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: autoLockGlueFlap(s.glue, D, undefined, { steps: 20 }),
            hinge: hinge(pt(0, 0), pt(0, D - drop)),
            parentId: 'back',
            ...both(90, first),
            side: 'inside',
        },
    ];

    // The sides: a middle that narrows to half the width, and a triangle on each slanted crease.
    for (const [id, x0, x1, from] of [['side-1', side1, side1 + W, 'back'], ['side-2', side2, end, 'front']] as const) {
        const open = id === 'side-2';
        const Name = open ? 'Side 2' : 'Side 1';
        const [a, b] = [pt(x0 + W / 4, 0), pt(x0 + (3 * W) / 4, 0)];
        const left = pt(x0, D - drop);
        const right = open ? pt(x1, (D * (W / 4 - trim)) / (W / 4)) : pt(x1, D - drop);
        panels.push(
            { id: `${id}-gusset-left`, name: `${Name} Left Gusset`, polygon: [pt(x0, 0), a, left], hinge: hinge(pt(x0, 0), left), parentId: from, ...both(90, first), ...same },
            { id, name: Name, polygon: [a, b, right, ...foot(x0, x1, open)], hinge: hinge(a, left), parentId: `${id}-gusset-left`, ...both(0, -second), ...same },
            { id: `${id}-gusset-right`, name: `${Name} Right Gusset`, polygon: [b, pt(x1, 0), right], hinge: hinge(b, right), parentId: id, ...both(0, -second), ...same },
        );
        panels.push(sideLockFlap(lock, id, Name, x0, x1, { foldAngle: 90 + lean, foldStage: [0.4, 0.5] }, open));
    }

    panels.push(
        ...longLockFlap(lock, 'back', 'Back', 0, { foldAngle: 90 + lean, foldStage: [0.45, 0.55] }),
        ...longLockFlap(lock, 'front', 'Front', front, { foldAngle: 90 + lean, foldStage: [0.5, 0.6] }),
    );

    // Shut: the front's flap, the lid over it, the tuck down the front.
    const lidTop = -2 * t - s.lid;
    const tuckTop = lidTop - s.tuck;
    const r = s.tuckRadius;
    const y = tuckTop + s.tuck / 2 - s.tongue;
    const [mid, R] = [L / 2, s.tongue];
    const thumb = [
        ...arcPoints(pt(mid - R - 1, y), 1, Math.PI, 2 * Math.PI, 8),
        ...arcPoints(pt(mid, y), R, Math.PI, 0, 24).slice(1),
        ...arcPoints(pt(mid + R + 1, y), 1, Math.PI, 2 * Math.PI, 8).slice(1),
    ];
    panels.push(
        {
            id: 'top-front',
            name: 'Front Top Flap',
            polygon: rect(front + t, -t - s.frontFlap, L - 2 * t, s.frontFlap),
            holes: [s.holeX, L - s.holeX].map((x) => hole(front + x, -t - s.holeY, s.flapHole)),
            hinge: hinge(pt(front + t, -t), pt(front + L - t, -t)),
            parentId: 'front',
            foldAngle: 90 - lean,
            foldStage: [0.78, 0.86],
            stackLayer: 1,
            ...same,
        },
        {
            id: 'top-lid',
            name: 'Lid',
            polygon: rect(0, lidTop, L, s.lid),
            holes: [s.holeX, L - s.holeX].map((x) => hole(x, -2 * t - s.holeY, s.lidHole)),
            hinge: hinge(pt(0, -2 * t), pt(L, -2 * t)),
            parentId: 'back',
            foldAngle: 90 - lean,
            foldStage: [0.86, 0.95],
            ...same,
        },
        {
            id: 'top-tuck',
            name: 'Lid Tuck',
            polygon: [pt(0, lidTop), ...arcPoints(pt(r, tuckTop + r), r, Math.PI, 1.5 * Math.PI, 8), ...arcPoints(pt(L - r, tuckTop + r), r, -QUARTER, 0, 8), pt(L, lidTop)],
            slits: thumb.slice(1).map((q, i) => hinge(thumb[i], q)),
            hinge: hinge(pt(0, lidTop), pt(L, lidTop)),
            parentId: 'top-lid',
            foldAngle: 90 - lean,
            foldStage: [0.93, 1],
            stackLayer: -1,
            ...same,
        },
    );
    return panels;
}

/** A slot `w` long and `h` high with round ends. */
function slotAt(c: Pt, w: number, h: number): Pt[] {
    const [r, x] = [h / 2, w / 2 - h / 2];
    return [...arcPoints(pt(c.x + x, c.y), r, -QUARTER, QUARTER, 10), ...arcPoints(pt(c.x - x, c.y), r, QUARTER, 3 * QUARTER, 10)];
}

export function generateGussetAutoLock(params: BoxParams): DielineResult {
    const s = gussetAutoLockSizes(params);
    const { L, W, D, t } = s;
    // What the creases take up, as Pacdora rounds it: to 0.1 mm in paperboard, to a whole millimetre in flute.
    const fold = isFlute(t) ? Math.round(1.2 * t) : Math.round(12 * t) / 10;
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    const result = buildDielineResult(panelsOf(s), {
        bleed: isFlute(t) ? 5 : 3,
        sizes: {
            inner: size(L - fold, W - fold, D - t - fold),
            knife: size(L, W, D),
            outer: size(L + 2 * t - fold, W + 2 * t - fold, D + 3 * t - fold),
            foldOffset: round(t),
        },
    });
    return withHeightOf(result, [D, 2 * t, s.lid, s.tuck, W / 2, s.hook]);
}
