import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt, SheetLabel } from '../../../types/design';
import { bounds, pt, rect, round, sizeToMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { grown } from './rigid-flip-top-luxury';
import { edgeStrip } from './rigid-luxury-360090';
import { luxury360151Info } from './rigidLuxuryInfo';
import { place, sheetGrid } from './sheetGrid';

/**
 * Luxury rigid box, from Pacdora's 360151 (docs/pacdora-reverse-engineering/rigid-luxury-360151.md): a cover of one
 * board strip (front flap, top, back, bottom, front lip) that shuts round an interior box of loose wall boards (a back
 * wall, two side walls and a front wall of half the height, in two halves), with an interior support board (a floor
 * with one flap) inside it. Nine loose pieces: for each of the three, its hard board, the paper inside it and the
 * paper outside it.
 *
 * Inputs are Pacdora's manufacture size: the cover outside, L × W × H. Every piece is a formula in L, W, H and the
 * board's thickness t; nothing is kept per size or per thickness.
 */

/* ---- The interior box's boards (read at five boards, default size, and five sizes at 2 mm) ---- */
/** The back wall is this much, and two boards, shorter than the cover is long: 104.6, 103.6, 102.6, 101.6, 99.6 at 0.5 to 3 mm. */
const BACK_SHORT = 6;
/** A side wall is this much, and four boards, shorter than the cover is wide: 104.6, 102.6, 100.6, 98.6, 94.6. */
const SIDE_SHORT = 1;
/** The walls are this much, and two boards, lower than the cover is high: 105.6, 104.6, 103.6, 102.6, 100.6. */
const WALL_SHORT = 1;
/**
 * Each half of the front wall has a round hole of this radius. Its centre is 16 mm below the half's top and 16 mm from
 * the end that meets the other half on every box read up to 140.6 long (75, 90.6, 111.6, 140.6), and 20 mm below the
 * top from 150 long (16 at 145, 20 at 150, 155, 160 and 260 long). There it is an eighth of the length less 12 mm from
 * that end, and never under 20: 20 at 150, 155 and 160 long, 31 at 260 long in both 2 and 3 mm (so not a quarter of
 * the half, which is 31.25 in 2 mm). It is a whole number, a half going down: 22 at 190, 27 at 230, 30 at 250 and 256,
 * 33 at 275, 42 at 350, 47 at 390, 48 at 400, 50 at 410 and 86 at 700 long (read 28 December 2026).
 */
const HOLE = { radius: 6, from: 16, fromLong: 20, longFrom: 150, less: 12 };
/** Whether a box is one of the longer ones (see HOLE). */
const isLong = (L: number) => L >= HOLE.longFrom;
/** Where the holes' centres are: across from the halves' meeting ends, and down from their tops. */
export function luxury360151Hole(L: number) {
    return isLong(L) ? { across: Math.max(HOLE.fromLong, Math.ceil((L - HOLE.less) / 8 - 0.5 - 1e-9)), down: HOLE.fromLong } : { across: HOLE.from, down: HOLE.from };
}

/* ---- The papers ---- */
/** An inside paper is this much short of its board at each edge (mm). */
const INSET = 3;
/** The strip of an outside paper over a board's edge is the board and this (mm): 1, 1.5, 2, 2.5 and 3.5 at 0.5 to 3 mm. */
const EDGE_OVER = 0.5;
// Round the support board and the cover the strip is drawn in tenths, by 360090's own sum (`edgeStrip` there).
/** Over the interior box's back wall and front halves the strip is this much narrower than that (0.2, 0.7, 1.2, 1.7, 2.7), and the turn-in beyond it as much wider. */
const EDGE_THIN = 0.8;
/** An outside paper turns in this far (mm). The same at every size and board read; see the doc's hold-out list. */
const TURN = 20;
/**
 * The interior box's outside paper turns in this far round the ends of the front halves and over their tops (mm), and
 * with its strip never more than half a front half's height and 0.5: 15.8 down to a half 37.8 high; 13.6, 12.55 and
 * 11.65 at 160 × 120 × 60 in 1.3, 2 and 2.6 mm (halves 28.2, 27.5, 26.9); 10.6 at 75 × 65 × 45 in 0.8 mm (half 21.2).
 */
const END_TURN = 15.8;
const END_OVER_HALF = 0.5;
/**
 * Where a half is under two boards high (the box under 6 t + 1) nothing would be left of it past a side wall's edge strip, and it goes 10.8 in
 * whatever the height: at 24.7, 25.1 and 30.9 high in 5 mm and at 24.7 in 4 mm, not at 31, 31.1 and 25, 25.1 (31 December 2026).
 */
const END_TURN_LOW = 10.8;
export const luxury360151EndTurnIn = (half: number, t: number) => (half < 2 * t - 1e-6 ? END_TURN_LOW : Math.min(END_TURN, half / 2 + END_OVER_HALF - (t + EDGE_OVER - EDGE_THIN)));
/** Between two walls the interior box's outside paper is two boards and this (2, 3, 4, 5 and 7 at 0.5 to 3 mm). */
const CORNER_OUT = 1;
/**
 * Between two walls its inside paper is creased three times over √((2t + 1)² − t²) − t − 0.65:
 * 0.786492, 1.178427, 1.558099, 1.932576 and 2.674555 at 0.5, 1, 1.5, 2 and 3 mm (the formula gives each to the last digit read).
 */
const CORNER_IN = { reach: 1, short: 0.65 };
export const luxury360151CornerPaper = (t: number) => Math.sqrt((2 * t + CORNER_IN.reach) ** 2 - t * t) - t - CORNER_IN.short;

/* ---- The support board ---- */
/** The support board is this much, and three boards, narrower than the cover is long: 104.1, 102.6, 101.1, 99.6, 96.6. */
const SUPPORT_SHORT = 6;
/** Its floor is this much, and six boards, shorter than the cover is wide: 102.6, 99.6, 96.6, 93.6, 87.6. */
const SUPPORT_FLOOR_SHORT = 2;
/**
 * Its flap is half the height, and never over half the length: 53.8 at 107.6 high, 40.3 at 80.6 high, and 45.3 at
 * 90.6 × 100.6 × 120.6 (the only reading with the height over the length; see the doc's hold-out list).
 */
export const luxury360151SupportFlap = (L: number, H: number) => Math.min(H, L) / 2;
/** The support board's inside paper is creased either side of the fold by a quarter millimetre and √2 boards: 0.957, 1.664, 2.371, 3.078, 4.493. */
const SUPPORT_CREASE = { fixed: 0.25, perBoard: Math.SQRT2 };

/* ---- The cover ---- */
/** The front lip is a quarter of the height; the front flap is the rest less the board (80.2, 79.7, 79.2, 78.7, 77.7 at 107.6 high). */
const LIP_SHARE = 0.25;
/**
 * Two short cuts in the front flap, as far either side of its middle as the holes are from the front halves' meeting
 * ends. They start half a board and this much less than the holes' depth from the flap's edge (10.25 + t/2 with the
 * holes 16 down, 14.25 + t/2 with them 20 down); they are as long as the support paper's crease spacing.
 */
const SLIT_BEFORE_HOLE = 5.75;
/** The cover's inside paper is creased either side of each fold by the board and this (1.3, 1.8, 2.3, 2.8, 3.8). */
const COVER_CREASE = 0.8;
/**
 * Pacdora's cover board has a point a quarter and three quarters along its flap's edge. On the inside paper those two
 * points lie nearer the corners by the share 9 / (flap − 2t): 24.730, 24.668, 24.605, 24.539, 24.398 at 0.5 to 3 mm, and
 * 30.915, 29.340, 20.236 at 140.6 × 107.6, 140.6 × 80.6 and 90.6 × 120.6 (length × height, 2 mm). The edge is straight
 * either way; only where the point lies changes.
 */
const LINER_POINT = 9;
/**
 * The cover's outside paper turns in this far over the flap's edge (mm): 15 on the boxes up to 140.6 long, 20 at
 * 260 × 190 × 150; and, like the lip's, never further than the lip less the board (13.7, 13 and 12.4 at 160 × 120 × 60
 * in 1.3, 2 and 2.6 mm; 10.45 at 75 × 65 × 45 in 0.8 mm). Which of 15 and 20 holds between 140.6 and 260 long was not
 * read (at 160 × 120 × 60 the lip's limit hides it): the step is put with the holes'. See the doc's hold-out list.
 */
const COVER_TURN_FLAP = { short: 15, long: 20 };
export const luxury360151FlapTurnIn = (L: number, lip: number, t: number) => Math.min(isLong(L) ? COVER_TURN_FLAP.long : COVER_TURN_FLAP.short, lip - t);
/** At the sides it turns in 20 mm, and never over a quarter of the width: 16.25 at 75 × 65 × 45, 20 from 100.6 wide. */
/** Never over a quarter of the box's length either: 13 at 52 × 65 × 120.6 (read 2026-12-24), where a quarter of the width is 16.25. */
export const luxury360151SideTurnIn = (W: number, L = Infinity) => Math.min(TURN, W / 4, L / 4);
/** The support board's outside paper turns in 20 mm, and never over half its flap: 15 at 160 × 120 × 60 (flap 30), 11.25 at 75 × 65 × 45 (flap 22.5), 20 from a flap of 40.3. */
export const luxury360151SupportTurnIn = (flap: number) => Math.min(TURN, flap / 2);
/**
 * Over the lip's edge it turns in 20 mm, and never further than the lip less the board: 18.15 at 80.6 high (lip 20.15,
 * 2 mm), 20 at 107.6, 120.6 and 150 high; 13.7, 13 and 12.4 at 60 high in 1.3, 2 and 2.6 mm; 10.45 at 45 high in 0.8 mm.
 */
/** Never over a quarter of the box's length either: 17.5 at 70 long and 13 at 52 long (read 2026-12-24); the flap's own turn-in stays 15 there. */
export const luxury360151LipTurnIn = (lip: number, t: number, L = Infinity) => Math.min(TURN, lip - t, L / 4);
/** The side turn-ins of the cover's outside paper slant in at this angle at both ends. */
const SLANT = Math.tan((10 * Math.PI) / 180);

/** Print bleed round the papers (mm). */
const BLEED = 3;
/** Pacdora draws these creases as a mark this long at the paper's left edge (mm). */
const TICK = 0.0001;
/** A round hole is drawn as this many straight pieces. */
const ARC_STEPS = 128;
/** From one row of pieces to the next on the sheet: room for the names, as sheetGrid leaves (mm). */
const ROW_GAP = 60;

export type Luxury360151Sizes = {
    L: number;
    W: number;
    H: number;
    board: number;
    /** The interior box's boards: the back wall, a side wall and a half of the front wall (lengths), the walls' height and the front's. */
    box: { back: number; side: number; front: number; wall: number; half: number };
    /** The support board: its width, its floor and its flap. */
    support: { width: number; floor: number; flap: number };
    /** The cover's board: its five faces down the strip, and its whole length. */
    cover: { flap: number; top: number; back: number; bottom: number; lip: number; length: number };
    inner: { length: number; width: number; depth: number };
    /** The shut box outside, as Pacdora's Info gives it. */
    outer: { length: number; width: number; depth: number };
};

export function luxury360151Sizes(params: BoxParams): Luxury360151Sizes {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? sizeToMm(own, params) : t || 2;
    const back = L - BACK_SHORT - 2 * board;
    const wall = H - WALL_SHORT - 2 * board;
    const lip = H * LIP_SHARE;
    const flap = H - lip - board;
    const info = luxury360151Info(L, W, H, board);
    return {
        L, W, H, board,
        box: { back, side: W - SIDE_SHORT - 4 * board, front: back / 2, wall, half: wall / 2 },
        support: { width: L - SUPPORT_SHORT - 3 * board, floor: W - SUPPORT_FLOOR_SHORT - 6 * board, flap: luxury360151SupportFlap(L, H) },
        cover: { flap, top: W, back: H, bottom: W, lip, length: flap + 2 * W + H + lip },
        inner: info.inner,
        outer: info.outer,
    };
}

type Seg = { a: Pt; b: Pt };
/** One piece, from its cut outline's top left corner. */
type Sheet = { part: DesignPartKey; name: string; panels: Panel[]; cut: Pt[][]; slits: Seg[]; creases: Seg[]; bleed?: Pt[] };

const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ a: pt(ax, ay), b: pt(bx, by) });
const tick = (y: number): Seg => seg(0, y, TICK, y);
const panelOf = (part: DesignPartKey, id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
    ...{ id: `${part}-${id}`, name, polygon, foldAngle: 0, side: 'outside', part },
    ...more,
});
/** Paper beyond a board's edge: no board under it. */
const paper = (part: DesignPartKey, id: string, name: string, polygon: Pt[]): Panel => panelOf(part, `turnin-${id}`, name, polygon, { side: 'inside' });

