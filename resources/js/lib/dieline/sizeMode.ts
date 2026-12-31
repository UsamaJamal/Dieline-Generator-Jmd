import type { BoxParams, BoxStyle, DielineSizeSpec } from '../../types/design';
import { fitRigidBoard, foldingBoardTop, isSteppedCarton } from './boardRange';
import { boardThickness } from './boxKind';
import { resolveFlaps } from './flaps';
import { fromMm, round, roundsInches, sizeToMm, toMm } from './geometry';
import { pacdoraFormSize } from './size';
import { flipTopFixed150440Details, flipTopFixed150440Sizes, flipTopFixedSet } from './styles/flipTopFixed150440Profile';
import { ampouleLockTop10201801Details, ampouleLockTop10201801Sizes, ampouleLockTop10201801Typed } from './styles/ampouleLockTop10201801Profile';
import { GIFT_SLEEVE_128024_LEAST, giftSleeve128024Details, giftSleeve128024LeastOver, giftSleeve128024Sizes } from './styles/giftSleeve128024Profile';
import { lockEnd203010Details, lockEnd203010Sizes } from './styles/lockEnd203010Profile';
import { dims } from './styles/parts';
import { bookHandle361030Info } from './styles/rigidBookHandle361030Info';
import { lotionFlipTop36101108Info } from './styles/rigidLotionFlipTop36101108Info';
import { boxWithLid366012Modes, flipTop360130Info, luxury360090Info, luxury360151Info, type RigidInfo } from './styles/rigidLuxuryInfo';
import { rotatingGift184130Details, rotatingGift184130Sizes } from './styles/rotatingGift184130Profile';
import { sixGrid204030Details, sixGrid204030Sizes } from './styles/sixGrid204030Profile';

/**
 * Pacdora's "Size mode": the length, width and height typed are the Manufacture, the Inner or the Outer dimensions, those of
 * its Info panel. The box keeps its Manufacture size in `length`, `width` and `depth` in every mode, so its drawing, 3D and
 * exports never ask for the mode: only the fields and the numbers on the drawing go by it. As on Pacdora another mode or
 * another board leaves the numbers shown as they are, and the Manufacture size moves.
 */
export type SizeMode = NonNullable<BoxParams['sizeMode']>;
export type SizeKey = 'length' | 'width' | 'depth';
export type BoxSize = Pick<BoxParams, SizeKey>;

export const SIZE_KEYS: readonly SizeKey[] = ['length', 'width', 'depth'];

/** A rigid box's rule goes by its size and its own board. */
const rigid = (info: (L: number, W: number, H: number, t: number) => RigidInfo) => (p: BoxParams) => {
    const { L, W, D } = dims(p);
    return info(L, W, D, sizeToMm(boardThickness(p), p));
};

/**
 * The boxes with the mode and their Info rule: the inner and outer size of a box of this Manufacture size (mm). A box goes in
 * with its rule read; what was read of the mode itself is in its document and in sizeMode.test.ts.
 */
const INFO: Partial<Record<BoxStyle, (p: BoxParams) => Pick<DielineSizeSpec, 'inner' | 'knife' | 'outer'>>> = {
    'rigid-book-handle': (p) => {
        const { L, W, D } = dims(p);
        return bookHandle361030Info(L, W, D, sizeToMm(boardThickness(p), p));
    },
    'rigid-lotion-flip-top': (p) => {
        const { L, W, D } = dims(p);
        return lotionFlipTop36101108Info(L, W, D, sizeToMm(boardThickness(p), p));
    },
    // The height as stored: rounded to the hundredth, as a size in inches is for the drawing, it would come back twice as far off.
    'rigid-luxury-360090': (p) => luxury360090Info(dims(p).L, dims(p).W, toMm(p.depth, p.unit), sizeToMm(boardThickness(p), p)),
    'rigid-flip-top-luxury': rigid(flipTop360130Info),
    'rigid-box-with-lid': rigid(boxWithLid366012Modes),
    'rigid-luxury-360151': rigid(luxury360151Info),
    'six-grid': (p) => {
        const { L, W, H, own, board } = sixGrid204030Details(p);
        return sixGrid204030Sizes(L, W, H, board.t, own);
    },
    'gift-sleeve-128024': (p) => giftSleeve128024Sizes(p, p.flapSizes ? resolveFlaps(p) : undefined),
    'ampoule-lock-top': (p) => {
        const { L, W, H, own, board } = ampouleLockTop10201801Details(p);
        return ampouleLockTop10201801Sizes(L, W, H, board, own, p.measuredEditorStock, p.typedThickness);
    },
    'rotating-gift': (p) => {
        const { L, W, H, board } = rotatingGift184130Details(p);
        return rotatingGift184130Sizes(L, W, H, board.t);
    },
    'flip-top-fixed': (p) => {
        const { L, W, H, own, board, rules } = flipTopFixed150440Details(p);
        return flipTopFixed150440Sizes(L, W, H, own, flipTopFixedSet(rules, resolveFlaps(p)), board);
    },
    'lock-end': (p) => {
        const { L, W, H, own, board } = lockEnd203010Details(p);
        return lockEnd203010Sizes(L, W, H, own, board);
    },
};

