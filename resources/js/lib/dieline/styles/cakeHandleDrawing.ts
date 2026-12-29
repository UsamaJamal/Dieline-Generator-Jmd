import { lidFit } from './flipTopFolioDrawing';

/**
 * Pacdora 11208301 (cake box with handle) as a drawing for any size, in the layer layout of its
 * public editor: one outline, two slots, two hand holes, 17 faces and 18 scores.
 *
 * The construction was read off the editor at its 150 × 150 × 151 mm default on every stock and
 * at a sweep of other sizes on 350 g white board (docs/pacdora-reverse-engineering/cake-handle-11208301.md).
 * Sizes are Manufacture dimensions: walls 1 and 3 are `L` wide and `H` high, walls 2 and 4 are `W`
 * wide and one board lower.
 */
export type CakeHandleDrawing = { bleedMm: number; cut: string[]; faces: string[]; scores: number[][]; bleed?: string; 
    /** The cut round the printed board: the outline without the glue flap, which the bleed runs round. */
    print?: string;
};

/** What a board changes in the drawing. Each stock of the public menu has its own row. */
export type CakeHandleBoard = {
    /** Board allowance at the lower walls and the handle steps. */
    t: number;
    /** A handle flap stops this far short of the middle. */
    gap: number;
    /** Half width of the slot a handle passes through. */
    slot: number;
    /** Wall 4 is this much narrower than `W`, clear of the glue joint. */
    last: number;
    /** The round relief at the foot of each wall crease: its radius and how far it cuts into the wall. */
    relief: { r: number; h: number };
    bleedMm: number;
};

/** A board without a row of its own: the same allowances from its caliper. */
export function cakeHandleBoard(t: number, flute: boolean): CakeHandleBoard {
    const relief = { r: .5, h: .2 };
    // N-flute at its other thicknesses (300 x 250 x 200 at 0.8, 0.9 and 1 mm, 25 December 2026): the gap stays 0.5 and
    // the slot is three boards, 2.5 at most (2.4 at 0.8 mm). At an odd tenth half a board goes to the tenth in one
    // place and not in the next: there the gap is 0.55 and the relief 0.55 round cutting 0.15, as on Pacdora 112043.
    // The gap is half of Pacdora's room for a board (0.55 from 0.84 to 0.9 mm), and 0.5 again from 0.91 mm.
    const odd = flute && t <= .9 + 1e-9 ? Number(Math.max(0, lidFit(t) / 2 - .5).toFixed(6)) : 0;
    return flute ? { t, gap: .5 + odd, slot: Math.min(2.5, 3 * t), last: 1, relief: { r: .5 + odd, h: .2 - odd }, bleedMm: 5 }
        // Custom white paperboard at 0.1 to 0.8 mm (150 x 150 x 151 and 300 x 250 x 151, 28 December 2026): the gap is half
        // of Pacdora's room for a board, 0.15 at 0.25 and 0.3 mm, 0.35 at 0.6 and 0.45 at 0.7; wall 4 is 0.5 narrower up to
        // 0.59 mm and 1 from 0.6.
        : { t, gap: lidFit(t) / 2, slot: t < .5 - 1e-9 ? 2 * t : 3 * t, last: t < .6 - 1e-9 ? .5 : 1, relief, bleedMm: 3 };
}

export type CakeHandleRules = {
    /** Glue flap width. */
    glue: number;
    /** Inner and outer radius of a handle. */
    grip: number;
    arch: number;
    /** Depth of the two bottom lock flaps. */
    depth: number;
    /** Where the glue tab's crease starts, along the 45° line from the wall corner. */
    tab: number;
    /** The glue tab's outer edge stands this far in from the wall. */
    tabIn: number;
    /** The step of the lock hook, also the radius of the glue tab's free corner. */
    step: number;
    /** A slotted flap: how far its free edge stands in from each side, and its corner radius. */
    inset: number;
    round: number;
    /** The slot starts this far below the flap's free edge. */
    slotTop: number;
    /** How far the glue flap's lower corner curve reaches up its edge. */
    glueTaper: number;
    /** Radius of that corner. */
    glueCorner: number;
};