/**
 * The interior box's boards, side by side: the back wall, the two side walls, and the front wall's two halves one
 * over the other, each with its hole.
 */
function boxBoard(name: string, { L, box }: Luxury360151Sizes): Sheet {
    const part = 'base-board';
    const { back, side, front, wall: h, half } = box;
    const xs = [0, back, back + side, back + 2 * side, back + 2 * side + front];
    const circle = (cx: number, cy: number) => Array.from({ length: ARC_STEPS }, (_, i) => {
        const a = (2 * Math.PI * i) / ARC_STEPS;
        return pt(cx + HOLE.radius * Math.cos(a), cy + HOLE.radius * Math.sin(a));
    });
    // The upper half's hole is by its near end, the lower half's by its far end: both by the front's middle once they stand.
    const hole = luxury360151Hole(L);
    const holes = [circle(xs[3] + hole.across, hole.down), circle(xs[4] - hole.across, half + hole.down)];
    return {
        part,
        name,
        cut: [rect(0, 0, xs[4], h), ...holes],
        slits: [seg(xs[1], 0, xs[1], h), seg(xs[2], 0, xs[2], h), seg(xs[3], 0, xs[3], h), seg(xs[3], half, xs[4], half)],
        creases: [],
        panels: [
            panelOf(part, 'back', 'Interior box board back wall', rect(0, 0, back, h)),
            panelOf(part, 'left', 'Interior box board side wall 1', rect(xs[1], 0, side, h)),
            panelOf(part, 'right', 'Interior box board side wall 2', rect(xs[2], 0, side, h)),
            panelOf(part, 'front-a', 'Interior box board front half 1', rect(xs[3], 0, front, half), { holes: [holes[0]] }),
            panelOf(part, 'front-b', 'Interior box board front half 2', rect(xs[3], half, front, half), { holes: [holes[1]] }),
        ],
    };
}

