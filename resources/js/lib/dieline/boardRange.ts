import type { BoxParams } from '@/types/design';
import { boardThickness, withBoard } from './boxKind';
import { fromMm, roundThickness, sizeToMm } from './geometry';
import { thicknessOnly } from './rigidFields';
import { rigidTemplateId } from './rigidOuter';
import { bookHandle361030Info } from './styles/rigidBookHandle361030Info';
import { lotionFlipTop36101108Info } from './styles/rigidLotionFlipTop36101108Info';
import { boxWithLid366012Modes, flipTop360130Info, luxury360090Info, luxury360151Info, type RigidInfo } from './styles/rigidLuxuryInfo';

/** Pacdora's thinnest board for a rigid box, mm. */
export const RIGID_BOARD_MIN = 0.5;

/** The tops Pacdora's "Custom thickness" range steps through, mm. */
const TOPS = [0.5, 1, 2, 3, 4, 5];

const near = 1e-6;
/** The top a side allows: 0.5, and from above each size (mm) the next one. */
const topOver = (mm: number, steps: [over: number, top: number][]) =>
    steps.reduce((top, [over, next]) => (mm > over + near ? next : top), RIGID_BOARD_MIN);

/** What the length allows: the same on every box whose sizes were read (366012, 360090, 102051, 156000, and 156260 on its longer side). */
const lengthTop = (L: number) => topOver(L, [[40, 1], [60, 3], [160, 4], [210, 5]]);
/** What a rigid box's width allows by itself. */
const widthTop = (W: number) => topOver(W, [[30, 3], [80, 5]]);
const stepDown = (top: number) => TOPS.filter((t) => t < top).pop() ?? TOPS[0];

/**
 * The thickest board Pacdora takes on 366012 (`rigid-box-with-lid`), read off its "Custom thickness" range at 151 sizes
 * on 28 December 2026 (boardRangeTop in the box's fixture). The length and the width each allow a top and the lower one
 * holds; 5 mm needs a width of two fifths of the length (119 against 120 at L 300, 790 and 800 at 2000). A box lower
 * than a third of its width loses one step, unless its length allows 5 mm.
 */
export function boxWithLidBoardTop(L: number, W: number, H: number): number {
    const top = Math.min(lengthTop(L), widthTop(W), W >= 0.4 * L - near ? 5 : 4);
    return lengthTop(L) === 5 || H >= W / 3 - near ? top : stepDown(top);
}

/**
 * The same on 360090 (`rigid-luxury-360090`), 51 sizes on the same day and both sides of the steps to a tenth on 31 December
 * 2026: the steps of 366012 on a length and a width 0.6 mm smaller (160.6 long 3 mm, 160.7 long 4; 210.6 and 210.7; 80.6 and
 * 80.7 wide; 120.3 and 120.4 wide at L 300), and on twice the height, to which its two trays shut (49.8 and 49.9 at W 300).
 */
export const luxury360090BoardTop = (L: number, W: number, H: number) => boxWithLidBoardTop(L - 0.6, W - 0.6, 2 * H);

/**
 * The same on 360130 (`rigid-flip-top-luxury`), 54 sizes on the same day (flip-top-luxury-rigid-box-360130-board-range.json),
 * seven of them again from 5 mm board, and both sides of the steps to a tenth on 31 December 2026: the steps of 366012 on a
 * length a millimetre more (159 long 3 mm, 159.1 long 4; 209 and 209.1; 120.1 and 120.5 wide at L 300), on its width (80 and
 * 80.1) and its height (99.9 and 100 at W 300).
 */
export const flipTop360130BoardTop = (L: number, W: number, H: number) => boxWithLidBoardTop(L + 1, W, H);

/**
 * The same on 36101108 (`rigid-lotion-flip-top`), 106 sizes on 31 December 2026 (flip-top-body-lotion-box-36101108-board-range.json).
 * As on 366012, but its steps start at the sizes themselves: 60, 160 and 210 long and 80 wide.
 */
