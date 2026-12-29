import type { Pt } from '@/types/design';

/**
 * Pacdora 102051 (hanging flip-top window box) as a drawing for any size and board.
 *
 *          [tongue]                  [hang tab]
 *          [top    ] [dust ]         [hang flap] [dust ]
 *   [glue] [front  ] [side ]         [back     ] [side ] [cover] [cover lining + lock tab]
 *          [bottom ] [hook ]         [bottom   ] [hook ]
 *
 * The front has the window. The back's top flap folds forward to the middle of the box, where its hang tab stands
 * up through the slit of the front's top flap; that flap's tongue goes down a slot at the back. The cover goes
 * round the last side and shuts over the front, its lining folded back inside it, and the lock tab cut out of the
 * lining stays on the cover's edge and goes into the slot on the crease between the front and the first side.
 *
 * Every part is a rule in the Manufacture length, width and height and the board, read off Pacdora's own DXF
 * exports and its editor's drawing on 18 stocks (docs/pacdora-reverse-engineering/hanging-flip-top-window-102051.md).
 * Millimetres, y down from the sheet's top edge, as the editor has it.
 */

/** What a board changes in the drawing. */
export type HangingFlipTopWindowBoard = {
    /** Caliper. */
    t: number;
    /** Flute, not paperboard. */
    flute: boolean;
    /** The round relief at each end of a bottom crease: its radius and how far it cuts into the wall. A bottom flap's side stands the radius in from the wall crease. */
    relief: { r: number; h: number };
    /** The back's bottom flap starts this far past the middle of the side flap beside it. */
    shoulder: number;
    /** The lock tab's neck: how far from the cover's edge it is at its widest. */
    neck: number;
    /** How far a dust flap's end leans. */
    taper: number;
    bleedMm: number;
};

export type HangingFlipTopWindowRules = {
    /** Glue flap width. */
    glue: number;
    /** The tuck tongue: its height, and the radius of its two end corners. */
    tongue: number;
    tongueR: number;
    /** Its width at the crease and at its end (its shoulders are 4 mm wider than its crease), and its shoulders' corner radius. */
    tongueBase: number;
    tongueEnd: number;
    shoulderR: number;
    /** The thumb cut in the middle of the tuck slot. A tongue 30 wide or less has none. */
    thumb: boolean;
    /** The hang tab: width, height, corner radius, and how far apart the two end rounds of its hole are. */
    hangW: number;
    hangH: number;
    hangR: number;
    /** Its hole: the distance between the centres of its two round ends, their radius, and the radius of the round between them. */
    holeSpan: number;
    holeEnd: number;
    holeBulge: number;
    /** How long a dust flap is. */
    dustLength: number;
    /** The window: width, height, corner radius. */
    windowW: number;
    windowH: number;
    windowR: number;
    /** A dust flap's side stands this far in from the wall crease, this far above the top crease. */
    dustInset: number;
    /** Its sides lean in this much more up to its end. */
    dustTaper: number;
    /** The round relief below the top crease at a dust flap's foot. */
    dustRelief: number;
    /** The notch in a dust flap's end that lets the hang tab through, when the flap reaches it: depth from the flap's end and radius. None: 0. */
    notch: number;
    notchR: number;
    /** The slit for the hang tab in the front's top flap: half its width. */
    slitR: number;
    /** The cover's lock tab: how far it stands out, its corner radius, how long its crease and its slot are, and its width at its neck and at its end. */
    lockTab: number;
    lockTabR: number;
    lockLength: number;
    lockNeck: number;
    lockEnd: number;
    /** Bottom flaps: depth of the front's and the back's, depth of the two side ones, their corner radius. */
    bottom: number;
    bottomSide: number;
    bottomR: number;
    /** Bottom flaps: how far the front's ears and the back's shoulders stand in from the wall, and how far down a side flap's slant ends. */
    bottomEar: number;
    bottomSlant: number;
};

const DEG = Math.PI / 180;
const TAN15 = Math.tan(15 * DEG);
const EPS = 1e-9;
const roundTo = (v: number, step: number) => Math.round(v / step + EPS) * step;
/** To the nearest whole number, a half going up. */
const halfUp = (v: number) => Math.floor(v + 0.5 + EPS);
const ceil = (v: number) => Math.ceil(v - EPS);
const floor = (v: number) => Math.floor(v + EPS);

/**
 * Sizes that stay the same on every reference: five DXF sizes at 0.5 mm (120 × 20 × 160, 150 × 20 × 160,
 * 150 × 35 × 160, 150 × 35 × 200, 90 × 25 × 120), the editor's drawing of 120 × 20 × 160 on 18 stocks, and the
 * range sweep of 24 and 25 December 2026: 309 sizes on 0.5 mm white and 6 on E flute
 * (fixtures/dielines/sweeps/hanging-flip-top-window-box-102051.json).
 */
export const HANGING_FLIP_TOP = {
    /** The tongue's shoulders, two boards above its crease, are 4 mm wider than its crease. */
    tongue: { shoulder: 4 },
    /** The thumb cut at the tuck slot: a half round of 5 mm. */
    thumb: 5,
    /** An ear of the front's bottom flap is this much narrower than half the width. */
    earTrim: 0.5,
} as const;

/**
 * GLUE: the glue flap is 13 wide, and wider in steps as the length and width together (to the millimetre, a half goes
 * up) reach 125, 250, 300, 350 and 400: 16, 19, 25, 35, 45. It is never wider than the box. Each step is read from
 * both sides: 124.2 and 124.3 → 13, 124.5 and 124.6 → 16; 249 → 16 and 249.5 → 19; 299 → 19 and 299.5 → 25;
 * 349 → 25 and 349.5 → 35; 399 → 35 and 399.5 → 45; 45 still at 460, 500, 530, 560, 660, 860, 1060 and 1150. At
 * W 20, 20.6 and 30 it is the width from where the step would be wider (L 280 to 500 × 20.6, 345 to 500 × 30). Its
 * ends lean 15°.
 * "Never wider than the box" is the side it lies on, which is two boards wider than the width, less 1: the width
 * itself in 0.5 mm board, and read on E-flute at L 2000 (25 December 2026): 24 at W 22, 27 at 25, 32 at 30, 37 at 35,
 * 42 at 40, 44 at 42 in 1.5 mm board, 23.2 at W 22 and 31.2 at W 30 in 1.1 mm, and the step's 45 at W 46 and 50 in both.
 */