const DEG = Math.PI / 180;

/** The editor's own sizing of every part from the box length and width. */
export function cakeHandleRules(L: number, W: number): CakeHandleRules {
    // The handle's radius stops 3 mm short of half the width: 7.3 at W 20.6, 7.5 at 21, 8.5 at 23.
    const arch = Math.min(Math.round(.375 * W), W / 2 - 3);
    // The hand hole follows the handle: 0.8 of its radius from a 25 mm handle (22 at W 75, 41 at 135, 46 at
    // 151), a 10 mm finger hole from 21, a 2 mm relief below. Read each side of both steps (W 54.6 and 54.8,
    // 65 and 65.4).
    const grip = arch >= GRIP_STEPS[1] ? Math.round(.8 * arch) : arch >= GRIP_STEPS[0] ? 10 : 2;
    const sum = L + W;
    const glue = sum > GLUE_STEPS[4] ? 45 : sum > GLUE_STEPS[3] ? 35 : sum > GLUE_STEPS[2] ? 25 : sum > GLUE_STEPS[1] ? 19 : sum > GLUE_STEPS[0] ? 16 : 13;
    const inset = (L - Math.round(L / 2)) / 2;
    // The lower corner is an arc of radius 4/3 of the flap width, tangent to its outer edge.
    const corner = Math.round(4 * glue / 3);
    return {
        glue, grip, arch, inset,
        // A lock flap reaches past the middle by 0.3 W to the nearest half millimetre, whatever the hand hole is:
        // 25.5 at W 85, 26 at 87, 27.5 at 91, 40.5 at 135, 45.5 at 151.
        depth: W / 2 + Math.round(.6 * W) / 2,
        tab: W >= TAB_STEPS[4] ? 15 : W >= TAB_STEPS[3] ? 12 : W >= TAB_STEPS[2] ? 10 : W >= TAB_STEPS[1] ? 8 : W >= TAB_STEPS[0] ? 6 : 4,
        tabIn: W >= TAB_IN_STEPS[1] ? 3 : W >= TAB_IN_STEPS[0] ? 2 : .5,
        // 2 mm at W 20.6 to 24, 3 at 25 to 34, 4 from 35.
        step: Math.min(4, Math.round(W / 10)),
        // 0.4 of the inset, but never more than half the flap's height: 10 at W 20.6, 11 at 21, 12 at 23 and 24,
        // 13 at 25, 14 at 27 and 28 (L 150), and 75 at 1000 x 150.
        round: Math.min(Math.round(.4 * inset), Math.round(W / 2)),
        slotTop: Math.round(W / 2 - arch),
        glueTaper: glue * Math.tan(Math.asin(1 - glue / corner)),
        glueCorner: corner,
    };
}
// Read off the editor. Glue flap: 13 mm up to L + W = 125, 16 to 250, 19 to 300, 25 to 350, 35 to 400, 45
// beyond, each step read at the whole millimetre either side (125 and 126, 250 and 251, 300 and 301, 350 and 351,
// 400 and 401). The tab crease starts 4 mm out below W = 30, 6 below 55, 8 below 100, 10 below 150, 12 below 200,
// 15 from there; the tab's outer edge stands 0.5 mm in from the wall below W = 40, 2 below 100, 3 from there.
// The steps below W = 100 were read in the range sweep of 24 December 2026 either side (29 and 30, 39 and 40,
// 54.8 and 55, 99 and 100); the tab steps at 150 and 200 were sampled either side, not at the millimetre (see
// the reverse-engineering note).
const GLUE_STEPS = [125, 250, 300, 350, 400];
const TAB_STEPS = [30, 55, 100, 150, 200];
const TAB_IN_STEPS = [40, 100];
const GRIP_STEPS = [21, 25];
const GLUE_CLEAR = .3;

const n = (v: number) => String(Number(v.toFixed(6)));
const P = (x: number, y: number) => n(x) + ',' + n(y);