/**
 * The paper inside the interior box: front half, side wall, back wall, side wall, front half along one strip, three
 * creases over each corner. It is an inset short of the walls' top and foot; over the front halves it is half as high.
 */
function boxLiner(name: string, { box, board: t }: Luxury360151Sizes): Sheet {
    const part = 'liner';
    const { back, side, front, wall, half } = box;
    const g = luxury360151CornerPaper(t);
    const h = wall - 2 * INSET;
    const a0 = front, a1 = a0 + g, b0 = a1 + side, b1 = b0 + g, c0 = b1 + back, c1 = c0 + g, d0 = c1 + side, d1 = d0 + g;
    const width = d1 + front;
    // The step up to the full height is an inset inside each side wall.
    const outline = [pt(a1 + INSET, half), pt(a1 + INSET, 0), pt(d0 - INSET, 0), pt(d0 - INSET, half), pt(width, half), pt(width, h), pt(0, h), pt(0, half)];
    const three = (x: number, from: number) => [0, g / 2, g].map((dx) => seg(x + dx, from, x + dx, h));
    return {
        part,
        name,
        cut: [outline],
        slits: [],
        creases: [...three(a0, half), ...three(b0, 0), ...three(c0, 0), ...three(d0, half)],
        bleed: grown(outline, BLEED),
        panels: [
            panelOf(part, 'front-left', 'Interior box lining front half 1', rect(0, half, front, h - half)),
            panelOf(part, 'left', 'Interior box lining side wall 1', [pt(a1 + INSET, 0), pt(b0, 0), pt(b0, h), pt(a1, h), pt(a1, half), pt(a1 + INSET, half)]),
            panelOf(part, 'back', 'Interior box lining back wall', rect(b1, 0, back, h)),
            panelOf(part, 'right', 'Interior box lining side wall 2', [pt(c1, 0), pt(d0 - INSET, 0), pt(d0 - INSET, half), pt(d0, half), pt(d0, h), pt(c1, h)]),
            panelOf(part, 'front-right', 'Interior box lining front half 2', rect(d1, half, front, h - half)),
            paper(part, 'corner-1', 'Interior box lining corner 1', rect(a0, half, g, h - half)),
            paper(part, 'corner-2', 'Interior box lining corner 2', rect(b0, 0, g, h)),
            paper(part, 'corner-3', 'Interior box lining corner 3', rect(c0, 0, g, h)),
            paper(part, 'corner-4', 'Interior box lining corner 4', rect(d0, half, g, h - half)),
        ],
    };
}