const GLUE_SHORT = 1;
const GLUE = [[0, 13], [125, 16], [250, 19], [300, 25], [350, 35], [400, 45]] as const;
/**
 * TONGUE: a tenth of the height to the millimetre (a half goes up), 10 at least and 25 at most: 10 at H 21.6 to 104,
 * 11 at 105 to 110, 12 at 115 and 124, 13 at 125 to 134, 14 at 135, 15 at 145, 16, 20, 24 at 160, 200, 240, 25 at
 * 250 to 500 and at 2000. It is never deeper than it is wide at its crease: 20, 18, 15 at L 40, 35, 30 and H 300, 10 at
 * L 20.6 and H 160 (29 December 2026). Its end corners, and the lock tab's, are a fifth
 * of it to the millimetre. It is 40 wide at its crease, half the length to the millimetre (a half goes up) where
 * that is less (L 51 to 79: 26 to 40), and four fifths of that to the millimetre at its end. A tongue 30 wide or
 * less (L 51 to 60) has no thumb cut at its slot; 31 and wider (L 61 up) has. Its shoulders' corners are 1 mm, and
 * 0.5 mm on a tongue of 10 (H 21.6 to 104; 1 mm from H 105).
 */
const TONGUE = { share: 1 / 10, min: 10, max: 25, round: 1 / 5, base: 40, baseShare: 1 / 2, endShare: 0.8, thumbAbove: 30, shoulderR: 1, shoulderLeast: 0.5 };
/**
 * HANG: the hang tab is 45 wide from L 60 to 150, and one and a half times half the length to the millimetre (a half
 * goes up) below that: 39, 40.5, 42, 43.5, 43.5, 45 at L 51, 53, 55, 57, 58, 59. Above 150 it is one and a half times
 * a quarter of the length to the millimetre: 57 at L 151 to 153, 58.5 at 155 and 157, 64.5 at 170, 69 at 185, 72 at
 * 190, 75 at 199 and 200, 79.5 at 210, 84 at 225, 117 at 310, 187.5 at 500, 375 at 1000 (30 lengths read). It is a
 * third of its width high, 24 at least, and its corners are a tenth of its height, rounded up, 10 at most (3 to
 * L 240, 4 at 250 to 320, 5 at 350 and 400, 7 at 500; 10 at L 1000, where a tenth is 12.5: the one reading of the cap).
 * Its hole is at half its height and two thirds of its width over all: two 3 mm rounds and a 6 mm round between them.
 *
 * A box wider than 150 (so longer than 150 too) has the tab a third of its width high with no least height (20, 22.5
 * at 160 × 151, 180 × 151, where a narrower box has 24), and a hole that grows with the tab: its end rounds are a
 * tenth of the tab's height to the half millimetre (a half goes up), the round between them twice that (2, 2.5, 2.5,
 * 2.5, 3, 3, 4, 5 at a height of 20, 22.5, 25, 25.5, 27.5, 31.5, 37.5, 50). Read at W 150 and 151 on L 180, 200 and
 * 400: 150 has the 3 mm hole, 151 the grown one. The hole's end rounds are never over 10 mm (25 December 2026, at
 * W 200: 9 at L 720, 10 at L 800, 880, 960, 1200, 1600 and 2000, where a tenth of the tab's height is 10 to 25).
 *
 * On a box under 45 long the tab is lower, by its hole: the end rounds are an eighth of half the length (both to the
 * millimetre and half millimetre, a half goes up), 3 at most, and the tab is eight of them high, so 12, 12, 16, 20, 20, 24, 24 at
 * L 20.6, 25, 30, 35, 40, 45, 50 (29 December 2026).
 */
const HANG = { width: 45, height: 24, wideAbove: 150, quarter: 1.5, heightShare: 1 / 3, roundShare: 1 / 10, roundMax: 10, holeShare: 2 / 3, holeEnd: 3, holeEndMax: 10, grownAbove: 150 };
/** DUST_SHARE: a dust flap is as long as the box is wide, and a third of the length (rounded up) at most: 17, 18, 19, 19, 20, 20 at L 51, 53, 55, 57, 59, 60; 24 at L 70, 30 at 90, 34 at 100, 37 at 110, 40 at 120, 41 at 121, 57 at 170, 67 at 200 (W 20.6 to 165). */
const DUST_SHARE = 1 / 3;
/** WINDOW_SHARE: the window is two thirds of the length and of the height, each to the millimetre (L 51 to 1000, H 21.6 to 2000). */
const WINDOW_SHARE = 2 / 3;
/**
 * WINDOW_ROUND: its corners are a thirtieth of the height, rounded up, 10 at most: 1, 2, 2, 2, 3, 4, 4, 5, 6, 7, 8,
 * 9, 10, 10, 10 at H 30, 40, 50, 60, 80, 95, 110, 135, 160, 200, 240, 250, 280, 320, 2000. A window under 20 high
 * (H under 30) has a twentieth of its own height, not rounded: 0.7 and 0.85 at H 21.6 and 25. Never over half the window's
 * width, to the millimetre below: 8 on the 17 mm window of 25 × 21 × 300 (29 December 2026).
 */
const WINDOW_ROUND = { share: 1 / 30, max: 10, ownShare: 1 / 20 };
/** DUST_STEP: a dust flap's inset is 2 mm more than the board's below W 30 and 3 mm more from W 30: one millimetre for every full 10 of width, 3 at most. */
const DUST_STEP = 10;
const DUST_STEP_MAX = 3;
/**
 * LOCK_TAB: the lock tab's crease and its slot are a third of the height to the millimetre long, 30 at most (7, 8, 10,
 * 13, 17, 20, 22, 27, 28 at H 21.6, 25, 30, 40, 50, 60, 67, 80, 85; 30 from H 90). At its neck the tab is a tenth
 * wider than that, taken up to the half millimetre (8, 9, 11, 14.5, 19, 22, 24.5, 30, 31, 33); at its end a tenth
 * narrower, taken down to the millimetre (6, 7, 9, 11, 15, 18, 19, 24, 25, 27). It stands out two thirds of the width
 * to the millimetre (13, 14, 15, 15, 17, 18, 20 at W 20, 21, 22, 23, 25, 27, 30) and two thirds of its crease at most
 * (5, 5, 7, 9, 11, 13, 15, 18, 19 at the heights above with W 21 to 30; 20 from H 90).
 */
const LOCK_TAB = { share: 2 / 3, length: 30, lengthShare: 1 / 3, flare: 1 / 10 };
/**
 * LOCK_TAB_NECK: the lock tab stands out three of its necks to the millimetre (a half goes up) at least, still two thirds of the
 * width at most. Seen where the crease is short for the board: 8 on E flute at H 30 (neck 2.5), 15 at 2.5 and 3 mm and H 40
 * (neck 5), and 26 from 3.1 mm (neck 8.5) at any height: 21 at W 31, 26 from W 40 up (28 and 29 December 2026).
 */
