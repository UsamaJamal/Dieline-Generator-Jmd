import type { Pt } from '../../../types/design';

/**
 * Pacdora 156200 (flip top box with handle) from its own drawings, 135 readings of 2026-12-30: 150–915 x 50–616.5 x
 * 50–205.5 mm, boards 0.2–5 mm. Board steps between two read 0.1 mm boards are put just below the upper one.
 */
const EPS = 1e-7;
const half = (v: number) => Math.floor(v * 2 + 0.5 + EPS) / 2;
const whole = (v: number) => Math.floor(v + 0.5 + EPS);

export function flipTopHandle156200Board(t: number) {
    const step = Math.floor(t / 0.75 + EPS) / 2;
    /** Half the hinge allowance: the round relief where a corner flap leaves its wall. */
    const off = t < 0.55 - EPS ? 1 : Math.max(1.5, step);
    const low = Math.floor(t / 0.075 - EPS) / 20;
    const spine = t < 3 - EPS ? half(2 * t + (t < 1 - EPS ? low : step)) : half(3 * t);
    return {
        off,
        hinge: 2 * off,
        /** Width of the front's double crease. */
        spine,
        /** The front inner panel is this much narrower than the front, each side, past the hinge allowance. */
        inset: t > 2 + EPS ? step : Math.floor(t * 10 + 0.5 + EPS) / 10,
        /** Depth of the slit beside the lock tab. */
        slit: t <= 0.5 + EPS ? t : t < 1 - EPS ? low : step,
        /** Height of the lock tab's slanted root. */
        root: t < 0.6 - EPS ? 1 : t <= 1 + EPS ? 1.5 : t <= 1.5 + EPS ? 2.5 : t <= 3 + EPS ? 5 : 8.5,
        /** Height of the handle's slot in the lid front. */
        slot: Math.max(3, spine + 2 * t - Math.max(0, 2 * step - 1)),
    };
}

/** The sizes Pacdora works out from the box and the board. */
export function flipTopHandle156200Sizes(L: number, W: number, D: number, t: number) {
    const b = flipTopHandle156200Board(t);
    const strap = Math.min(20, whole(D / 4));
    const hole = Math.min(120, whole(L / 2));
    const tabW = Math.min(50, whole(L / 4));
    return {
        handleWidth: hole + 2 * strap,
        handleHeight: D + b.spine,
        hangHoleWidth: hole,
        hangHoleHeight: 2 * strap + b.spine,
        slotHeight: b.slot,
        tuck: Math.max(whole(3 * b.root), Math.min(whole(tabW / 2), whole(W / 3))),
        lidTabWidth: tabW,
        cornerFlap: Math.min(whole(W * 0.4), Math.floor(D + EPS)) - b.hinge,
        dust: Math.min(30, whole(L / 10)),
        innerWall: D - b.spine - t,
    };
}

/** Roundings of the handle and the lock tab. */
export function flipTopHandle156200Rounds(L: number, D: number, t: number, handleW: number, tabW: number, tab: number) {
    const b = flipTopHandle156200Board(t);
    const strap = Math.min(20, whole(D / 4));
    return {
        /** Half circle at each side of the handle: about as high as the hand hole, less where the sheet is too narrow. */
        bulge: Math.max(2, Math.min(strap + whole(b.spine / 2), whole((L - handleW) / 2 - 2 * (b.hinge + b.inset)) / 2)),
        notch: whole(strap / 3),
        hole: whole(strap / 6),
        thumb: Math.min(10, tabW / 4),
        /** How far the lock tab stands out past its root at each side. */
        flare: half(tabW / 20),
        tip: Math.min(4, whole(tab / 6)),
    };
}

/** Where a rounded corner leaves its two sides: `r` rounds corner `c` between `a` and `b` (drawn as one quadratic). */
export function roundedCorner(a: Pt, c: Pt, b: Pt, r: number): [Pt, Pt] {
    const ua = Math.hypot(a.x - c.x, a.y - c.y), ub = Math.hypot(b.x - c.x, b.y - c.y);
    const va = { x: (a.x - c.x) / ua, y: (a.y - c.y) / ua }, vb = { x: (b.x - c.x) / ub, y: (b.y - c.y) / ub };
    const reach = r / Math.tan(Math.acos(Math.max(-1, Math.min(1, va.x * vb.x + va.y * vb.y))) / 2);
    return [{ x: c.x + va.x * reach, y: c.y + va.y * reach }, { x: c.x + vb.x * reach, y: c.y + vb.y * reach }];
}