export const lotionFlipTop36101108BoardTop = (L: number, W: number, H: number) => boxWithLidBoardTop(L + 0.01, W + 0.01, H + 0.01);

/**
 * The same on 360151 (`rigid-luxury-360151`), 72 sizes on the same day (luxury-rigid-box-360151-board-range.json). Its
 * steps lie 5 mm later on the length (65 and 66, 165 and 166, 215 and 216 were read on both sides) and 1.5 mm earlier on
 * the width (78 and 79; 396 and 397 at L 1000) and the height (98 and 99 at W 300): the interior box's own size, which
 * does not change with the board.
 */
export function luxury360151BoardTop(L: number, W: number, H: number): number {
    const length = lengthTop(L - 5), width = W + 1.5;
    const top = Math.min(length, widthTop(width), width >= 0.4 * (L - 5) - near ? 5 : 4);
    return length === 5 || H + 1.5 >= width / 3 - near ? top : stepDown(top);
}

/**
 * 360110 and 360011, whose cover is larger than the size typed: their length steps start at 160 and 210 themselves (159
 * and 209 were read below them, 31 December 2026), where 361010 and 362010 still stop at 3 and 4. 60 as well on 360110.
 */
function largeCoverBoardTop(L: number, W: number, H: number): number {
    return boxWithLidBoardTop(L + 0.01, W + 0.01, H);
}

/** What the length allows on a folding box: [over this many mm, the thickest board]. */
type Ladder = [over: number, top: number][];
type FluteRule = {
    ladder: Ladder;
    /** The steps start at their own size (60 mm is already B), not just past it. */
    from?: boolean;
    /** B-flute at most up to this width, mm. Null where the box has no width of its own (a polygon). */
    narrow?: number | null;
    /** A box lower than this share of its width loses one step, unless its length is past the last one. */
    low?: number;
};

const COMMON: Ladder = [[40, 1], [60, 3], [160, 4], [210, 5]];
/** E-flute, to 1.5 mm, before B. The step at 161 was read on 10001001 (161 still B, 165 BE). */
const E_FIRST: Ladder = [[30, 1.5], [60, 3], [161, 4], [210, 5]];

/** Most boxes: their steps come just past 40, 60, 160 and 210 mm. */
const AFTER: FluteRule = { ladder: COMMON };
/** The same steps, at 40, 60, 160 and 210 mm themselves. */
const FROM: FluteRule = { ladder: COMMON, from: true };
const E_BEFORE_B: FluteRule = { ladder: E_FIRST };
/** The boxes of MENU_BY_SIZE. */
const NARROW_AT_30: FluteRule = { ladder: COMMON, narrow: 30 };

/** The common rule with the width's own cap taken off. */
const narrowTop = (L: number, W: number, H: number) => {
    const top = Math.min(lengthTop(L), W >= 0.4 * L - near ? 5 : 4);
    return lengthTop(L) === 5 || H >= W / 3 - near ? top : stepDown(top);
};
const commonTop = (L: number, W: number, H: number) => Math.min(narrowTop(L, W, H), W > 30 + near ? 5 : 3);
/**
 * 150120, 131 sizes read on 30 and 31 December 2026: a length under a third of the width costs a step as a low height does
 * (E at 61 x 200 x 70, BE again at 161 x 483 but B at 161 x 484), once for both, and under 30 mm of height E is the last.
 * The width of 30 mm counts past 210 mm of length only, as on 110080 (BE still at 161 x 20).
 */
const sleeveTop = (L: number, W: number, H: number) => Math.min((L > 210 + near ? commonTop : narrowTop)(L, W, Math.min(L, H)), H < 30 - near ? 1.5 : 5);
/** 106010 and 157080: narrower than two fifths of the length, the width decides: no flute to 30 mm, B to 80, BE above. */
const slimTop = (L: number, W: number, H: number) =>
    W >= 0.4 * L - near ? narrowTop(L, W, H) : Math.min(narrowTop(L, W, H), topOver(W, [[30, 3], [80, 4]]));