/**
 * The paper outside the interior box: the same five walls along one strip, two boards and a millimetre between each
 * two, an edge strip and a turn-in above and below. The front halves stand in the lower half of the strip; the paper
 * turns in over their tops and round their ends, and is cut at 45° from each corner.
 */
function boxWrap(name: string, { box, board: t }: Luxury360151Sizes): Sheet {
    const part = 'base';
    const { back, side, front, wall, half } = box;
    const e = t + EDGE_OVER;
    const thin = e - EDGE_THIN;
    // The turn-ins above and below go no further than the wall less the board: 11.7 on a wall of 15.7 in 4 mm, 14.7 on 17.7 in 3 mm (31 December 2026).
    const T = Math.min(TURN, wall - t);
    const gap = 2 * t + CORNER_OUT;
    // Across: end turn-in, thin strip, front half, corner, side wall, corner, back wall, corner, side wall, corner, front half, thin strip, end turn-in.
    const end = luxury360151EndTurnIn(half, t);
    const x0 = end + thin, x1 = x0 + front, x2 = x1 + gap, x3 = x2 + side, x4 = x3 + gap, x5 = x4 + back;
    const x6 = x5 + gap, x7 = x6 + side, x8 = x7 + gap, x9 = x8 + front, xB = x9 + thin;
    const width = xB + end;
    // Down: turn-in, edge strip, wall, edge strip, turn-in; the front halves' top, and the top of the paper over it.
    const y0 = T + e, y1 = y0 + wall, yB = y1 + e, height = yB + T;
    const yh = y1 - half, yc = yh - thin - end;
    // The cut up from a front half's top turn-in to the side wall's: as far from the side wall as the front half's start is from the sheet's edge.
    const xn = x2 - x0;
    const mx = (x: number) => width - x;
    // Each slanted cut is at 45° through a corner of the walls: the side wall's top, the front half's top and its foot.
    const outline = [
        pt(x2 + T, 0), pt(x7 - T, 0), pt(mx(xn), T + x0), pt(mx(xn), yc), pt(mx(x0 + yh - e - yc), yc), pt(width, yh - e + x0),
        pt(width, yB - x0), pt(x9 - T, height), pt(x0 + T, height), pt(0, yB - x0),
        pt(0, yh - e + x0), pt(x0 + yh - e - yc, yc), pt(xn, yc), pt(xn, T + x0),
    ];
    const creases: Seg[] = [
        // The first front half: its end, the strip beyond it, its top and foot.
        seg(end, yh, end, y1), seg(x0, yh, x0, y1), seg(x0, yh - thin, x1, yh - thin), seg(x0, yh, x1, yh), seg(x1, yh, x1, y1),
        seg(x0, y1, x1, y1), seg(x0, y1 + thin, x1, y1 + thin),
        // The first side wall, and the corner between it and the front half above the front half.
        seg(x2, yh, x2, y1), seg(x1 + e, y0, x1 + e, yh - e), seg(x2, y0, x2, yh - e),
        seg(x2, T, x3, T), seg(x2, y0, x3, y0), seg(x3, y0, x3, y1), seg(x2, y1, x3, y1), seg(x2, yB, x3, yB),
        // The back wall: thin strips.
        seg(x4, y0, x4, y1), seg(x4, y0 - thin, x5, y0 - thin), seg(x4, y0, x5, y0), seg(x5, y0, x5, y1), seg(x4, y1, x5, y1), seg(x4, y1 + thin, x5, y1 + thin),
        // The second side wall.
        seg(x6, y0, x6, y1), seg(x6, T, x7, T), seg(x6, y0, x7, y0), seg(x6, y1, x7, y1), seg(x6, yB, x7, yB),
        // The second front half.
        seg(xB, y1, xB, yh), seg(x9, y1, x9, yh), seg(x8, yh - thin, x9, yh - thin), seg(x8, y1, x8, yh), seg(x8, yh, x9, yh),
        seg(x8, y1, x9, y1), seg(x8, y1 + thin, x9, y1 + thin),
        seg(x7, y1, x7, yh), seg(x8 - e, yh - e, x8 - e, y0), seg(x7, yh - e, x7, y0),
    ];
    const slits = [seg(xn, yc, x2, yh), seg(mx(xn), yc, x7, yh)];
    const flip = (poly: Pt[]) => poly.map((q) => pt(mx(q.x), q.y)).reverse();
    const frontTop = [pt(x0, yh - e), pt(x0 + yh - e - yc, yc), pt(xn, yc), pt(xn, T + x0), pt(x2, T), pt(x2, y1), pt(x1, y1), pt(x1, yh), pt(x0, yh)];
    const frontEnd = [pt(x0, yh - e), pt(x0, yB), pt(0, yB - x0), pt(0, yh - e + x0)];
    return {
        part,
        name,
        cut: [outline],
        slits,
        creases,
        bleed: grown(outline, BLEED),
        panels: [
            panelOf(part, 'front-left', 'Interior box front half 1', rect(x0, yh, front, half)),
            panelOf(part, 'left', 'Interior box side wall 1', rect(x2, y0, side, wall)),
            panelOf(part, 'back', 'Interior box back wall', rect(x4, y0, back, wall)),
            panelOf(part, 'right', 'Interior box side wall 2', rect(x6, y0, side, wall)),
            panelOf(part, 'front-right', 'Interior box front half 2', rect(x8, yh, front, half)),
            paper(part, 'top', 'Interior box turn-in top', [pt(x2, y0), pt(x2, T), pt(x2 + T, 0), pt(x7 - T, 0), pt(x7, T), pt(x7, y0), pt(x6, y0), pt(x5, y0), pt(x4, y0), pt(x3, y0)]),
            paper(part, 'bottom', 'Interior box turn-in foot', [pt(x0, y1), pt(x9, y1), pt(x9, yB), pt(x9 - T, height), pt(x0 + T, height), pt(x0, yB)]),
            paper(part, 'front-left-top', 'Interior box front half 1 turn-in top', frontTop),
            paper(part, 'front-left-end', 'Interior box front half 1 turn-in end', frontEnd),
            paper(part, 'front-right-top', 'Interior box front half 2 turn-in top', flip(frontTop)),
            paper(part, 'front-right-end', 'Interior box front half 2 turn-in end', flip(frontEnd)),
            paper(part, 'corner-2', 'Interior box corner 2', rect(x3, y0, gap, wall)),
            paper(part, 'corner-3', 'Interior box corner 3', rect(x5, y0, gap, wall)),
        ],
    };
}