export function cakeHandleDrawing(L: number, W: number, H: number, board: CakeHandleBoard, rules = cakeHandleRules(L, W)): CakeHandleDrawing {
    const { t, gap, slot, last } = board;
    // The relief is a circle of radius r sunk h into the wall: w is its half width on the crease,
    // cw where its end tangent meets the tangent at its top.
    const { r, h } = board.relief;
    const w = Math.sqrt(r * r - (r - h) * (r - h));
    const cw = w - (r - h) * h / w;
    const { glue: g, grip, arch, depth, round, inset, slotTop, glueTaper: c, tabIn, step } = rules;
    const k = rules.tab / Math.SQRT2;
    const hf = L / 2 - gap;
    // The sheet starts at whichever stands higher: a slotted flap or a handle.
    const yo = Math.max(W, hf + arch);
    const yA = yo - t, yT = yo, yF = yo - W, yH = yo - hf, yB = yo + H - t;
    const x1 = g, x2 = x1 + L, x3 = x2 + W, x4 = x3 + L, x5 = x4 + W - last;
    const half = t / 2, off = half / Math.SQRT2;
    const tan20 = Math.tan(20 * DEG), tan5 = Math.tan(5 * DEG), tan15 = Math.tan(15 * DEG);
    const fillet = step * Math.tan(22.5 * DEG);

    /* A slotted flap: W − t high, its free edge half as wide as the wall, both corners rounded. */
    const lean = Math.atan(inset / (W - t));
    const d = round * Math.tan((Math.PI / 2 - lean) / 2);
    const tall = (xa: number, xb: number) => {
        const a = P(xa + inset - d * Math.sin(lean), yF + d * Math.cos(lean));
        const b = P(xb - inset + d * Math.sin(lean), yF + d * Math.cos(lean));
        return ` L${a} Q${P(xa + inset, yF)} ${P(xa + inset + d, yF)} L${P(xb - inset - d, yF)} Q${P(xb - inset, yF)} ${b} L${P(xb, yA)}`;
    };
    /* A handle on its flap's free edge: an arch with a 1 mm relief at each foot. */
    const reach = Math.sqrt(arch * arch - 4);
    const handle = (cx: number) => ` L${P(cx - arch + 1, yH)} A1,1 0 0,0 ${P(cx - arch + 1, yH - 2)} L${P(cx - reach, yH - 2)}`
        + ` A${n(arch)},${n(arch)} 0 0,1 ${P(cx + reach, yH - 2)} L${P(cx + arch - 1, yH - 2)} A1,1 0 0,0 ${P(cx + arch - 1, yH)}`;
    const ring = (cx: number) => `M${P(cx - grip, yH)}` + handle(cx) + ` L${P(cx + grip, yH)} A${n(grip)},${n(grip)} 0 0,0 ${P(cx - grip, yH)} Z`;
    const hole = (cx: number) => `M${P(cx + grip, yH)} A${n(grip)},${n(grip)} 0 0,0 ${P(cx - grip, yH)} L${P(cx + grip, yH)} Z`;
    /* Where a handle flap meets the taller wall beside it, the cut steps down by one board. */
    const stepUp = (x: number) => ` L${P(x, yT - half)} Q${P(x, yT)} ${P(x + half, yT)} Q${P(x + t, yT)} ${P(x + t, yT - half)}`;
    const stepDown = (x: number) => ` L${P(x - t, yT - half)} Q${P(x - t, yT)} ${P(x - half, yT)} Q${P(x, yT)} ${P(x, yT - half)}`;
    /* The relief at the foot of each wall crease, right to left. */
    const reliefRight = (x: number) => ` Q${P(x + cw, yB - h)} ${P(x, yB - h)}`;
    const reliefLeft = (x: number) => ` Q${P(x - cw, yB - h)} ${P(x - w, yB)}`;
    /* A bottom lock flap, right to left: glue tab on a 45° crease, then the hooked half. */
    const tabStart = (xb: number): [number, number] => [xb - k, yB + k];
    const lockTab = (xb: number) => ` L${P(xb - tabIn, yB + 2 * k - tabIn)} L${P(xb - tabIn, yB + depth - step)} Q${P(xb - tabIn, yB + depth)} ${P(xb - tabIn - step, yB + depth)}`
        + ` L${P(xb - W + depth, yB + depth)} L${P(xb - W / 2, yB + W / 2)}`;
    const lockHook = (xa: number) => ` L${P(xa + L / 2, yB + W / 2)} L${P(xa + L / 2, yB + W / 2 + step - fillet)}`
        + ` Q${P(xa + L / 2, yB + W / 2 + step)} ${P(xa + L / 2 - fillet / Math.SQRT2, yB + W / 2 + step + fillet / Math.SQRT2)}`
        + ` L${P(xa + L / 2 - (depth - W / 2 - step), yB + depth)} L${P(xa + r + depth * tan5, yB + depth)}`
        + ` L${P(xa + r, yB + r - h)} Q${P(xa + r, yB + w * (r - w) / (r - h))} ${P(xa + w, yB)}`;
    const lock = (xa: number, xb: number) => ` L${P(xb - k - off, yB + k - off)}` + lockTab(xb) + lockHook(xa);
    /* A bottom dust flap, right to left. */
    const dust = (xa: number, right: number) => ` L${P(right, yB + W / 2)} L${P(xa + W / 2 * tan20, yB + W / 2)} L${P(xa + w, yB)}`;
    /*
     * The glue flap's lower corner is an arc of the rules' radius, drawn as one quadratic through the meeting point
     * of its end tangents. It leaves the outer edge tangentially while the edge between the wall's foot and
     * 0.3 mm below the top chamfer is at least that radius long; on a lower wall the same radius runs from the
     * foot straight to that point. Read either side of the change on a 19 mm flap (H 31 and 31.2 at 150 x 140)
     * and a 35 mm flap (H 56.7 and 57.5 at 300 x 60), and at 13, 16 and 45 mm below it.
     */
    const glueTop = yT + g * tan15, glueFoot = yB - h;
    const glueCorner = (() => {
        const end = glueTop + GLUE_CLEAR, rise = glueFoot - end;
        if (rise >= rules.glueCorner) {
            const taper = Math.hypot(g, c);
            return ` Q${P(0, glueFoot - c)} ${P(0, glueFoot - c - taper)}`;
        }
        const half = Math.hypot(g, rise) / 2;
        const out = half * half / Math.sqrt(rules.glueCorner ** 2 - half * half);
        return ` Q${P(g / 2 - rise / (2 * half) * out, (glueFoot + end) / 2 + g / (2 * half) * out)} ${P(0, end)}`;
    })();

    const walls = `M${P(x1, yA)}` + tall(x1, x2)
        + stepUp(x2) + ` L${P(x2 + t, yH)}` + handle(x2 + W / 2) + ` L${P(x3 - t, yH)}` + stepDown(x3) + ` L${P(x3, yA)}`
        + tall(x3, x4)
        + stepUp(x4) + ` L${P(x4 + t, yH)}` + handle(x4 + (W - last) / 2) + ` L${P(x5 - t, yH)} L${P(x5 - t, yA)} L${P(x5, yT)}`
        + ` L${P(x5, yB)}` + dust(x4, x5 - W / 2) + reliefRight(x4) + reliefLeft(x4)
        + lock(x3, x4) + reliefRight(x3) + reliefLeft(x3)
        + dust(x2, x2 + W / 2) + reliefRight(x2) + reliefLeft(x2)
        + lock(x1, x2) + reliefRight(x1);
    const outline = walls + glueCorner + ` L${P(0, glueTop)} L${P(x1, yT)} L${P(x1, yA)}`;

    const slotCut = (xa: number) => {
        const cx = xa + L / 2, top = yF + slotTop + slot, bottom = yF + slotTop + 2 * arch - slot;
        return `M${P(cx - slot, top)} A${n(slot)},${n(slot)} 0 0,1 ${P(cx + slot, top)} L${P(cx + slot, bottom)} A${n(slot)},${n(slot)} 0 0,1 ${P(cx - slot, bottom)} L${P(cx - slot, top)} Z`;
    };

    const wall = (xa: number, xb: number) => `M${P(xa, yA)} L${P(xb, yA)} L${P(xb, yB - h)}` + reliefLeft(xb) + ` L${P(xa + w, yB)}` + reliefRight(xa) + ' Z';
    const lockFaces = (xa: number, xb: number) => {
        const [sx, sy] = tabStart(xb);
        return [
            `M${P(xa + w, yB)} L${P(xb - w, yB)} L${P(xb - k - off, yB + k - off)} L${P(sx, sy)} L${P(xb - W / 2, yB + W / 2)}` + lockHook(xa) + ' Z',
            `M${P(sx, sy)}` + lockTab(xb) + ' Z',
        ];
    };
    const flap = (xa: number, right: number, end: string) => `M${P(xa + half, yT)} Q${P(xa + t, yT)} ${P(xa + t, yT - half)} L${P(xa + t, yH)} L${P(right - t, yH)}` + end + ' Z';
    const c2 = x2 + W / 2, c4 = x4 + (W - last) / 2;

    const faces = [
        wall(x1, x2),
        `M${P(x1, yT)} L${P(x1, yB - h)}` + glueCorner + ` L${P(0, glueTop)} L${P(x1, yT)} Z`,
        `M${P(x1, yA)}` + tall(x1, x2) + ' Z',
        ...lockFaces(x1, x2),
        `M${P(x2, yA)} L${P(x2, yT - half)} Q${P(x2, yT)} ${P(x2 + half, yT)} L${P(x3 - half, yT)} Q${P(x3, yT)} ${P(x3, yT - half)} L${P(x3, yB - h)}`
            + reliefLeft(x3) + ` L${P(x2 + w, yB)}` + reliefRight(x2) + ' Z',
        flap(x2, x3, ` L${P(x3 - t, yT - half)} Q${P(x3 - t, yT)} ${P(x3 - half, yT)}`),
        ring(c2),
        wall(x3, x4),
        `M${P(x3, yA)}` + tall(x3, x4) + ' Z',
        ...lockFaces(x3, x4),
        `M${P(x4, yT - half)} Q${P(x4, yT)} ${P(x4 + half, yT)} L${P(x5, yT)} L${P(x5, yB)} L${P(x4 + w, yB)}` + reliefRight(x4) + ' Z',
        flap(x4, x5, ` L${P(x5 - t, yA)} L${P(x5, yT)}`),
        ring(c4),
        `M${P(x2 + w, yB)} L${P(x3 - w, yB)}` + dust(x2, x2 + W / 2) + ' Z',
        `M${P(x4 + w, yB)} L${P(x5, yB)}` + dust(x4, x5 - W / 2) + ' Z',
    ];

    const diagonal = (xb: number) => [...tabStart(xb), xb - W / 2, yB + W / 2];
    const scores = [
        [x1, yA, x2, yA], [x2, yA, x2, yB - h], [x2 - w, yB, x1 + w, yB], [x1, yT, x1, yB - h], diagonal(x2),
        [x2 + half, yT, x3 - half, yT], [x3, yT - half, x3, yB - h], [x3 - w, yB, x2 + w, yB],
        [c2 - grip, yH, c2 - arch + 1, yH], [c2 + arch - 1, yH, c2 + grip, yH],
        [x3, yA, x4, yA], [x4, yA, x4, yB - h], [x4 - w, yB, x3 + w, yB], diagonal(x4),
        [x4 + half, yT, x5, yT], [x5, yB, x4 + w, yB],
        [c4 - grip, yH, c4 - arch + 1, yH], [c4 + arch - 1, yH, c4 + grip, yH],
    ].map(score => score.map(v => Number(v.toFixed(6))));

    return { bleedMm: board.bleedMm, cut: [outline, slotCut(x1), slotCut(x3), hole(c2), hole(c4)], faces, scores, print: walls + ' Z' };
}