/**
 * The thickest board Pacdora draws this box in (96 sizes read on 30 and 31 December 2026): 0.5 mm to 40 mm of length,
 * 1.5 over 60 to 160 mm of length on a box lower than a third of its width (120 x 120 x 35, not 40), 1 on any other.
 */
export const squareLidTop = (L: number, W: number, D: number) => (L <= 40 + 1e-6 ? 0.5 : L > 60 + 1e-6 && L <= 160 + 1e-6 && D < W / 3 - 1e-6 ? 1.5 : 1);

/**
 * Boxes whose largest board (`ccalMap.traditional`) was read on 30 December 2026 with their drawings
 * (scripts/pacdora-extract/knife-check). Sizes fitted: 150120 all 82, 156410 all 74, 112060 all 81, 110080 all 65,
 * 106010 all 79, 157080 all 78, 110090 all 84.
 */
const MENU_RULES: Partial<Record<BoxParams['style'], (L: number, W: number, H: number) => number>> = {
    'sleeve-tuck-front': sleeveTop,
    'sleeve-mailer': sleeveTop,
    'buckle-lock-mailer': commonTop,
    // 156004: the width does not cost it its 5 mm over 210 mm of length, as all 75 sizes read say.
    'tuck-snap-lock': (L, W, H) => Math.min(W > 30 + near ? 5 : 3, lengthTop(L) === 5 || H >= W / 3 - near ? lengthTop(L) : stepDown(lengthTop(L))),
    'christmas-heart-112060': commonTop,
    'tuck-lid-110090': narrowTop,
    'tuck-round-lock': (L, W, H) => (L > 210 + near ? commonTop(L, W, H) : narrowTop(L, W, H)),
    'back-open-auto-lock': slimTop,
    'flip-top-renovate': slimTop,
    'square-lid-base': squareLidTop, // 188260
    'magnet-flip-top-151040': (L) => Math.min(2, lengthTop(L)), // all 69 sizes read
};

/** The folding boxes whose material menu was read at many sizes (fixtures/dielines/material-menu-by-size.json). */
const MENU_BY_SIZE: readonly BoxParams['style'][] = ['hanging-flip-top-window', 'fefco-0471', 'flip-top-handle'];

/**
 * More boxes whose material menu was read at several sizes (flutes-by-size.json, 31 December 2026), by style. A box that
 * shares its style with others is in `sharedRule`.
 */
const RULES: Partial<Record<BoxParams['style'], FluteRule>> = {
    'flip-top-easy': AFTER, // 152210
    'cord-gable': AFTER, // 112047
    'barbie-gift': AFTER, // 102630
    'finger-lid-base': AFTER, // 160161
    'lock-lid-base': AFTER, // 160024
    'cake-gable': AFTER, // 11229001
    'gusset-auto-lock': AFTER, // 116730
    'tuck-back-open': AFTER, // 103090
    'snap-back-open': AFTER, // 103010
    'flip-cover-151070': FROM,
    'buttonhole-ampoule': FROM, // 10201104
    'one-piece-folder': FROM, // 151110
    popcorn: E_BEFORE_B, // 112910
};

/** 16001002: a low box takes one flute less, but from 201 mm long it is B whatever the height (0.75 of the width was low, 1.09 was not). */
const PERFUME: FluteRule = { ladder: [[40, 1], [60, 2], [120, 3]], low: 1 };

/** 100025: F, E, B, BE and A-flute each have a step of their own. */
const HANGING: FluteRule = { ladder: [[40, 1], [60, 2], [120, 3], [160, 4], [210, 5]], narrow: 30 };

type RuleParams = Partial<Pick<BoxParams, 'style' | 'options' | 'measuredPaperPreset' | 'giftTrayDrawer128091' | 'unit' | 'length' | 'width' | 'depth'>>;