/** The support board: its flap above the fold, its floor below. */
function supportBoard(name: string, { support }: Luxury360151Sizes): Sheet {
    const part = 'support-board';
    const { width, floor, flap } = support;
    return {
        part,
        name,
        cut: [rect(0, 0, width, flap + floor)],
        slits: [],
        creases: [seg(0, flap, width, flap)],
        panels: [
            panelOf(part, 'floor', 'Support board floor', rect(0, flap, width, floor)),
            panelOf(part, 'flap', 'Support board flap', rect(0, 0, width, flap), { hinge: hinge(pt(0, flap), pt(width, flap)), parentId: `${part}-floor`, foldAngle: 90 }),
        ],
    };
}

/** The paper inside the support board: an inset short of it all round, marked at the fold and either side of it. */
function supportLiner(name: string, { support, board: t }: Luxury360151Sizes): Sheet {
    const part = 'support-liner';
    const [width, height] = [support.width - 2 * INSET, support.flap + support.floor - 2 * INSET];
    const fold = support.flap - INSET;
    const apart = SUPPORT_CREASE.fixed + SUPPORT_CREASE.perBoard * t;
    const outline = rect(0, 0, width, height);
    return {
        part,
        name,
        cut: [outline],
        slits: [],
        creases: [tick(fold - apart), tick(fold), tick(fold + apart)],
        bleed: grown(outline, BLEED),
        panels: [
            panelOf(part, 'floor', 'Support board lining floor', rect(0, fold, width, height - fold)),
            panelOf(part, 'flap', 'Support board lining flap', rect(0, 0, width, fold), { hinge: hinge(pt(0, fold), pt(width, fold)), parentId: `${part}-floor`, foldAngle: 90 }),
        ],
    };
}