const LOCK_TAB_NECK = 3;
/**
 * BOTTOM: the depth of the front's and back's bottom flaps and of the two side ones. Pacdora steps them; they are
 * not straight between readings. Read on its drawing on 0.5 mm white (B flute at W 30 and E flute at W 30, 40, 45,
 * 60 and 160 read the same, so the board does not change them):
 *   below W 32: front and back W/2 + W/4 to the nearest half millimetre (a half goes up); side W/2 + floor(3 (W + 1) / 8)
 *               (every width from 20 to 31);
 *   from W 32:  front and back W/2 + floor(W/5) + 4 (every width from 32 to 60, then 62, 65, 68, 70, 72, 75, 80, 85,
 *               90); from where that passes 22 it stays W/2 + 22 (W 95, 100, 105, 110), until a fifth of the width to
 *               the millimetre (a half goes up) is more: 23, 23, 24, 24, 27, 30, 30, 30, 31, 31, 32, 33, 36, 38, 40,
 *               40, 50 at W 113, 115, 118, 120, 135, 150, 151, 152, 153, 155, 158, 165, 180, 190, 199, 200, 250;
 *               side W/2 + floor((2 × front + 1) / 4), half the width taken to the nearest half millimetre
 *               (W 20.6, 21.3, 21.5, 22.5, 22.7, 24.4, 33.3).
 */
const BOTTOM = {
    /** The narrowest width read. Below it: the depths at this width, in proportion (not read: Pacdora takes no width under 20.6 on 0.5 mm board). */
    from: 20,
    /** The upper rule starts at this width (31 and 32 are read; nothing between them). */
    wide: 32,
    narrow: { mainStep: 1 / 2, sideShare: 3 / 8 },
    wider: { mainEvery: 5, mainMore: 4, mainRest: 22 },
} as const;
/**
 * BOTTOM_ROUND: the bottom flaps' corners are a quarter of what the front's flap is deeper than half the width, to the
 * millimetre (a half goes up): 1 at W 21.5 to 22.7, 2 at 23 to 31, 3 at 32 to 49, 4 at 50 to 68, 5 at 70 to 85, 6 at
 * 90 to 120, 7 at 135, 8 at 150 to 165, 9 at 180, 10 at 200, 13 at 250. A width that rounds to 21 or less (20, 20.6,
 * 21, 21.3) has square corners, and so has a length to 32 (22, 25, 30, 31, 31.7 and 32 at W 22 to 30; 32.5 has them round).
 */
const BOTTOM_ROUND = { above: 21, longAbove: 32, share: 1 / 4 };
/** BOTTOM_SIDE_ROOM: a side flap stops this far short of the middle of the length (29, 34, 39, 44, 49, 59, 99, 119, 124.5 at L 60, 70, 80, 90, 100, 120, 200, 240, 251 with W from about 2L/3 up). */
const BOTTOM_SIDE_ROOM = 1;
/**
 * SLIT and NOTCH. The slit for the hang tab is 2 boards wide; 3 boards where the box is longer than 100, or where it
 * is at least half as wide as long; 5 boards where both. Read at 0.5 mm: 2 at L 51 to 100 with W under L/2 (W 20 to
 * 45), 1 at L 45 and 50 with W under L/2, and 2 at L 35 and 40, 1 at 20.6, 25 and 30, with W at least L/2 (29 December 2026);
 * 3 at L 101 to 500 with W under L/2, and at 70 × 35 to 70, 90 × 45 to 70, 100 × 50 to 70; 5 at 120 × 60 to 120.
 * Where a dust flap reaches the hang tab it has a notch as wide as the slit, round at its bottom. Its bottom is on
 * the whole millimetre at or below where the slit's round end is, half the slit's width short of the tab: 5, 6, 6, 6
 * for a tab 6.25, 6.75, 7, 7.25 from the wall (L 53, 57, 59, 58; 2 boards), 52 for 52.75 (170 × 60; 3 boards), 36 for
 * 38 (121 × 70; 5 boards), and every whole and half millimetre from L 60 to 150. A notch no deeper than it is wide
 * is not cut.
 */
const SLIT = { boards: [1, 2, 3, 5], above: [30, 50, 100], deepShare: 1 / 2 };

/**
 * BOTTOM_EAR: the front's and back's bottom flaps are cut in by half the width at each end, and the side flaps' slant
 * ends that far down; both to the nearest half millimetre, and a third of the length at most, to the nearest half
 * millimetre too (20, 23.5, 26.5, 30, 33.5, 40, 66.5, 83.5 at L 60, 70, 80, 90, 100, 120, 200, 251 with W from 2L/3 up).
 */
const bottomEar = (L: number, W: number) => Math.min(halfUp(W), halfUp(2 * L / 3)) / 2;
/** BOTTOM, as a function of the width. */
function bottomDepths(W: number): { bottom: number; bottomSide: number } {
    const { narrow, wider } = BOTTOM;
    const at = (w: number): [main: number, side: number] => {
        // A side flap stands on half the width to the nearest half millimetre (W 20.6, 21.3, 21.5, 22.5, 22.7, 24.4).
        const half = halfUp(w) / 2;
        if (w < BOTTOM.wide - EPS) return [w / 2 + halfUp(w / 4 / narrow.mainStep) * narrow.mainStep, half + floor((w + 1) * narrow.sideShare)];
        const main = w / 2 + Math.min(floor(w / wider.mainEvery) + wider.mainMore, Math.max(wider.mainRest, halfUp(w / wider.mainEvery)));
        return [main, half + floor((2 * main + 1) / 4)];
    };
    // Under the narrowest width read: its depths, in proportion.
    const [main, side] = at(Math.max(W, BOTTOM.from));
    const scale = Math.min(1, W / BOTTOM.from);
    return { bottom: main * scale, bottomSide: side * scale };
}

/**
 * Pacdora's own sizing of every part, in Manufacture millimetres. Each rule is exact on every reference; where a
 * rule rounds or steps, the readings that fix it are named at its constant above.
 */
