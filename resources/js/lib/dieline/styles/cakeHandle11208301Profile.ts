import type { BoxParams } from '@/types/design';
import reference from '../reference/cake-handle-11208301-editor.json';
import { cakeHandleBoard, type CakeHandleBoard } from './cakeHandleDrawing';
import { dims } from './parts';

type Stock = keyof typeof reference.stocks;

/**
 * Pacdora 11208301 at its 150 × 150 × 151 mm Manufacture default, one row per stock of its
 * material menu (public editor, 23 December 2026). Several stocks share a drawing.
 */
const rows = new Map(Object.entries(reference.stocks).map(([stock, row]) =>
    [stock, { stock, ...row, ...reference.drawings[row.drawing] }]));

export const cakeHandle11208301Stocks = [...rows.keys()];
export const cakeHandle11208301Input = reference.input;

/** A drawing opened without a stock (a catalogue picture, a new design) is on the public default board. */
const DEFAULT_STOCK = 'white-350g';

/** The measured drawing for this stock, only at the unedited Manufacture preset and its own caliper. */
export function cakeHandle11208301Row(p: BoxParams, stock = p.measuredEditorStock ?? DEFAULT_STOCK) {
    if (p.style !== 'cake-handle' || !rows.has(stock)
        || p.construction !== 'folding' || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes ?? {}).some(([key, value]) => value !== undefined && key !== 'bleed')) return;
    const { L, W, D, t } = dims(p);
    const row = rows.get(stock as Stock)!;
    const [length, width, depth] = reference.input;
    const tolerance = p.unit === 'in' ? .0013 : 1e-6;
    if (Math.max(Math.abs(L - length), Math.abs(W - width), Math.abs(D - depth), Math.abs(t - row.t)) < tolerance) return row;
}

export function isCakeHandle11208301(p: BoxParams, stock = p.measuredEditorStock ?? DEFAULT_STOCK) {
    return !!cakeHandle11208301Row(p, stock);
}

/** The caliper the public menu sets when a stock is picked: N, F and custom flute all read 1 mm here. */
export function cakeHandle11208301Caliper(p: BoxParams, stock: string) {
    if (p.style !== 'cake-handle' || !rows.has(stock)) return;
    return rows.get(stock)!.t;
}

/**
 * The allowances a stock draws with, read off its recorded drawing: N, F and custom flute share a
 * 1 mm caliper in the menu but fold with 1, 1.2 and 1.5 mm.
 */
const boards = new Map([...rows].map(([stock, row]): [string, CakeHandleBoard] => {
    const s = row.scores;
    const width = s[10][0] - s[0][2];
    const h = s[2][1] - s[1][3], w = s[2][2] - s[3][0];
    return [stock, {
        t: Number((s[5][1] - s[0][1]).toFixed(6)),
        gap: Number((reference.input[0] / 2 - (s[5][1] - s[8][1])).toFixed(6)),
        slot: Number(/A(-?[\d.]+)/.exec(row.cut[1])![1]),
        last: Number((s[10][2] + width - s[14][2]).toFixed(6)),
        relief: { r: Number(((w * w + h * h) / (2 * h)).toFixed(6)), h: Number(h.toFixed(6)) },
        bleedMm: row.bleedMm,
    }];
}));

/**
 * The stock whose allowances a drawing takes. F-flute folds with 1.2 mm only on the drawing Pacdora shows when the
 * stock is picked; once a size is typed with F-flute selected its page redraws with the 1 mm of its thickness field,
 * which is its N-flute drawing (ten sizes from 60 x 40 x 52 to 300 x 250 x 153, range sweep, 24 December 2026). So
 * F-flute is its own drawing at the default size and N-flute's at every other size. What Pacdora shows when F-flute
 * is picked after the size was typed (1.2 mm, four sizes read) is not followed: the two cannot both be.
 * Custom corrugated board the same (29 December 2026): on the pick it folds with 1.5 mm; once its thickness or a size is
 * typed it is the N-flute drawing (150 x 150 x 151 and x 152, 300 x 250 x 151), and Pacdora's material field itself turns to
 * N-flute at a new size.
 */
function drawnAs(p: BoxParams, stock: string): string {
    if (stock !== 'corrugated-f' && stock !== 'corrugated-custom') return stock;
    const { L, W, D } = dims(p), [length, width, depth] = reference.input;
    return Math.max(Math.abs(L - length), Math.abs(W - width), Math.abs(D - depth)) < (p.unit === 'in' ? .0013 : 1e-6) ? stock : 'corrugated-n';
}

/** The board for a drawing at any size: the stock's own row while its caliper is unchanged. */
export function cakeHandle11208301Board(p: BoxParams, stock = p.measuredEditorStock ?? DEFAULT_STOCK): CakeHandleBoard {
    const { t } = dims(p);
    const row = rows.get(stock as Stock);
    if (row && Math.abs(t - row.t) < (p.unit === 'in' ? .0013 : 1e-6)) return boards.get(drawnAs(p, stock))!;
    return cakeHandleBoard(t, p.measuredEditorStock ? stock.startsWith('corrugated-') : t > .8);
}