/** The paper outside the support board: an edge strip and a turn-in all round, each corner cut off at 45° across both. */
function supportWrap(name: string, { support, board: t }: Luxury360151Sizes): Sheet {
    const part = 'support';
    const { width: w, floor, flap } = support;
    const e = edgeStrip(t);
    const turn = luxury360151SupportTurnIn(flap);
    const O = turn + e;
    const [x1, y1, y2] = [O + w, O + flap, O + flap + floor];
    const [width, height] = [x1 + O, y2 + O];
    const c = O + turn;
    const outline = [pt(c, 0), pt(width - c, 0), pt(width, c), pt(width, height - c), pt(width - c, height), pt(c, height), pt(0, height - c), pt(0, c)];
    const creases: Seg[] = [
        seg(O, turn, x1, turn), seg(turn, O, turn, y1), seg(O, O, O, y1), seg(O, O, x1, O), seg(x1, y1, x1, O), seg(x1 + e, y1, x1 + e, O),
        seg(turn, y1, turn, y2), seg(O, y1, O, y2), seg(O, y1, x1, y1), seg(x1, y2, x1, y1), seg(x1 + e, y2, x1 + e, y1),
        seg(O, y2, x1, y2), seg(O, y2 + e, x1, y2 + e),
    ];
    // The corners are shared along the line from the board's corner to the middle of the cut.
    const m = c / 2;
    return {
        part,
        name,
        cut: [outline],
        slits: [],
        creases,
        bleed: grown(outline, BLEED),
        panels: [
            panelOf(part, 'floor', 'Support board floor', rect(O, y1, w, floor)),
            panelOf(part, 'flap', 'Support board flap', rect(O, O, w, flap), { hinge: hinge(pt(O, y1), pt(x1, y1)), parentId: `${part}-floor`, foldAngle: 90 }),
            paper(part, 'top', 'Support board turn-in flap edge', [pt(O, O), pt(m, m), pt(c, 0), pt(width - c, 0), pt(width - m, m), pt(x1, O)]),
            paper(part, 'bottom', 'Support board turn-in floor edge', [pt(O, y2), pt(x1, y2), pt(width - m, height - m), pt(width - c, height), pt(c, height), pt(m, height - m)]),
            paper(part, 'left', 'Support board turn-in left', [pt(O, O), pt(O, y2), pt(m, height - m), pt(0, height - c), pt(0, c), pt(m, m)]),
            paper(part, 'right', 'Support board turn-in right', [pt(x1, O), pt(width - m, m), pt(width, c), pt(width, height - c), pt(width - m, height - m), pt(x1, y2)]),
        ],
    };
}

const COVER_FACES = [['flap', 'front flap'], ['top', 'top'], ['back', 'back'], ['bottom', 'bottom'], ['lip', 'front lip']] as const;
/** The cover's faces down a strip from `from`: the lines between them, [flap's edge, flap | top, top | back, back | bottom, bottom | lip, lip's edge]. */
const coverLines = ({ cover }: Luxury360151Sizes, from = 0): number[] => {
    const ys = [from];
    for (const face of [cover.flap, cover.top, cover.back, cover.bottom, cover.lip]) ys.push(ys[ys.length - 1] + face);
    return ys;
};
/**
 * The cover's five faces as panels, `width` wide from `left`, between the lines `ys`: the bottom stays, the back and
 * the lip stand on it, the top lies on the back and the flap hangs from the top.
 */
function coverPanels(part: DesignPartKey, label: string, left: number, width: number, ys: number[], more: (face: string) => Partial<Panel> = () => ({})): Panel[] {
    const parents: Record<string, [parent: string, at: number] | undefined> = { flap: ['top', 1], top: ['back', 2], back: ['bottom', 3], bottom: undefined, lip: ['bottom', 4] };
    return COVER_FACES.map(([face, name], i) => {
        const parent = parents[face];
        return panelOf(part, face, `${label} ${name}`, rect(left, ys[i], width, ys[i + 1] - ys[i]), {
            ...(parent ? { hinge: hinge(pt(left, ys[parent[1]]), pt(left + width, ys[parent[1]])), parentId: `${part}-${parent[0]}`, foldAngle: 90 } : {}),
            ...more(face),
        });
    });
}