export function hangingFlipTopWindowRules(L: number, W: number, H: number, board: HangingFlipTopWindowBoard): HangingFlipTopWindowRules {
    const { t } = board;
    const tongueBase = Math.min(TONGUE.base, halfUp(L * TONGUE.baseShare));
    const tongue = Math.min(TONGUE.max, tongueBase, Math.max(TONGUE.min, halfUp(H * TONGUE.share)));
    const tongueR = halfUp(tongue * TONGUE.round);
    const windowH = halfUp(H * WINDOW_SHARE);
    const quarter = halfUp(L / 4);
    const hangW = L > HANG.wideAbove + EPS ? HANG.quarter * quarter : Math.min(HANG.width, HANG.quarter * halfUp(L / 2));
    const grown = W > HANG.grownAbove + EPS;
    // Under 45 long the hole, and the tab with it, is smaller.
    const shortEnd = Math.min(HANG.holeEnd, halfUp(halfUp(L / 2) / 4) / 2);
    const hangH = grown ? hangW * HANG.heightShare : Math.max(HANG.height * shortEnd / HANG.holeEnd, hangW * HANG.heightShare);
    const holeEnd = grown ? Math.min(HANG.holeEndMax, halfUp(hangH * HANG.roundShare * 2) / 2) : shortEnd;
    // Read on 14 calipers: the step and the caliper to the nearest 0.05 mm.
    const dustInset = Math.min(DUST_STEP_MAX, floor(W / DUST_STEP)) + roundTo(t, 0.05);
    // Up to 0.5 mm 1.3 boards, over it 1.2 boards, to the nearest 0.05 mm; 1 at most under 1 mm (0.82 to 0.98 all read 1), and
    // never more than half the inset, where the relief is a half round. Read at 400 x 300 x 400 on 23 papers and 40 flute
    // thicknesses from 0.2 to 5 mm (28 and 29 December 2026).
    const dustRelief = Math.min(roundTo((t <= 0.5 + EPS ? 1.3 : 1.2) * t, 0.05), t < 1 - EPS ? 1 : Infinity, dustInset / 2);
    const dustLength = Math.min(W, ceil(L * DUST_SHARE));
    const deep = W >= L * SLIT.deepShare - EPS;
    // Four widths, one step wider at each length and where the box is deep.
    const slitBoards = SLIT.boards[SLIT.above.filter((from) => L > from + EPS).length - (deep ? 0 : 1)] ?? SLIT.boards[0];
    // The hang tab stands this far from the side wall; the slit's round end is half the slit's width nearer.
    const tabAt = (L - hangW) / 2;
    const slitR = slitBoards * t / 2, notchR = 2 * slitR;
    const notchFloor = floor(tabAt - slitR);
    const depth = dustLength - notchFloor;
    const notch = depth > notchR + EPS ? depth : 0;
    const { bottom, bottomSide } = bottomDepths(W);
    const lockLength = Math.min(LOCK_TAB.length, halfUp(H * LOCK_TAB.lengthShare));
    return {
        glue: Math.min(W + 2 * t - GLUE_SHORT, GLUE.reduce((wide, [from, width]) => (halfUp(L + W) >= from ? width : wide), 0)),
        tongue, tongueR, tongueBase, tongueEnd: halfUp(tongueBase * TONGUE.endShare), thumb: tongueBase > TONGUE.thumbAbove + EPS,
        shoulderR: tongue > TONGUE.min + EPS ? TONGUE.shoulderR : TONGUE.shoulderLeast,
        hangW, hangH, hangR: Math.min(HANG.roundMax, ceil(hangH * HANG.roundShare)), holeSpan: hangW * HANG.holeShare - 2 * holeEnd, holeEnd, holeBulge: 2 * holeEnd,
        windowW: halfUp(L * WINDOW_SHARE), windowH, windowR: windowH * WINDOW_ROUND.ownShare < 1 - EPS ? windowH * WINDOW_ROUND.ownShare : Math.min(WINDOW_ROUND.max, ceil(H * WINDOW_ROUND.share), floor(halfUp(L * WINDOW_SHARE) / 2)),
        dustInset, dustTaper: board.taper, dustRelief, dustLength,
        notch, notchR: notch ? notchR : 0,
        slitR,
        lockTab: Math.min(halfUp(W * LOCK_TAB.share), Math.max(halfUp(lockLength * LOCK_TAB.share), halfUp(board.neck * LOCK_TAB_NECK))), lockTabR: tongueR, lockLength,
        lockNeck: ceil(lockLength * (1 + LOCK_TAB.flare) * 2) / 2, lockEnd: floor(lockLength * (1 - LOCK_TAB.flare)),
        bottom, bottomSide: Math.min(bottomSide, L / 2 - BOTTOM_SIDE_ROOM),
        bottomR: halfUp(W) > BOTTOM_ROUND.above && L > BOTTOM_ROUND.longAbove + EPS ? halfUp((bottom - W / 2) * BOTTOM_ROUND.share) : 0,
        bottomEar: bottomEar(L, W), bottomSlant: bottomEar(L, W),
    };
}

/**
 * A straight cut; an arc about `c` from one angle to another (degrees, clockwise on the sheet from the x axis,
 * as y is down); or a quadratic curve with its middle point `q` (Pacdora's round corners).
 */
export type Seg = { a: Pt; b: Pt; c?: Pt; r?: number; from?: number; to?: number; q?: Pt };

const at = (c: Pt, r: number, deg: number): Pt => ({ x: c.x + r * Math.cos(deg * DEG), y: c.y + r * Math.sin(deg * DEG) });

/** A run of cuts, each starting where the last ended. */
class Trace {
    readonly segs: Seg[] = [];
    constructor(public cur: Pt) {}
    to(x: number, y: number) {
        const b = { x, y };
        if (Math.hypot(b.x - this.cur.x, b.y - this.cur.y) > 1e-9) this.segs.push({ a: this.cur, b });
        this.cur = b;
        return this;
    }
    /** An arc that starts at the current point. */
    arc(cx: number, cy: number, r: number, from: number, to: number) {
        const c = { x: cx, y: cy };
        const b = at(c, r, to);
        this.segs.push({ a: this.cur, b, c, r, from, to });
        this.cur = b;
        return this;
    }
    /**
     * Straight on towards the corner at (x, y) and round it with radius `r` into the direction of (nx, ny):
     * Pacdora's corner, one quadratic curve with the corner as its middle point. Ends on the far side of the round.
     */
    round(x: number, y: number, r: number, nx: number, ny: number) {
        if (r <= EPS) return this.to(x, y);
        const inLen = Math.hypot(x - this.cur.x, y - this.cur.y), outLen = Math.hypot(nx - x, ny - y);
        const u = { x: (x - this.cur.x) / inLen, y: (y - this.cur.y) / inLen }, v = { x: (nx - x) / outLen, y: (ny - y) / outLen };
        const d = r * Math.tan(Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y))) / 2);
        this.to(x - u.x * d, y - u.y * d);
        const b = { x: x + v.x * d, y: y + v.y * d };
        this.segs.push({ a: this.cur, b, q: { x, y } });
        this.cur = b;
        return this;
    }
    add(segs: Seg[]) {
        for (const s of segs) {
            if (s.c || s.q) this.segs.push({ ...s, a: this.cur });
            else this.to(s.b.x, s.b.y);
            this.cur = s.b;
        }
        return this;
    }
}