/** Folding styles several boxes share: only the box that was read follows its size. */
function sharedRule({ style, options, measuredPaperPreset, giftTrayDrawer128091, unit, length, width, depth }: RuleParams): FluteRule | null {
    // 161012 is drawn in the style of 160160 and carries no mark; 160160 opens with its preset.
    if (style === 'roll-lid-base') return measuredPaperPreset ? AFTER : null;
    if (style === 'gift-drawer-insert') {
        // 128150, not 128091: that one carries a mark, or its catalogue size where it was saved without.
        return giftTrayDrawer128091 || (unit === 'mm' && length === 120 && width === 60 && depth === 160) ? null : AFTER;
    }
    if (style === 'reverse-tuck') {
        if (options?.arcOverlap) return FROM; // 109020
        // Any other mark than what the customer can switch makes it a box of its own, not read here (party favor, face cream).
        if (Object.entries(options ?? {}).some(([key, value]) => value && !['bottom', 'window', 'hangTab', 'doubleTray'].includes(key))) return null;
        if (options?.hangTab) return HANGING; // 100025
        if (options?.bottom === 'auto-lock') return FROM; // 105014
        if (options?.bottom === 'snap-lock') return E_BEFORE_B; // 102010
        if (options?.window) return E_BEFORE_B; // 100242
        return null; // 100010 was not read
    }
    if (style === 'polygon' && options?.sides === 8) return { ladder: COMMON, narrow: null }; // 113010
    if (style === 'flip-top' && options?.lockFlipTop) return FROM; // 152020
    if (style === 'hinged-lid-tray' && options?.window) return AFTER; // 156221
    if (style === 'lid-base' && options?.perfumeLid) return PERFUME; // 16001002
    return null;
}

const ruleOf = (params: RuleParams): FluteRule | null => (params.style && RULES[params.style]) || sharedRule(params);
/** Whether this box is one of `RULES` or `sharedRule`. */
export const hasFluteRule = (params: RuleParams): boolean => ruleOf(params) !== null || (!!params.style && Object.hasOwn(MENU_RULES, params.style));

/**
 * The thickest board Pacdora offers 184130 (`rotating-gift`) and keeps when a size is edited, read at some 90 sizes on 30 and 31
 * December 2026 (material-menu-by-size.json, stock-after-resize.json). It goes by the numbers in the size fields, whatever the size
 * mode and the stock, with 0.6 mm added to the length and width and 1.1 to the height, the room of 0.5 mm paper. Then the steps are
 * those of the other boxes: the length's; 3 mm at most up to 80 of width (79.4 and 79.45 typed at L 160); 5 mm from two fifths of the
 * length (119.6 and 119.7 at 300); one step less where the height is under a third of the width (32.4 and 32.45 at 100), unless the
 * length allows 5 mm.
 */
export function rotatingGift184130BoardTop(L: number, W: number, H: number): number {
    const l = L + 0.6, w = W + 0.6, length = lengthTop(l);
    const top = Math.min(length, w > 80 + near ? 5 : 3, w >= 0.4 * l - near ? 5 : 4);
    return length === 5 || H + 1.1 >= w / 3 - near ? top : stepDown(top);
}

/** What 10201801 allows at a length and width: every step starts just past its size, F and A need a width of two fifths of the length. */
const ampouleSideTop = (L: number, W: number) => {
    const length = lengthTop(L);
    if ((length === 5 || length === 1) && W >= 0.4 * L - near) return length;
    return length === 1 || W <= 30 + near ? RIGID_BOARD_MIN : Math.min(length, W > 80 + near ? 4 : 3);
};