/** The cover's board: five faces between four creases, and two short cuts near the flap's edge. */
function coverBoard(name: string, s: Luxury360151Sizes): Sheet {
    const part = 'lid-board';
    const { L, board: t, cover } = s;
    const ys = coverLines(s);
    const hole = luxury360151Hole(L);
    const from = hole.down - SLIT_BEFORE_HOLE + t / 2;
    const to = from + SUPPORT_CREASE.fixed + SUPPORT_CREASE.perBoard * t;
    const slits = [-1, 1].map((way) => seg(L / 2 + way * hole.across, from, L / 2 + way * hole.across, to));
    return {
        part,
        name,
        // Pacdora's outline has a point a quarter and three quarters along the flap's edge.
        cut: [[pt(0, 0), pt(L / 4, 0), pt((3 * L) / 4, 0), pt(L, 0), pt(L, cover.length), pt(0, cover.length)]],
        slits,
        creases: ys.slice(1, 5).map((y) => seg(0, y, L, y)),
        panels: coverPanels(part, 'Cover board', 0, L, ys, (face) => (face === 'flap' ? { slits } : {})),
    };
}

/** Where the two points of the inside paper's flap edge lie from its corners (see LINER_POINT). */
export const luxury360151LinerPoint = ({ L, board: t, cover }: Pick<Luxury360151Sizes, 'L' | 'board' | 'cover'>) => (L / 4) * (1 - LINER_POINT / (cover.flap - 2 * t));

/** The paper inside the cover: an inset short of the board all round, marked at each fold and either side of it. */
function coverLiner(name: string, s: Luxury360151Sizes): Sheet {
    const part = 'lid-liner';
    const { L, board: t, cover } = s;
    const [width, height] = [L - 2 * INSET, cover.length - 2 * INSET];
    const folds = coverLines(s, -INSET).slice(1, 5);
    const x = luxury360151LinerPoint(s);
    const apart = t + COVER_CREASE;
    return {
        part,
        name,
        cut: [[pt(0, 0), pt(x, 0), pt(width - x, 0), pt(width, 0), pt(width, height), pt(0, height)]],
        slits: [],
        creases: folds.flatMap((y) => [tick(y - apart), tick(y), tick(y + apart)]),
        bleed: grown(rect(0, 0, width, height), BLEED),
        panels: coverPanels(part, 'Cover lining', 0, width, [0, ...folds, height]),
    };
}

/**
 * The paper outside the cover: the board with an edge strip and a turn-in all round. The turn-ins over the flap's and
 * the lip's edges are cut at 45° from the board's corners; the side turn-ins slant in at 10° at both ends.
 */
function coverWrap(name: string, s: Luxury360151Sizes): Sheet {
    const part = 'lid';
    const { L, W, board: t, cover } = s;
    const e = edgeStrip(t);
    const [side, top, foot] = [luxury360151SideTurnIn(W, L), luxury360151FlapTurnIn(L, cover.lip, t), luxury360151LipTurnIn(cover.lip, t, L)];
    const [xl, xr] = [side + e, side + e + L];
    const width = xr + e + side;
    const ys = coverLines(s, top + e);
    const [yt, yb] = [ys[0], ys[5]];
    const height = yb + e + foot;
    const slant = side * SLANT;
    const outline = [
        pt(xl + top, 0), pt(xr - top, 0), pt(xr + e, yt), pt(width, yt + slant), pt(width, yb - slant), pt(xr + e, yb),
        pt(xr - foot, height), pt(xl + foot, height), pt(side, yb), pt(0, yb - slant), pt(0, yt + slant), pt(side, yt),
    ];
    const creases: Seg[] = [seg(xl, top, xr, top)];
    for (let i = 0; i < 5; i++) {
        creases.push(seg(side, ys[i], side, ys[i + 1]), seg(xl, ys[i], xl, ys[i + 1]), seg(xl, ys[i], xr, ys[i]), seg(xr, ys[i + 1], xr, ys[i]), seg(xr + e, ys[i + 1], xr + e, ys[i]));
    }
    creases.push(seg(xl, yb, xr, yb), seg(xl, yb + e, xr, yb + e));

    // The paper over a board's edge and round it: folded back onto the inside of its face.
    const over = (id: string, label: string, polygon: Pt[], face: string, a: Pt, b: Pt): Panel =>
        panelOf(part, `turnin-${id}`, label, polygon, { hinge: hinge(a, b), parentId: `${part}-${face}`, foldAngle: 180, side: 'inside' });
    const panels = coverPanels(part, 'Cover', xl, L, ys);
    COVER_FACES.forEach(([face, label], i) => {
        const [a, b] = [ys[i], ys[i + 1]];
        const left = [pt(xl, a), pt(xl, b), ...(i === 4 ? [pt(side, b), pt(0, b - slant)] : [pt(0, b)]), ...(i === 0 ? [pt(0, a + slant), pt(side, a)] : [pt(0, a)])];
        panels.push(
            over(`${face}-left`, `Cover ${label} turn-in left`, left, face, pt(xl, a), pt(xl, b)),
            over(`${face}-right`, `Cover ${label} turn-in right`, left.map((q) => pt(width - q.x, q.y)).reverse(), face, pt(xr, a), pt(xr, b)),
        );
    });
    panels.push(
        over('flap', 'Cover front flap turn-in', [pt(side, yt), pt(xl + top, 0), pt(xr - top, 0), pt(xr + e, yt)], 'flap', pt(xl, yt), pt(xr, yt)),
        over('lip', 'Cover front lip turn-in', [pt(side, yb), pt(xr + e, yb), pt(xr - foot, height), pt(xl + foot, height)], 'lip', pt(xl, yb), pt(xr, yb)),
    );
    return { part, name, cut: [outline], slits: [], creases, bleed: grown(outline, BLEED), panels };
}