const quad = (a: Pt, q: Pt, b: Pt, u: number): Pt => {
    const v = 1 - u;
    return { x: v * v * a.x + 2 * u * v * q.x + u * u * b.x, y: v * v * a.y + 2 * u * v * q.y + u * u * b.y };
};

/** Points along a run, arcs within 0.0005 mm of their chords. The first point is left out. */
function sample(segs: Seg[]): Pt[] {
    const out: Pt[] = [];
    for (const s of segs) {
        if (s.c) {
            const sweep = (s.to! - s.from!) * DEG;
            const n = Math.max(8, Math.ceil(Math.abs(sweep) / Math.sqrt(8 * 0.0005 / s.r!)));
            for (let i = 1; i < n; i++) out.push(at(s.c, s.r!, s.from! + (s.to! - s.from!) * i / n));
        } else if (s.q) {
            for (let i = 1; i < 32; i++) out.push(quad(s.a, s.q, s.b, i / 32));
        }
        out.push(s.b);
    }
    return out;
}

/**
 * QUAD_SPLIT: Pacdora moves a round corner's curve out by moving its two ends and meeting their tangents; where the
 * middle of that curve is further than this from where the corner's own middle lands, it makes two curves, split at
 * the middle. A square corner is one curve at a 3 mm bleed (0.18 mm off) and two at 5 mm (0.30 mm off): the limit
 * is between the two, not pinned closer.
 */
const QUAD_SPLIT = 0.25;

/**
 * The print edge: a run of cuts moved out by `b`, as in Pacdora's export. A line moves along its normal and meets
 * the next where the two cross; a line the crossings leave no room for drops out and its neighbours meet each other
 * (a valley narrower than two bleeds closes, lines on one level become one); a round corner's curve moves out as
 * QUAD_SPLIT says and is cut where a line that lost its neighbour crosses it.
 */
function grow(segs: Seg[], b: number): Pt[] {
    type Line = { a: Pt; b: Pt; d: Pt };
    const lines: Line[] = [];
    const push = (a: Pt, c: Pt) => {
        const len = Math.hypot(c.x - a.x, c.y - a.y);
        if (len > 1e-9) lines.push({ a, b: c, d: { x: (c.x - a.x) / len, y: (c.y - a.y) / len } });
    };
    /** The run goes clockwise on the sheet: out is to the left of the way it goes. */
    const out = (p: Pt, from: Pt, to: Pt): Pt => {
        const len = Math.hypot(to.x - from.x, to.y - from.y);
        return { x: p.x + (to.y - from.y) / len * b, y: p.y - (to.x - from.x) / len * b };
    };
    const curve = (a: Pt, q: Pt, c: Pt, depth: number) => {
        const [a2, c2] = [out(a, a, q), out(c, q, c)];
        // The tangents at the two moved ends meet at the moved corner.
        const [ux, uy, vx, vy] = [q.x - a.x, q.y - a.y, c.x - q.x, c.y - q.y];
        const det = ux * vy - uy * vx;
        const mid = quad(a, q, c, 0.5), mid2 = out(mid, a, c);
        if (Math.abs(det) < 1e-12) return push(a2, c2);
        const k = ((c2.x - a2.x) * vy - (c2.y - a2.y) * vx) / det;
        const q2 = { x: a2.x + k * ux, y: a2.y + k * uy };
        const got = quad(a2, q2, c2, 0.5);
        if (depth < 4 && Math.hypot(got.x - mid2.x, got.y - mid2.y) > QUAD_SPLIT) {
            curve(a, { x: (a.x + q.x) / 2, y: (a.y + q.y) / 2 }, mid, depth + 1);
            curve(mid, { x: (q.x + c.x) / 2, y: (q.y + c.y) / 2 }, c, depth + 1);
            return;
        }
        let last = a2;
        for (let i = 1; i <= 24; i++) {
            const p = quad(a2, q2, c2, i / 24);
            push(last, p);
            last = p;
        }
    };
    for (const s of segs) {
        if (s.q) curve(s.a, s.q, s.b, 0);
        else if (s.c) {
            // An arc, as the short straight pieces it is drawn with.
            let last = s.a;
            for (const p of sample([s])) {
                push(out(last, last, p), out(p, last, p));
                last = p;
            }
        } else push(out(s.a, s.a, s.b), out(s.b, s.a, s.b));
    }
    /** A line when the run has moved out by `at` only: every line moves along its own normal. */
    const moved = (l: Line, at: number): Line => {
        const k = b - at;
        return { ...l, a: { x: l.a.x - l.d.y * k, y: l.a.y + l.d.x * k }, b: { x: l.b.x - l.d.y * k, y: l.b.y + l.d.x * k } };
    };
    const cross = (p: Line, q: Line): Pt | null => {
        const c = p.d.x * q.d.y - p.d.y * q.d.x;
        if (Math.abs(c) < 1e-9) return null;
        const u = ((q.a.x - p.a.x) * q.d.y - (q.a.y - p.a.y) * q.d.x) / c;
        return { x: p.a.x + u * p.d.x, y: p.a.y + u * p.d.y };
    };
    /** How far apart two lines that run opposite ways are, measured out from the first; no limit for any other two. */
    const gap = (p: Line, q: Line) => (Math.abs(p.d.x * q.d.y - p.d.y * q.d.x) < 1e-9 && p.d.x * q.d.x + p.d.y * q.d.y < 0
        ? (q.a.x - p.a.x) * p.d.y - (q.a.y - p.a.y) * p.d.x : Infinity);
    /** What is left of line `i` between its two neighbours, moved out by `at` (below zero: no room for it). */
    const room = (i: number, at: number) => {
        const n = lines.length;
        const [prev, cur, next] = [lines[(i + n - 1) % n], lines[i], lines[(i + 1) % n]].map(l => moved(l, at));
        // Two lines that face each other across a slot have no crossing: once they have passed each other both are gone.
        const passed = Math.min(gap(prev, cur), gap(cur, next));
        if (passed < 0) return passed;
        const from = cross(prev, cur) ?? cur.a, to = cross(cur, next) ?? cur.b;
        return (to.x - from.x) * cur.d.x + (to.y - from.y) * cur.d.y;
    };
    // A line is gone once its neighbours, moving out, have met across it; the one that goes first is taken out
    // first, and its neighbours then meet each other. What is left at the full bleed is the print edge.
    while (lines.length > 3) {
        let first = -1, when = Infinity;
        for (let i = 0; i < lines.length; i++) {
            const end = room(i, b);
            if (end >= -1e-9) continue;
            const start = room(i, 0);
            const gone = start <= 0 ? 0 : b * start / (start - end);
            if (gone < when) [first, when] = [i, gone];
        }
        if (first < 0) break;
        lines.splice(first, 1);
    }
    const edge: Pt[] = [];
    lines.forEach((l, i) => {
        const next = lines[(i + 1) % lines.length];
        const meet = cross(l, next);
        if (meet) edge.push(meet);
        else edge.push(l.b, next.a);
    });
    return edge;
}

