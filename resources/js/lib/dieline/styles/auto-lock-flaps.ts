import type { Panel, Pt } from '../../../types/design';
import { arcPoints, pt } from '../geometry';
import { hinge } from './parts';

/**
 * The auto lock bottom Pacdora draws on the boxes 116730 and 161130: two long flaps, each with a hook and a glue
 * tab folded on a 45° crease, and two slanted side flaps. The names in brackets are those of its Details tab.
 */
export type AutoLockSizes = {
    L: number;
    W: number;
    /** The y of the bottom creases. */
    y: number;
    t: number;
    /** How far the hooks and glue tabs go past half the width. */
    hook: number;
    /** Lean of the hook's outer edge (BT) and of the side flaps' (BT2), degrees. */
    angle: number;
    sideAngle: number;
    /** The step at the hook (BY1) and the radius of its corner and of the glue tab's (BR1). */
    step: number;
    radius: number;
    /** The glue tab's outer edge is this far in from the wall's (BX1). */
    inset: number;
    /** The 45° crease starts this far from the wall's corner (BX2). */
    diagonal: number;
    /** The relief at the feet of the walls: a circle of radius BR, its centre RY below the crease. */
    relief: number;
    below: number;
};

/** BX2 as read at widths of 80.6 mm (8) and 100 and 120 mm (10); where it changes in between is our own guess. */
export const lockDiagonal = (W: number) => (W >= 100 ? 10 : 8);
/** BX1 at the same widths: 2 and 3. */
export const lockInset = (W: number) => (W >= 100 ? 3 : 2);

const QUARTER = Math.PI / 2;
const tan = (deg: number) => Math.tan((deg * Math.PI) / 180);

/** Half the opening of the relief at the crease, and how far it cuts into the wall. */
export const reliefGap = (s: Pick<AutoLockSizes, 'relief' | 'below'>) => Math.sqrt(Math.max(0, s.relief ** 2 - s.below ** 2));

/** A wall's foot from its right edge `x1` to its left one, round the reliefs; `open`: none at the right, a sheet's end. */
export function wallFoot(s: AutoLockSizes, x0: number, x1: number, open = false): Pt[] {
    const a = Math.asin(Math.min(1, s.below / s.relief));
    const left = arcPoints(pt(x0, s.y + s.below), s.relief, -a, -QUARTER, 6);
    const right = arcPoints(pt(x1, s.y + s.below), s.relief, Math.PI + a, 1.5 * Math.PI, 6);
    return [...(open ? [pt(x1, s.y)] : [...right].reverse()), ...left];
}

type Fold = Pick<Panel, 'foldAngle' | 'foldStage'>;

/** The long flap under the wall `id` from `x0` on, and its glue tab. */
export function longLockFlap(s: AutoLockSizes, id: string, name: string, x0: number, fold: Fold): Panel[] {
    const { L, t } = s;
    const at = (u: number, v: number) => pt(x0 + u, s.y + v);
    const half = s.W / 2;
    const deep = half + s.hook;
    const gap = reliefGap(s);
    const reach = s.diagonal / Math.SQRT2;
    const mid = Math.min(L / 2, L - half);
    // The hook's corner at the step, rounded, then 45° down to its foot.
    const back = s.radius * Math.tan(Math.PI / 8);
    const corner = half + s.step + 0.126;
    const toe = Math.max(gap + deep * tan(s.angle) + 2, mid - (deep - corner));
    const notch = at(L - reach - t * 0.35355, reach - t * 0.35355);
    const [creaseA, creaseB] = [at(L - reach, reach), at(L - half, half)];
    const outer = L - s.inset;
    const elbow = mid === L - half ? [] : [at(mid, half)];
    return [
        {
            id: `bottom-${id}`,
            name: `Bottom Flap ${name} (lock)`,
            polygon: [
                at(gap, 0),
                at(L - gap, 0),
                notch,
                creaseA,
                creaseB,
                ...elbow,
                ...arcPoints(at(mid - s.radius, corner - back), s.radius, 0, Math.PI / 4, 4),
                at(toe, deep),
                at(gap + deep * tan(s.angle), deep),
            ],
            hinge: hinge(at(gap, 0), at(L - gap, 0)),
            parentId: id,
            side: 'outside',
            ...fold,
        },
        {
            id: `bottom-${id}-glue-tab`,
            name: `Bottom Flap ${name} Glue Tab`,
            polygon: [
                creaseA,
                at(outer, 2 * reach - s.inset),
                ...arcPoints(at(outer - s.radius, deep - s.radius), s.radius, 0, QUARTER, 6),
                at(L - half + s.hook, deep),
                creaseB,
            ],
            hinge: hinge(creaseA, creaseB),
            parentId: `bottom-${id}`,
            side: 'outside',
            foldAngle: 0,
            foldStage: fold.foldStage,
        },
    ];
}

/** The flap under a side wall from `x0` to `x1`; `end`: how far its slanted edge stops short of half the width. */
export function sideLockFlap(s: AutoLockSizes, id: string, name: string, x0: number, x1: number, fold: Fold, open = false, end = 0.2): Panel {
    const half = s.W / 2;
    const gap = reliefGap(s);
    const [p, q] = [pt(x0 + gap, s.y), pt(open ? x1 : x1 - gap, s.y)];
    const near = p.x + half * tan(s.sideAngle);
    return {
        id: `bottom-${id}`,
        name: `Bottom Flap ${name}`,
        polygon: [p, q, pt(Math.max(q.x - half + end, near + 1), s.y + half), pt(near, s.y + half)],
        hinge: hinge(p, q),
        parentId: id,
        stackLayer: 1,
        side: 'outside',
        ...fold,
    };
}