export const hasSizeMode = ({ style }: Pick<BoxParams, 'style'>): boolean => !!INFO[style];

/** The box's mode; Manufacture where none was picked, and on a box without modes. */
export const sizeModeOf = (p: Pick<BoxParams, 'style' | 'sizeMode'>): SizeMode =>
    hasSizeMode(p) && (p.sizeMode === 'inner' || p.sizeMode === 'outer') ? p.sizeMode : 'manufacture';

/** The box as it is drawn in this stock (drawingForMaterial): some rules go by the stock's name. */
const inStock = (p: BoxParams, stock?: string): BoxParams => (stock ? { ...p, measuredEditorStock: stock } : p);

/**
 * 360090's two trays shut to twice the height: its Inner and Outer heights grow by 2 mm for each mm of the Manufacture height,
 * and what they lie from it is another at every height.
 */
export const heightShownTwice = ({ style }: Pick<BoxParams, 'style'>, key: SizeKey): boolean => key === 'depth' && style === 'rigid-luxury-360090';

/**
 * How far the size shown lies from the Manufacture size stored, mm; `typed`: how far numbers typed are taken to lie, another on 10201801
 * (ampouleLockTop10201801Typed): these numbers in the box's unit, or true for the board as picked.
 */
export function sizeModeOffsets(p: BoxParams, stock?: string, typed: boolean | BoxSize = false): BoxSize {
    const mm = typeof typed === 'object' ? { length: sizeToMm(typed.length, p), width: sizeToMm(typed.width, p), depth: sizeToMm(typed.depth, p) } : undefined;
    const rule = typed && p.style === 'ampoule-lock-top' ? (box: BoxParams) => ampouleLockTop10201801Typed(box, mm) : INFO[p.style];
    const mode = sizeModeOf(p), sizes = mode === 'manufacture' ? undefined : rule?.(inStock(p, stock));
    const off = (key: SizeKey) => (sizes && mode !== 'manufacture' ? round(sizes[mode][key] - sizes.knife[key], heightShownTwice(p, key) ? 6 : 2) : 0);
    return { length: off('length'), width: off('width'), depth: off('depth') };
}

const sizeOf = (p: BoxSize): BoxSize => ({ length: p.length, width: p.width, depth: p.depth });
/** Kept finer than a stored size is, so that a typed number comes back as it was typed. */
const moved = (p: BoxParams, size: BoxSize, off: BoxSize, way: 1 | -1): BoxSize => {
    const to = (key: SizeKey) => (off[key] ? round(size[key] + way * fromMm(off[key], p.unit), 10) : size[key]);
    return { length: to('length'), width: to('width'), depth: to('depth') };
};

/** The size in the fields and on the drawing, in the box's unit. */
export const shownSize = (p: BoxParams, stock?: string): BoxSize => moved(p, sizeOf(p), sizeModeOffsets(p, stock), 1);

/** The numbers a size edit was typed with (typeSize), which 10201801, 204030 and 203010 may show otherwise. */
const typedNumbers = new WeakMap<Partial<BoxParams>, BoxSize>();
export const numbersTyped = (edit: Partial<BoxParams>): BoxSize | undefined => typedNumbers.get(edit);

/**
 * The thickest board a folding box is offered (foldingBoardTop). On 184130 the page asks the numbers shown, in every size mode (31
 * December 2026). So does 10201801's (Inner 157 x 95 x 112.5 on B-flute, 161 in Manufacture, has no C; Outer 160, 158 in Manufacture, has it),
 * and the stock it keeps after a size edit goes by the numbers typed (fitStockToSize). So does 150440's (Inner 40 wide, 72 and
 * 74 in Manufacture, is brought from E- and from B-flute to 350 g white; read in inches, the menu itself was not opened there).
 */