/**
 * The thickest board 10201801 is cut at: the same steps by its own length, width and height. So where only the 0.6 mm
 * the menu adds open a flute, the box is drawn on the board of the step below. Read on 30 December 2026: B and E at 60 x 60 x 100 on 1 mm, N, F,
 * E, B and 400g white at 300 x 30 x 100 and B at 70 and 74 x 30 x 60 on 0.5, C and BE at 160 x 100 x 120 and C at 200 x 80 x 150 on
 * 3, A at 210 x 120 x 150 on 4, C at 180 x 150 x 49.2 on 3 and at 50 on 4, B at 100 x 90 x 29.5 on 2.
 */
export function ampoule10201801CutTop(L: number, W: number, H: number): number {
    const top = ampouleSideTop(L, W);
    return lengthTop(L) === 5 || H >= W / 3 - near ? top : stepDown(top);
}

/**
 * The thickest board Pacdora's menu offers 10201801 (`ampoule-lock-top`), and the one it keeps when a size is edited: what it cuts a box
 * at whose length and width are 0.6 mm and whose height 1.1 mm more, the room of 0.5 mm paper, as on 184130. It goes by the numbers in
 * the size fields, whatever the size mode and the stock. Read at some 90 sizes on 30 December 2026 (material-menu-by-size.json) and
 * beside the steps on 31 December: 59.4 long takes F, 59.45 B, in all three modes; 29.4 wide nothing, 29.45 B; C stays at 180 x 150 x
 * 49.1 and is B at 49.05, B stays at 100 x 90 x 29.1 and is E at 29.05.
 */
export function ampoule10201801BoardTop(L: number, W: number, H: number): number {
    return ampoule10201801CutTop(L + 0.6, W + 0.6, H + 1.1);
}

/**
 * The thickest board Pacdora's menu offers 150440 (`flip-top-fixed`), read at some 40 sizes on 30 December 2026: the
 * length's, width's and height's own steps, all counted on the length and width less 20 mm. C and BE at 180 long (B at
 * 179), A at 230 (C at 229), at 252 wide on 600 and 412 on 1000 (C at 251 and 411); no flute at 49 wide, B at 50 and 99,
 * C at 100. One step less where the height is under a third of the width less 20 mm (39 and 40 at 140 wide), unless the
 * length allows 5 mm: E at 100 x 99 x 25, A still at 600 x 599 x 25.
 */
export function flipTopFixed150440MenuTop(L: number, W: number, H: number): number {
    const l = L - 20, w = W - 20, length = lengthTop(l + 0.01);
    return Math.min(length === 5 || H >= w / 3 - near ? length : stepDown(length), w < 30 - near ? RIGID_BOARD_MIN : w < 80 - near ? 3 : w >= 0.4 * l - near ? 5 : 4);
}

/**
 * The thickest board 150440 is cut at. The same steps on the whole length and width: a box the menu still opens for C-flute
 * may be cut at 3 mm, with the room of its own 4 (46 and 47 high at 200 x 140, 210 and 211 long at 170 x 52), and one it opens
 * for B at 2 mm (160 and 161 long at 120 x 38).
 */
export function flipTopFixed150440CutTop(L: number, W: number, H: number): number {
    const length = lengthTop(L);
    return length === 5 || H >= W / 3 - near ? length : stepDown(length);
}

/**
 * The thickest board Pacdora offers a folding box at its size, mm, off its material menu (0.5: no flute at all); null
 * where only the default size was read (its list by template, STOCK in three/boxStock.ts, then holds at every size).
 *
 * One rule fits every reading of 28 to 31 December 2026. The length has its own top. Then 3 mm at most on a narrow box,
 * up to 80 mm of width (30 on three boxes), and 5 mm only from a width of two fifths of the length (110 against 120 at L
 * 300, 150 and 160 at 400, 395 and 400 at 1000). As on the rigid boxes, one lower than a third of its width loses one step
 * unless its length allows 5 mm: E at 100 x 100 x 30, B at 180 x 150 x 40, no flute at 60 x 90 x 29, A still at 300 x 300
 * x 30. Boxes differ in the steps of the length alone, and 16001002 in how low is low.
 */
