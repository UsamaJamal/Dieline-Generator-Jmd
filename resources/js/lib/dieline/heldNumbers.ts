import type { BoxParams, BoxStyle } from '../../types/design';
import { boardThickness } from './boxKind';
import { fromMm, sizeToMm } from './geometry';
import { shownDimensionMax, shownDimensionMin } from './index';
import { SIZE_KEYS, showing, shownSize, sizeModeOf, type BoxSize, type SizeKey } from './sizeMode';

/**
 * The boxes whose size fields keep the number typed while Pacdora holds the box itself to its own least and most: the least and the
 * most a field takes, mm, and the boards by which both are more in Manufacture dimensions. 36101108 (1 and 9999 typed in each field on
 * 1, 2, 3, 4 and 5 mm board, in mm and in inches, 31 December 2026): 40 x 30 x 20 to 2000 each as Inner and as Outer, 44 x 34 x 21 to
 * 2004 each on 2 mm in Manufacture (the height 2001 on 1 mm). So does a width over one and a half times the length.
 */
const FIELD_LIMITS: Partial<Record<BoxStyle, Record<SizeKey, { min: number; max: number; boards: number }>>> = {
    'rigid-lotion-flip-top': { length: { min: 40, max: 2000, boards: 2 }, width: { min: 30, max: 2000, boards: 2 }, depth: { min: 20, max: 2000, boards: 1 } },
};

/**
 * The numbers of a box whose fields say another size than it has. They belong to that very box, so nothing is stored: undo brings them
 * back, and a design that is opened again says its own size. `carryNumbers` hands them on when the box changes.
 */
const numbers = new WeakMap<BoxParams, Partial<BoxSize>>();

/** What the size field takes, in the box's unit; undefined where the field holds its number itself. */
export function fieldLimits(p: BoxParams, key: SizeKey): { min: number; max: number } | undefined {
    const own = FIELD_LIMITS[p.style]?.[key];
    if (!own) return undefined;
    const more = sizeModeOf(p) === 'manufacture' ? own.boards * sizeToMm(boardThickness(p), p) : 0;
    // To the tenth of a millimetre: 2006.3 and 36.3 on 3.17 mm board (0.125 in).
    const limit = (mm: number) => fromMm(Math.round((mm + more) * 10) / 10, p.unit);
    return { min: limit(own.min), max: limit(own.max) };
}

/** The number that the field and the drawing keep for a side, in the box's unit; undefined where it is the box's own. */
export const heldNumber = (p: BoxParams, key: SizeKey): number | undefined => numbers.get(p)?.[key];

/** The numbers in the fields and on the drawing. */
export const numbersShown = (p: BoxParams, stock?: string): BoxSize => ({ ...shownSize(p, stock), ...numbers.get(p) });

/** The box that Pacdora draws for these numbers in the fields, in the mode and on the board of `p`. */
function boxFor(p: BoxParams, asked: BoxSize, stock?: string): BoxParams {
    let box = p;
    for (let i = 0; i < 5; i++) {
        const side = (key: SizeKey) => {
            const mm = sizeToMm(asked[key], box), held = Math.max(shownDimensionMin(box, key, stock), Math.min(shownDimensionMax(box, key, stock) ?? Infinity, mm));
            return held === mm ? asked[key] : fromMm(held, box.unit);
        };
        const next = showing(box, { length: side('length'), width: side('width'), depth: side('depth') }, stock);
        const sameBoard = next.thickness === box.thickness;
        box = next;
        if (sameBoard) break; // a thinner board has another least and most
    }
    return box;
}

/** What a number typed in a field changes in the design, and the numbers: `keepNumbers` gives them to the box once it is in the design. */
export function typeNumber(p: BoxParams, key: SizeKey, typed: number, stock?: string): { patch: Partial<BoxParams>; asked: BoxSize } {
    const asked = { ...numbersShown(p, stock), [key]: typed }, box = boxFor(p, asked, stock);
    return { patch: { length: box.length, width: box.width, depth: box.depth, thickness: box.thickness, ...(box.rigid ? { rigid: box.rigid } : {}) }, asked };
}

/** Keeps the numbers asked for with this box, side by side where its own is another. */
export function keepNumbers(p: BoxParams, asked: BoxSize, stock?: string): void {
    const own = shownSize(p, stock);
    const other = SIZE_KEYS.filter((key) => fieldLimits(p, key) && Math.abs(sizeToMm(own[key], p) - sizeToMm(asked[key], p)) > 0.005);
    if (other.length) numbers.set(p, Object.fromEntries(other.map((key) => [key, asked[key]])));
}

/**
 * The box after a change of its mode, board or unit (`changed`). Pacdora leaves the numbers in the fields and holds the box anew from
 * them: 2000 x 2000 x 20 as Inner is drawn 2000 x 2002 x 25 on 1 mm board and 2000 x 2006 x 25 on 3 mm, 2000 x 2000 x 25 in Manufacture
 * and 1993.7 x 1996.7 x 25 as Outer, and says 2000 x 2000 x 20 all the while (31 December 2026). A switch of the unit leaves the box and
 * only writes the numbers in the other unit: 400 is 15.748 in and 400 again.
 */
export function carryNumbers(before: BoxParams, after: BoxParams, changed: Partial<BoxParams>, stock?: string): BoxParams {
    if (before === after || !FIELD_LIMITS[after.style] || before.style !== after.style) return after;
    const asked = numbersShown(before, stock);
    if (before.unit !== after.unit) {
        const held = numbers.get(before), to = (v: number) => fromMm(sizeToMm(v, before), after.unit);
        if (held) keepNumbers(after, { ...shownSize(after, stock), ...Object.fromEntries(Object.entries(held).map(([key, v]) => [key, to(v)])) }, stock);
        return after;
    }
    if (SIZE_KEYS.some((key) => changed[key] !== undefined)) return after;
    const box = boxFor(after, asked, stock), same = SIZE_KEYS.every((key) => Math.abs(sizeToMm(box[key], box) - sizeToMm(after[key], after)) < 0.005) && box.thickness === after.thickness;
    const next = same ? after : box;
    keepNumbers(next, asked, stock);
    return next;
}