export const boardTopAsShown = (p: Parameters<typeof foldingBoardTop>[0] & Partial<BoxParams>): number | null =>
    foldingBoardTop((p.style === 'rotating-gift' || p.style === 'ampoule-lock-top' || p.style === 'flip-top-fixed') && (p.sizeMode === 'inner' || p.sizeMode === 'outer') ? { ...p, ...shownSize(p as BoxParams) } : p);

/**
 * The Manufacture size at which the box shows `shown`. An Info rule may go by the size it gives (128024's rim is a quarter of a
 * narrow box's width), so this looks for the size that agrees with itself.
 */
export function manufactureSize(p: BoxParams, asked: BoxSize, stock?: string): BoxSize {
    if (sizeModeOf(p) === 'manufacture') return asked;
    // Typed inches are taken to the hundredth of a millimetre before the board is added: Inner 5.125 in is 130.17 mm, drawn at 134.17 on 10201801's B-flute (31 December 2026). Not on 360090, where no inches were read.
    const rounds = roundsInches(p) && !heightShownTwice(p, 'depth');
    const whole = (v: number) => (rounds ? fromMm(sizeToMm(v, p), 'in') : v), shown = { length: whole(asked.length), width: whole(asked.width), depth: whole(asked.depth) };
    // 203010 as Inner asks its rule at the numbers typed, not at the size they come to: a box 28 or 29 high inside has narrower double creases by its number
    // but not by its Manufacture 30 or 31, and then shows less length: Inner 322 x 204 x 40 on B-flute, height 29, is 310 long, height 28 after it 298 (31 December 2026).
    // So does 204030, and on both the board asked is the one of the step of these numbers; the box is then drawn, and says its numbers, by the board of its
    // Manufacture size (steppedBoard): BCB-flute picked at an Inner 322 x 165 x 102 on 203010 shows 328 long, B-flute after 150 x 76 x 67 shows 158.
    if (isSteppedCarton(p.style)) return moved(p, shown, sizeModeOffsets({ ...p, ...shown }, stock), -1);
    let size = shown;
    for (let i = 0; i < 20; i++) {
        const next = moved(p, shown, sizeModeOffsets({ ...p, ...size }, stock, shown), -1);
        if (heightShownTwice(p, 'depth')) next.depth = round((size.depth + next.depth) / 2, 10);
        if (SIZE_KEYS.every((key) => Math.abs(toMm(next[key] - size[key], p.unit)) < 1e-6)) return next;
        size = next;
    }
    // 128024 is cut in thinner board at 60 mm long, which makes the outside smaller: the page keeps the 60 and shows the smaller number (Outer 65 on E-flute becomes 64, 31 December 2026).
    if (p.style === 'gift-sleeve-128024') {
        const next = moved(p, shown, sizeModeOffsets({ ...p, ...size }, stock), -1), less = (key: SizeKey) => Math.min(size[key], next[key]);
        return { length: less('length'), width: less('width'), depth: less('depth') };
    }
    return size; // at a step of the rule no size may agree with itself: then the number shown moves by that step
}

/**
 * The most a box may be high by the numbers it shows, where that was read: on 128024 the width (200 x 110 with a height of 9999 is 110
 * high, and its width goes by the Manufacture size), as Inner on 203010 the smaller side (4978 x 4996 is 4978 high). 31 December 2026.
 */
const mostHeight = (p: BoxParams, { length, width, depth }: BoxSize, stock?: string): number => {
    const mode = sizeModeOf(p);
    if (p.style === 'lock-end' && mode === 'inner') return Math.min(length, width);
    if (p.style === 'gift-sleeve-128024' && mode !== 'manufacture') {
        const box = { ...p, ...manufactureSize(p, { length, width, depth: Math.min(depth, width) }, stock) };
        return Math.min(width, shownSize({ ...box, width: Math.min(box.width, box.length) }, stock).width);
    }
    return Infinity;
};

/**
 * The box with this size shown. A rigid box that cannot have its board at that size takes a thinner one, which moves its Manufacture
 * size again. Where Pacdora's form moves another side along, it goes by the Manufacture size (read on 128024);
 * on 150440 by the numbers typed: Inner 400 x 150 x 60, then length 100, is 25 high, and Outer 2000 x 2000 x 500, then length 1500,
 * is 375 high, but never under its least: Outer 80.4 long is 20.4 high (read 31 December 2026).
 */