export function foldingBoardTop(params: RuleParams): number | null {
    if (params.length === undefined || params.width === undefined || params.depth === undefined || !params.unit || !params.style) return null;
    // A size typed in inches comes back a hair off its whole mm.
    const [L, W, H] = [params.length, params.width, params.depth].map((v) => Math.round(sizeToMm(v, params) * 1000) / 1000);
    if (params.style === 'flip-top-folio') return folio156260BoardTop(L, W, H);
    if (params.style === 'ampoule-lock-top') return ampoule10201801BoardTop(L, W, H);
    // Its height never passes a quarter of its length (flipTopFixedHeight).
    if (params.style === 'flip-top-fixed') return flipTopFixed150440MenuTop(L, W, Math.min(H, L / 4));
    if (params.style === 'rotating-gift') return rotatingGift184130BoardTop(L, W, H); // `boardTopAsShown` gives it the numbers shown
    const own = MENU_RULES[params.style];
    if (own) return own(L, W, H);
    const rule = MENU_BY_SIZE.includes(params.style) ? NARROW_AT_30 : ruleOf(params);
    return rule ? topByRule(rule, L, W, H) : null;
}

/** The rule most boxes follow, for a folding box nobody has read yet: at least its flutes come and go with its size. */
export function commonBoardTop(params: Partial<Pick<BoxParams, 'length' | 'width' | 'depth' | 'unit'>>): number | null {
    if (params.length === undefined || params.width === undefined || params.depth === undefined || !params.unit) return null;
    const [L, W, H] = [params.length, params.width, params.depth].map((v) => Math.round(sizeToMm(v, params) * 1000) / 1000);
    return topByRule(AFTER, L, W, H);
}

function topByRule(rule: FluteRule, L: number, W: number, H: number): number {
    const { ladder, from, narrow = 80, low = 1 / 3 } = rule;
    const byLength = topOver(from ? L + 0.01 : L, ladder);
    if (narrow === null) return byLength;
    const top = Math.min(byLength, W > narrow + near ? 5 : 3, W >= 0.4 * L - near ? 5 : 4);
    if (rule === PERFUME) return L > 200 + near || H >= low * W - near ? top : stepDown(top);
    return byLength === 5 || H >= low * W - near ? top : stepDown(top);
}

/** 204030 and 203010: folding boxes whose menu opens every flute, up to AAA at 15 mm, step by step with their size. */
export const isSteppedCarton = (style: BoxParams['style'] | undefined) => style === 'six-grid' || style === 'lock-end';

/** The heaviest board each step of 204030 opens, thinnest step first: no flute, N and F, E, B, BCB (AA one step lower), and every triple wall. */
const SIX_GRID_STEPS = ['', 'f', 'e', 'b', 'bcb', 'aaa'] as const;

/**
 * The heaviest flute Pacdora offers 204030 (`six-grid`) at its size, off its material menu at 45 sizes on 30 December 2026
 * (folding-box-6-grid-204030-menu.json). Its length opens F to 60 mm, E to 120, B to 200, BCB to 600 and everything above.
 * Up to 600 long it loses one step, and only one, where its width is under half the length (99 and 100 at L 200, 151 and
 * 152 at 304) or its height under a third of the width (67 and 68 at W 204); the step under BCB is AA.
 * 203010 (`lock-end`) steps alike: read on both sides of 60 long, half and a third of the width, and at 120, 200, 322 and 601 long.
 * Both go by the numbers shown in the size mode (`sixGridTop`): as Inner 203010 was read on both sides of 120 and 200 long and of a third of
 * the width. At 40 long, which only Inner reaches, no flute is left, as on the other folding boxes (E-flute goes to 350 g white at 40 x 40 x 40; 31 December 2026).
 */
