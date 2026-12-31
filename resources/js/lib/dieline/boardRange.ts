import type { BoxParams } from '@/types/design';
import { boardThickness, withBoard } from './boxKind';
import { fromMm, roundThickness, sizeToMm } from './geometry';
import { thicknessOnly } from './rigidFields';
import { rigidTemplateId } from './rigidOuter';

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
 * The same on 360090 (`rigid-luxury-360090`), 51 sizes on the same day. Its two trays shut to twice the height: that is
 * what must reach a third of the width. Its 5 mm starts just over two fifths of the length (120 against 121 at L 300,
 * 400 and 401 at 1000).
 */
export function luxury360090BoardTop(L: number, W: number, H: number): number {
    const top = Math.min(lengthTop(L), widthTop(W), W > 0.4 * L + near ? 5 : 4);
    return lengthTop(L) === 5 || 2 * H >= W / 3 - near ? top : stepDown(top);
}

/**
 * The same on 360130 (`rigid-flip-top-luxury`), 54 sizes on the same day (flip-top-luxury-rigid-box-360130-board-range.json),
 * seven of them again from 5 mm board. Its length steps start at 60, 160 and 210 themselves (59, 159 and 209 were read below
 * them), its 5 mm just over two fifths of the length as on 360090, and its height must reach a third of the width.
 */
export function flipTop360130BoardTop(L: number, W: number, H: number): number {
    const length = lengthTop(L + 0.01);
    const top = Math.min(length, widthTop(W), W > 0.4 * L + near ? 5 : 4);
    return length === 5 || H >= W / 3 - near ? top : stepDown(top);
}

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

/** The boards Pacdora takes for a rigid box at its size, where that was read; null for the others. */
export function rigidBoardRange(params: BoxParams): { min: number; max: number } | null {
    const [L, W, H] = [params.length, params.width, params.depth].map((v) => sizeToMm(v, params));
    if (params.style === 'rigid-box-with-lid') return { min: RIGID_BOARD_MIN, max: boxWithLidBoardTop(L, W, H) };
    if (params.style === 'rigid-flip-top-luxury') return { min: RIGID_BOARD_MIN, max: flipTop360130BoardTop(L, W, H) };
    if (params.style === 'rigid-luxury-360090') return { min: RIGID_BOARD_MIN, max: luxury360090BoardTop(L, W, H) };
    if (params.style === 'rigid-luxury-360151') return { min: RIGID_BOARD_MIN, max: luxury360151BoardTop(L, W, H) };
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