export const LUXURY_360151_PARTS = ['base-board', 'liner', 'base', 'support-board', 'support-liner', 'support', 'lid-board', 'lid-liner', 'lid'] as const;
/** Pacdora's names of the nine pieces, in its canvas order (the support board's own name read on its page on 25 December 2026). */
export const LUXURY_360151_NAMES = [
    'Hard board paper of interior box', 'Inside - Wrapping paper of interior box', 'Outside - Wrapping paper of interior box',
    'Interior support board', 'Inside - Wrapping paper of interior support board', 'Outside - Wrapping paper of interior support board',
    'Hard board paper of cover box', 'Inside - Wrapping paper of cover box', 'Outside - Wrapping paper of cover box',
] as const;

/** The nine pieces, in Pacdora's order, each from its own cut corner. */
export function luxury360151Sheets(s: Luxury360151Sizes): Sheet[] {
    const N = LUXURY_360151_NAMES;
    return [
        boxBoard(N[0], s), boxLiner(N[1], s), boxWrap(N[2], s),
        supportBoard(N[3], s), supportLiner(N[4], s), supportWrap(N[5], s),
        coverBoard(N[6], s), coverLiner(N[7], s), coverWrap(N[8], s),
    ];
}

// Five decimals: a mark of 0.0001 mm stays one where a piece lies at a place on the sheet that is not a round number.
const n = (v: number) => String(round(v, 5));
const closedPath = (outline: Pt[], dx: number, dy: number) => outline.map((q, i) => `${i ? 'L' : 'M'}${n(q.x + dx)} ${n(q.y + dy)}`).join(' ') + ' Z';
const linePath = ({ a, b }: Seg, dx: number, dy: number) => `M${n(a.x + dx)} ${n(a.y + dy)} L${n(b.x + dx)} ${n(b.y + dy)}`;
/** A piece's lines as paths, moved by (dx, dy). */
const paths = (sheet: Sheet, dx = 0, dy = 0) => ({
    cutPath: [...sheet.cut.map((outline) => closedPath(outline, dx, dy)), ...sheet.slits.map((line) => linePath(line, dx, dy))].join(' '),
    creasePaths: sheet.creases.map((line) => linePath(line, dx, dy)),
    bleedPath: sheet.bleed ? closedPath(sheet.bleed, dx, dy) : '',
});

export function generateRigidLuxury360151(params: BoxParams): DielineResult {
    const s = luxury360151Sizes(params);
    const { L, W, H, box, support, cover, inner, outer } = s;
    const sheets = luxury360151Sheets(s);
    // The interior box's board beside its inside paper, its long outside paper under them, then the support board's
    // three pieces and the cover's three.
    const rows = [[0, 1], [2], [3, 4, 5], [6, 7, 8]];
    const panels: Panel[] = [];
    const labels: SheetLabel[] = [];
    let y = 0;
    for (const row of rows) {
        const grid = sheetGrid([row.map((i): [string, Panel[]] => [sheets[i].name, sheets[i].panels])]);
        const area = bounds(grid.panels.map((panel) => panel.polygon));
        panels.push(...place(grid.panels, area.minX, area.minY + y));
        labels.push(...grid.labels.map((label) => ({ ...label, y: label.y + y })));
        y += area.height + ROW_GAP;
    }
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const result = buildDielineResult(panels, {
        parts: [...LUXURY_360151_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: BLEED,
        sizes: { inner: size(inner.length, inner.width, inner.depth), knife: size(L, W, H), outer: size(outer.length, outer.width, outer.depth), foldOffset: 0 },
    });
    // Every piece's own lines, as Pacdora draws them, set where the piece lies on the sheet.
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const placed = sheets.map((sheet) => {
        const at = bounds(result.panels.filter((panel) => panel.part === sheet.part).map((panel) => panel.polygon));
        partPaths[sheet.part] = paths(sheet);
        return paths(sheet, at.minX, at.minY);
    });
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number, quantity = 1): ChipboardPiece => ({ part, name, width: round(width, 2), height: round(height, 2), quantity });
    return {
        ...result,
        partPaths,
        dxfBleed: true,
        cutPath: placed.map((p) => p.cutPath).join(' '),
        creasePaths: placed.flatMap((p) => p.creasePaths),
        bleedPath: placed.map((p) => p.bleedPath).filter(Boolean).join(' '),
        chipboard: [
            piece('base-board', 'Interior box back wall board', box.back, box.wall),
            piece('base-board', 'Interior box side wall board', box.side, box.wall, 2),
            piece('base-board', 'Interior box front half board', box.front, box.half, 2),
            piece('support-board', 'Support board (one piece)', support.width, support.flap + support.floor),
            piece('lid-board', 'Cover board (one piece)', L, cover.length),
        ],
    };
}