export function sixGrid204030Top(L: number, W: number, H: number): 'aa' | (typeof SIX_GRID_STEPS)[number] {
    if (L <= 40 + near) return '';
    const step = [60, 120, 200, 600].filter((over) => L > over + near).length + 1;
    if (step === 5 || (W >= L / 2 - near && H >= W / 3 - near)) return SIX_GRID_STEPS[step];
    return step === 4 ? 'aa' : SIX_GRID_STEPS[step - 1];
}

/** The thickest board of each step of 204030, mm: under BCB-flute's own 11 and AA's 10 where they are the last (read 30 December 2026). */
export const SIX_GRID_MOST: Record<ReturnType<typeof sixGrid204030Top>, number | null> = { '': null, f: 1, e: 2, b: 3, aa: 9, bcb: 10, aaa: 15 };

/** A narrow 156260's top by its shorter side: the last side (mm) each top still holds for, and AB-flute past 150. */
const folioShortTop = (short: number) => ([[30, 3], [80, 4], [120, 5], [150, 6]].find(([most]) => short <= most + near) ?? [0, 8])[1];

/**
 * The same on 156260 (`flip-top-folio`), whose own rule goes by its longer and shorter side, whichever is typed as the
 * length (some 120 sizes read, 28 December 2026):
 * - the longer side's top (no flute at 40 x 40 x 35); one step less at 161 to 210 mm on a box lower than a third of the shorter side;
 * - on a narrow box, its shorter side under two fifths of the longer one, no more than the shorter side's: B to 30 mm, BE
 *   to 80, A to 120, BB (6 mm) to 150, AB (8 mm) above, the double walls only where it is half as high as the shorter side;
 * - on any other, AB over 300 by 250 mm where it is two thirds as high as the shorter side;
 * - 1.5 mm at most under 30 mm of height (E-flute is on, 1.1 to 1.5 mm; read at 21, 25, 28 and 29).
 * Two thirds is 0.665 here: 266 at 400 mm was high enough, 200 at 302 was not.
 */
export function folio156260BoardTop(L: number, W: number, H: number): number {
    const long = Math.max(L, W), short = Math.min(L, W), high = H + near;
    const byLength = lengthTop(long);
    if (H < 30 - near) return Math.min(1.5, byLength);
    if (short < 0.4 * long - near) {
        const top = folioShortTop(short);
        return byLength === 5 ? (high >= short / 2 ? top : Math.min(5, top)) : Math.min(byLength, top);
    }
    if (byLength === 4 && high < short / 3) return 3;
    return long > 300 + near && short > 250 + near && high >= short * 0.665 ? 8 : byLength;
}

/**
 * The same on 36201102 (`rigid-square-drawer`), 215 sizes on 30 December 2026 (square-drawer-gift-box-36201102-board-range.json):
 * 1.5 mm at L 40 (5 already at 40.5); over 300 long 7, and 6 where the width is under two fifths of the length (159 and
 * 160 at 400, 399 and 400 at 1000), whatever the height; else 5, and 4 where the height is under a third of the width.
 */
export function squareDrawer36201102BoardTop(L: number, W: number, H: number): number {
    if (L <= 40 + near) return 1.5;
    if (L > 300 + near) return W >= 0.4 * L - near ? 7 : 6;
    return H >= W / 3 - near ? 5 : 4;
}

/**
 * The rigid boxes whose range goes by the numbers typed in every size mode (31 December 2026): 361030 is 160 long in 3 mm and 161 in 4
 * as Inner and as Outer, 360130 159 and 160, 366012 160 and 161 as Outer (its Inner is the Manufacture size), 360151 165 and 166,
 * 360090 160.5 and 160.7 as Outer, 36101108 159 and 160 in both, and 49 and 50 high at 200 x 150 as Outer. 361030 has the tops of 366012 (book-box-with-handle-361030-board-range.json).
 */