export function showing(p: BoxParams, numbers: BoxSize, stock?: string): BoxParams {
    const lowest = () => fromMm(20, p.unit) + fromMm(sizeModeOffsets(p, stock).depth, p.unit);
    let shown = p.style === 'flip-top-fixed' && sizeModeOf(p) !== 'manufacture' ? { ...numbers, depth: Math.min(numbers.depth, Math.max(numbers.length / 4, lowest())) } : numbers;
    const most = mostHeight(p, shown, stock), byNumbers = most < Infinity;
    if (shown.depth > most) shown = { ...shown, depth: most };
    const now = shownSize(p, stock);
    let box = SIZE_KEYS.every((key) => Math.abs(toMm(now[key] - shown[key], p.unit)) < 1e-6) ? p : { ...p, ...manufactureSize(p, shown, stock) };
    for (let i = 0; i < 5; i++) {
        const board = fitRigidBoard(box);
        if (!Object.keys(board).length) break;
        box = { ...box, ...board };
        box = { ...box, ...manufactureSize(box, shown, stock) };
    }
    const { depth, ...sides } = pacdoraFormSize(box);
    return { ...box, ...sides, ...(depth !== undefined && !byNumbers ? { depth } : {}) };
}

/** What a size typed in the box's mode changes. */
export function typeSize(p: BoxParams, key: SizeKey, typed: number, stock?: string): Partial<BoxParams> {
    const numbers = { ...shownSize(p, stock), [key]: typed };
    let box = showing(p, numbers, stock);
    if (p.style === 'gift-sleeve-128024' && sizeModeOf(p) === 'outer') {
        const own = sizeModeOffsets({ ...p, length: Math.max(p.length, fromMm(100, p.unit)) }, stock), least = (side: SizeKey) => fromMm(GIFT_SLEEVE_128024_LEAST[side], p.unit), over = fromMm(giftSleeve128024LeastOver(giftSleeve128024Details(p).own), p.unit);
        if (key !== 'depth' && typed <= least(key) + fromMm(sizeModeOffsets(box, stock)[key], p.unit) + 1e-6) {
            // 128024 as Outer, a side typed at or under its least: the others keep their Manufacture size, and those that must not be larger
            // go by the number typed, 60 or 40 mm and the boards at least (61 or 41 on N- and E-flute, 60.4 or 40.4 on 0.5 mm paper, 60.2 or 40.2 on 0.2), in the board picked, not the 1 mm a short box is cut in (W 42 on N-flute: 43 wide, 42 high; W 1 on E-flute: 43.5 wide, 41 high;
            // L 1 on N-flute: 64 x 61 x 61, on E-flute from 200 x 43.5 x 41: 64 x 43 x 40.5). Read 31 December 2026.
            const cap = (side: SizeKey) => Math.max(typed, least(key) + over) - fromMm(own[side], p.unit);
            box = { ...box, ...sizeOf(p), [key]: box[key], ...(key === 'length' ? { width: Math.min(p.width, cap('width')) } : {}), depth: Math.min(p.depth, cap('depth')) };
        }
        // No side stays under the least once a side is typed (23 high in 1 mm board is 23.5 when a longer box takes its 1.5 mm again).
        for (const side of SIZE_KEYS) box[side] = Math.max(box[side], least(side));
    }
    const edit: Partial<BoxParams> = { ...sizeOf(box), thickness: box.thickness, ...(box.rigid ? { rigid: box.rigid } : {}) };
    if ((p.style === 'ampoule-lock-top' || isSteppedCarton(p.style)) && sizeModeOf(p) !== 'manufacture') typedNumbers.set(edit, numbers);
    return edit;
}

/**
 * The box after a change of its mode, board, stock or flaps (`after`), still showing the numbers it showed. A size in `typed` is the
 * new one, in the mode, board and stock it was typed in; on 10201801 a stock that follows takes the numbers as they were typed (Inner
 * 56 x 56 x 94 on B-flute is 94 high on N, 31 December 2026). The box itself where no mode is in play.
 */
export function keepShownSize(before: BoxParams, after: BoxParams, stock: { before?: string; after?: string }, typed: Partial<BoxParams> = {}): BoxParams {
    if (before.style !== after.style || (sizeModeOf(before) === 'manufacture' && sizeModeOf(after) === 'manufacture')) return after;
    const sized = SIZE_KEYS.some((key) => typed[key] !== undefined);
    return showing(after, numbersTyped(typed) ?? shownSize(sized ? { ...before, ...typed } : before, stock.before), stock.after);
}