export type HangingFlipTopWindowDrawing = {
    width: number;
    height: number;
    bleedMm: number;
    rules: HangingFlipTopWindowRules;
    /** Closed cuts: the outline, the hang tab's slit, the window, the hang hole, the thumb cut. */
    cut: Pt[][];
    /** Open cuts: the tongue's two nicks, the lock slot, the tuck slot's two halves, the lock tab. */
    openCut: Pt[][];
    /** Every round corner of the cuts: where it starts, its corner point and where it ends (Pacdora's quadratic curves). */
    rounds: [Pt, Pt, Pt][];
    /** Crease lines [x1, y1, x2, y2], named. */
    scores: Record<string, [number, number, number, number]>;
    /** One closed polygon per piece of board between creases. */
    faces: Record<string, Pt[]>;
    /** The print edge at `bleedMm`, and at any other bleed. */
    bleed: Pt[];
    printEdge: (bleed: number) => Pt[];
    /** The wall creases, left to right: front, side, back, side, cover, lining, sheet edge. */
    x: [number, number, number, number, number, number, number];
    /** Levels, top to bottom. */
    y: { top: number; flapTop: number; hangCrease: number; frontTop: number; wallTop: number; lock: number; bottomCrease: number };
};

export function hangingFlipTopWindowDrawing(
    L: number, W: number, H: number, board: HangingFlipTopWindowBoard, rules = hangingFlipTopWindowRules(L, W, H, board),
): HangingFlipTopWindowDrawing {
    const { t, shoulder, neck } = board;
    const { r: rr, h: rh } = board.relief;
    // The relief is a circle centred below the crease: `drop` below it, cutting it `chord` either side.
    const drop = rr - rh, chord = Math.sqrt(rr * rr - drop * drop), chordDeg = Math.asin(drop / rr) / DEG;
    const { glue: g, tongue, tongueR, tongueBase, tongueEnd, thumb: thumbCut, shoulderR, hangW, hangH, hangR, holeSpan, holeEnd, holeBulge, dustLength, windowW, windowH, windowR, dustInset: p, dustTaper, dustRelief: rd, notch, notchR, slitR, lockTab, lockTabR, lockLength, lockNeck, lockEnd, bottom, bottomSide, bottomR, bottomEar, bottomSlant } = rules;
    const K = HANGING_FLIP_TOP;

    // Left to right: glue flap, front, side, back, side (two boards wider: the cover goes round the front), cover, lining.
    const xF = g, xFR = xF + L, xH = xFR + W, xHR = xH + L, xR3 = xHR + W + 2 * t, xR1 = xR3 + L - t, xEnd = xR1 + L - 2 * t;
    // Top to bottom. The walls' top crease is as far down as the taller of the tongue and the hang tab needs.
    const yT = Math.max(tongue + W, W / 2 + hangH);
    const yFlap = yT - W, yDust = yT - dustLength, yFront = yT - t, yHang = yT - W / 2, yB = yT + H - t, yLock = yT + (H - t) / 2;
    const yRelief = yB + drop, extra = rr - K.earTrim;
    // The board's part of a side flap's depth is inside its room from the middle too (E flute at 106 × 60 and 200 × 160).
    const yMain = yB + bottom, ySide = yB + Math.min(bottomSide + extra, L / 2 - BOTTOM_SIDE_ROOM), yMid = yB + W / 2, ySlant = yB + bottomSlant + extra;
    const cF = xF + L / 2, cH = xH + L / 2;

    /* The front's top flap with its tongue, from the glue crease to the first side's crease. */
    const top = (trace: Trace) => {
        const s = { base: tongueBase, shoulder: tongueBase + K.tongue.shoulder, end: tongueEnd, shoulderR }, yS = yFlap - 2 * t, yE = yFlap - tongue;
        return trace.to(xF, yFlap).to(cF - s.base / 2, yFlap)
            .round(cF - s.shoulder / 2, yS, s.shoulderR, cF - s.end / 2, yE).round(cF - s.end / 2, yE, tongueR, cF + s.end / 2, yE)
            .round(cF + s.end / 2, yE, tongueR, cF + s.shoulder / 2, yS).round(cF + s.shoulder / 2, yS, s.shoulderR, cF + s.base / 2, yFlap)
            .to(cF + s.base / 2, yFlap).to(xFR, yFlap).to(xFR, yT);
    };

    /*
     * A dust flap between the wall creases `x0` and `x1` (its far side `far` past x1 on the wider side wall): a round
     * relief below the top crease at its foot, a side from the relief's tangent up to the inset corner, leaning in to its end.
     */
    const reliefEnd = (() => {
        // The side runs from P (the inset corner) and touches the relief circle about C.
        const dx = p - rd, dy = -p, far = Math.hypot(dx, dy);
        return Math.atan2(dy, dx) / DEG + Math.acos(Math.min(1, rd / far)) / DEG;
    })();
    const touch = at({ x: rd, y: 0 }, rd, reliefEnd);
    // Where that side crosses the top crease: the dust flap's crease ends there.
    const foot = touch.x + (p - touch.x) * (0 - touch.y) / (-p - touch.y || 1);
    const dust = (trace: Trace, x0: number, x1: number, far: number, print: boolean) => {
        const mid = (x0 + x1) / 2;
        if (print) trace.to(x0 + touch.x, yT + touch.y);
        else trace.arc(x0 + rd, yT, rd, 180, reliefEnd);
        trace.to(x0 + p, yT - p).to(x0 + p + dustTaper, yDust);
        if (notch) trace.to(mid - notchR, yDust).to(mid - notchR, yDust + notch - notchR).arc(mid, yDust + notch - notchR, notchR, 180, 0).to(mid + notchR, yDust);
        trace.to(x1 - p - dustTaper, yDust).to(x1 - p, yT - p);
        if (far > x1) return trace.to(far, yT);
        trace.to(x1 - touch.x, yT + touch.y);
        return print ? trace.to(x1, yT) : trace.arc(x1 - rd, yT, rd, 180 - reliefEnd, 0);
    };

    /* The back's top flap, half the width deep, with the hang tab on it. */
    const hang = (trace: Trace) => {
        const l = cH - hangW / 2, r = cH + hangW / 2, yE = yHang - hangH;
        return trace.to(xH, yHang).to(l, yHang).round(l, yE, hangR, r, yE).round(r, yE, hangR, r, yHang).to(r, yHang).to(xHR, yHang).to(xHR, yT);
    };

    /* The cover and its lining, a board lower at each end. */
    const cover = (trace: Trace) => trace.to(xR1, yT).to(xR1, yT + t).to(xEnd, yT + t).to(xEnd, yB - t).to(xR1, yB - t).to(xR1, yB).to(xR3, yB);

    /* The four bottom flaps, right to left. Each ends level with the relief circles' centres. */
    const hookRight = () => new Trace({ x: xR3, y: yB }).to(xHR + W / 2, ySlant)
        .round(xHR + W / 2, ySide, bottomR, xHR + rr, ySide).to(xHR + rr, ySide).to(xHR + rr, yRelief).segs;
    const backFlap = () => {
        const l = xH + bottomEar + shoulder, r = xHR - bottomEar - shoulder;
        return new Trace({ x: xHR - chord, y: yB }).to(r, yMid).round(r, yMain, bottomR, l, yMain).round(l, yMain, bottomR, l, yMid).to(l, yMid).to(xH + chord, yB).segs;
    };
    const hookLeft = () => new Trace({ x: xH - rr, y: yRelief }).to(xH - rr, ySide)
        .round(xFR + W / 2, ySide, bottomR, xFR + W / 2, ySlant).to(xFR + W / 2, ySlant).to(xFR + chord, yB).segs;
    const ear = bottomEar - K.earTrim;
    const frontFlap = () => {
        const l = xF + rr + ear, r = xFR - rr - ear;
        return new Trace({ x: xFR - rr, y: yRelief }).to(xFR - rr, yMain).round(r, yMain, bottomR, r, yMid).to(r, yMid)
            .to(l, yMid).round(l, yMain, bottomR, xF + rr, yMain).to(xF + rr, yMain).to(xF + rr, yRelief).segs;
    };

    /* The glue flap, 15° at both ends, from the relief's top to the top crease. */
    const glueFlap = () => new Trace({ x: xF, y: yB - rh }).to(0, yB - rh - g * TAN15).to(0, yT + g * TAN15).to(xF, yT).segs;

    const upper = (print: boolean) => {
        const trace = top(new Trace({ x: xF, y: yT }));
        dust(trace, xFR, xH, xH, print);
        hang(trace);
        dust(trace, xHR, xHR + W, xR3, print);
        return cover(trace);
    };
    const outline = upper(false).add(hookRight()).arc(xHR, yRelief, rr, 0, chordDeg - 180)
        .add(backFlap()).arc(xH, yRelief, rr, -chordDeg, -180)
        .add(hookLeft()).arc(xFR, yRelief, rr, -chordDeg, -180)
        .add(frontFlap()).arc(xF, yRelief, rr, 0, -90).add(glueFlap());

    // The print: the same run without the glue flap and without the reliefs. Each flap follows the last without the
    // relief between them: their print edges meet where they cross.
    const print = upper(true);
    for (const flap of [hookRight(), backFlap(), hookLeft(), frontFlap()]) {
        print.cur = flap[0].a;
        print.add(flap);
    }
    print.to(xF + rr, yB - rh).to(xF, yB - rh).to(xF, yT);

    /* Cuts inside the sheet. */
    const slit = new Trace({ x: cF - hangW / 2, y: yHang - t / 2 + slitR }).arc(cF - hangW / 2, yHang - t / 2, slitR, 90, 270)
        .to(cF + hangW / 2, yHang - t / 2 - slitR).arc(cF + hangW / 2, yHang - t / 2, slitR, -90, 90).to(cF - hangW / 2, yHang - t / 2 + slitR).segs;
    const yWin = (yFront + yB) / 2 - windowH / 2;
    const [wl, wr, wt, wb] = [cF - windowW / 2, cF + windowW / 2, yWin, yWin + windowH];
    const win = new Trace({ x: wl, y: (wt + wb) / 2 }).round(wl, wt, windowR, wr, wt).round(wr, wt, windowR, wr, wb)
        .round(wr, wb, windowR, wl, wb).round(wl, wb, windowR, wl, wt).to(wl, (wt + wb) / 2).segs;
    const yHole = yHang - hangH / 2;
    const bulge = Math.acos(holeEnd / holeBulge) / DEG;
    const hole = new Trace({ x: cH - holeSpan / 2, y: yHole + holeEnd }).arc(cH - holeSpan / 2, yHole, holeEnd, 90, 270)
        .to(cH - holeBulge * Math.sin(bulge * DEG), yHole - holeEnd).arc(cH, yHole, holeBulge, -90 - bulge, -90 + bulge)
        .to(cH + holeSpan / 2, yHole - holeEnd).arc(cH + holeSpan / 2, yHole, holeEnd, -90, 90).to(cH - holeSpan / 2, yHole + holeEnd).segs;
    // The tuck slot: a board off the back's top crease, its ends over the crease; the thumb cut hangs from its middle.
    const half = tongueBase / 2;
    // A tongue too narrow for the thumb cut has a plain slot: its two halves meet in the middle.
    const thumbR = thumbCut ? K.thumb : 0;
    const thumb = new Trace({ x: cH + thumbR, y: yFront }).arc(cH, yFront, thumbR, 0, 180).to(cH + thumbR, yFront).segs;
    const slotLeft = new Trace({ x: cH - half - t, y: yT + t }).to(cH - half + t, yFront).to(cH - thumbR, yFront).segs;
    const slotRight = new Trace({ x: cH + thumbR, y: yFront }).to(cH + half - t, yFront).to(cH + half + t, yT + t).segs;
    const nick = (x: number) => new Trace({ x, y: yFlap }).to(x, yFlap + t).segs;
    // The lock slot: a board inside the front, its ends over the crease to the side.
    const lk = { neck: lockNeck, end: lockEnd }, hl = lockLength / 2;
    const lockSlot = new Trace({ x: xFR + t, y: yLock + hl + t }).to(xFR - t, yLock + hl - t).to(xFR - t, yLock - hl + t).to(xFR + t, yLock - hl - t).segs;
    const tab = new Trace({ x: xR1 - t, y: yLock - hl }).to(xR1, yLock - hl).to(xR1 + neck, yLock - lk.neck / 2)
        .round(xR1 + lockTab, yLock - lk.end / 2, lockTabR, xR1 + lockTab, yLock + lk.end / 2)
        .round(xR1 + lockTab, yLock + lk.end / 2, lockTabR, xR1 + neck, yLock + lk.neck / 2)
        .to(xR1 + neck, yLock + lk.neck / 2).to(xR1, yLock + hl).to(xR1 - t, yLock + hl).segs;

    const closed = (segs: Seg[]) => sample(segs);
    const open = (segs: Seg[]) => [segs[0].a, ...sample(segs)];
    const poly = (...points: [number, number][]): Pt[] => points.map(([x, y]) => ({ x, y }));
    const score = (xa: number, ya: number, xb: number, yb: number): [number, number, number, number] => [xa, ya, xb, yb];

    const scores = {
        tongue: score(cF - half, yFlap, cF + half, yFlap),
        'hang-tab': score(cH - hangW / 2, yHang, cH + hangW / 2, yHang),
        top: score(xF, yFront, xFR, yFront),
        'bottom-front': score(xF + chord, yB, xFR - chord, yB),
        glue: score(xF, yT, xF, yB - rh),
        'dust-1': score(xFR + foot, yT, xH - foot, yT),
        'side-1': score(xFR, yLock + hl, xFR, yB - rh),
        'side-1-upper': score(xFR, yT, xFR, yLock - hl),
        'bottom-side-1': score(xFR + chord, yB, xH - chord, yB),
        back: score(xH, yT, xH, yB - rh),
        'hang-left': score(xH, yT, cH - half, yT),
        'hang-right': score(cH + half, yT, xHR, yT),
        'bottom-back': score(xH + chord, yB, xHR - chord, yB),
        'side-2': score(xHR, yT, xHR, yB - rh),
        'dust-2': score(xHR + foot, yT, xR3, yT),
        'bottom-side-2': score(xHR + chord, yB, xR3, yB),
        cover: score(xR3, yT, xR3, yB),
        'lining-upper': score(xR1, yT + t, xR1, yLock - hl),
        'lock-tab': score(xR1, yLock - hl, xR1, yLock + hl),
        'lining-lower': score(xR1, yLock + hl, xR1, yB - t),
    };

    const tabOutline = open(tab).slice(1, -1);
    const faces = {
        // The lock slot is a board inside the front: the strip between it and the crease stays on the side wall.
        front: poly([xF, yFront], [xFR, yFront], [xFR, yLock - hl], [xFR - t, yLock - hl + t], [xFR - t, yLock + hl - t], [xFR, yLock + hl], [xFR, yB], [xF, yB]),
        top: poly([xF, yFlap], [xFR, yFlap], [xFR, yFront], [xF, yFront]),
        tongue: open(top(new Trace({ x: xF, y: yFlap })).segs.slice(1, -2)),
        glue: open(glueFlap()),
        'bottom-front': [...poly([xFR - rr, yB]), ...closed(frontFlap().slice(0, -1)), ...poly([xF + rr, yB])],
        'side-1': poly([xFR, yT], [xH, yT], [xH, yB], [xFR, yB], [xFR, yLock + hl], [xFR - t, yLock + hl - t], [xFR - t, yLock - hl + t], [xFR, yLock - hl]),
        'dust-1': [...poly([xFR + foot, yT], [xFR + p, yT - p]), ...closed(dust(new Trace({ x: xFR, y: yT }), xFR, xH, xH, true).segs.slice(2, -2)), ...poly([xH - foot, yT])],
        'bottom-side-1': [...poly([xH - rr, yB]), ...closed(hookLeft())],
        // The tuck slot is a board above the back's top crease: the strip below it stays on the back, less the thumb cut.
        back: [...poly([xH, yT], [cH - half, yT], [cH - half + t, yFront], [cH - thumbR, yFront]),
            ...(thumbCut ? closed(new Trace({ x: cH - thumbR, y: yFront }).arc(cH, yFront, thumbR, 180, 0).segs) : []),
            ...poly([cH + half - t, yFront], [cH + half, yT], [xHR, yT], [xHR, yB], [xH, yB])],
        'hang-flap': poly([xH, yHang], [xHR, yHang], [xHR, yT], [cH + half, yT], [cH + half - t, yFront], [cH - half + t, yFront], [cH - half, yT], [xH, yT]),
        'hang-tab': open(hang(new Trace({ x: xH, y: yHang })).segs.slice(1, -2)),
        'bottom-back': open(backFlap()),
        'side-2': poly([xHR, yT], [xR3, yT], [xR3, yB], [xHR, yB]),
        'dust-2': [...poly([xHR + foot, yT], [xHR + p, yT - p]), ...closed(dust(new Trace({ x: xHR, y: yT }), xHR, xHR + W, xR3, true).segs.slice(2))],
        'bottom-side-2': [...open(hookRight().slice(0, -1)), ...poly([xHR + rr, yB])],
        cover: poly([xR3, yT], [xR1, yT], [xR1, yB], [xR3, yB]),
        // The lining, less the lock tab cut out of it.
        lining: [...poly([xR1, yT + t], [xEnd, yT + t], [xEnd, yB - t], [xR1, yB - t]), ...[...tabOutline].reverse()],
        'lock-tab': tabOutline,
    };

    const height = Math.max(ySide, yMain), width = xEnd;
    const printEdge = (b: number) => grow(print.segs, b);
    return {
        width, height, bleedMm: board.bleedMm, rules,
        cut: [closed(outline.segs), closed(slit), closed(win), closed(hole), ...(thumbCut ? [closed(thumb)] : [])],
        openCut: [open(nick(cF - half)), open(nick(cF + half)), open(lockSlot), open(slotLeft), open(slotRight), open(tab)],
        rounds: [...outline.segs, ...win, ...tab].filter((seg) => seg.q).map((seg): [Pt, Pt, Pt] => [seg.a, seg.q!, seg.b]),
        scores, faces,
        bleed: printEdge(board.bleedMm), printEdge,
        x: [xF, xFR, xH, xHR, xR3, xR1, xEnd],
        y: { top: 0, flapTop: yFlap, hangCrease: yHang, frontTop: yFront, wallTop: yT, lock: yLock, bottomCrease: yB },
    };
}