const TOP_AS_SHOWN: Partial<Record<BoxParams['style'], [info: (L: number, W: number, H: number, t: number) => Pick<RigidInfo, 'inner' | 'outer'>, top: typeof boxWithLidBoardTop]>> = {
    'rigid-box-with-lid': [boxWithLid366012Modes, boxWithLidBoardTop],
    'rigid-flip-top-luxury': [flipTop360130Info, flipTop360130BoardTop],
    'rigid-luxury-360090': [luxury360090Info, luxury360090BoardTop],
    'rigid-luxury-360151': [luxury360151Info, luxury360151BoardTop],
    'rigid-book-handle': [bookHandle361030Info, boxWithLidBoardTop],
    'rigid-lotion-flip-top': [lotionFlipTop36101108Info, lotionFlipTop36101108BoardTop],
};

/** The boards Pacdora takes for a rigid box at its size, where that was read; null for the others. */
export function rigidBoardRange(params: BoxParams): { min: number; max: number } | null {
    const [L, W, H] = [params.length, params.width, params.depth].map((v) => sizeToMm(v, params));
    const asShown = TOP_AS_SHOWN[params.style];
    if (asShown) {
        const [info, top] = asShown;
        if (params.sizeMode !== 'inner' && params.sizeMode !== 'outer') return { min: RIGID_BOARD_MIN, max: top(L, W, H) };
        const { length, width, depth } = info(L, W, H, sizeToMm(boardThickness(params as BoxParams), params))[params.sizeMode];
        return { min: RIGID_BOARD_MIN, max: top(length, width, depth) };
    }
    if (params.style === 'rigid-square-drawer') return { min: RIGID_BOARD_MIN, max: squareDrawer36201102BoardTop(L, W, H) };
    // The boxes of `rigidTemplateId`: the 366012 rule gives the range known at each one's own size (1 mm at 55 x 55 x 27,
    // 3 at 184 x 130 x 40, 5 at 304 x 204 x 102 …). It was not read on them at other sizes. 36201105 took 4 mm at
    // 170 x 130 x 35, so its low height costs it nothing. The V-slot frames shut two equal trays: twice the height counts,
    // as on 360090 (3 mm at 100 x 100 x 30). 36208001 was never read: 3 mm at its default is the rule's.
    const template = rigidTemplateId(params);
    if (template) {
        const top = boxWithLidBoardTop(L, W, template === 36201105 ? W : template === 36018003 || template === 36018006 ? 2 * H : H);
        // 36018006 opens at 1.5 mm on Pacdora, at a length the rule gives 1 mm: never under its own board.
        return { min: RIGID_BOARD_MIN, max: template === 36018006 ? Math.max(1.5, top) : top };
    }
    // 36018004 shuts one tray over the other, as 360090 does: 120 mm of width is not yet enough for 5 mm at L 300, and
    // 49 mm of height is enough at W 150.
    if (params.style === 'rigid-jewelry-gift') return { min: RIGID_BOARD_MIN, max: luxury360090BoardTop(L, W, H) };
    if (!thicknessOnly(params)) return null;
    if (params.style === 'rigid-flip-magnetic' || params.style === 'rigid-lined-lid') return { min: RIGID_BOARD_MIN, max: largeCoverBoardTop(L, W, H) };
    // Every other rigid box, a new one too: the rule 361010 and 362010 were read to follow.
    return { min: RIGID_BOARD_MIN, max: boxWithLidBoardTop(L, W, H) };
}

/**
 * What a size edit does to a board that is too thick for the new size: it comes down to the new top. Empty when it fits.
 * (Pacdora leaves the old number in its field and draws the box in 0.5 mm board: not copied, the field and the drawing
 * would disagree.)
 */
export function fitRigidBoard(params: BoxParams): Partial<BoxParams> {
    const range = rigidBoardRange(params);
    if (!range || sizeToMm(boardThickness(params), params) <= range.max + 0.002) return {};
    return withBoard(params, roundThickness(fromMm(range.max, params.unit), params.unit));
}
