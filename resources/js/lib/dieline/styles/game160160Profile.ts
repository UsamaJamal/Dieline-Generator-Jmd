import type { BoxParams } from '../../../types/design';
import { betweenGrades, type GradeRule } from '../betweenGrades';
import { dims } from './parts';
import stocks from '../reference/game-160160-stocks.json';

const steps: GradeRule = { breaks: [.81], grades: 5, by: ['board', 'ease', 'shoulder', 'thick', 'trim', 'half'] };

/** 160160 Manufacture. A print margin override keeps both tray outlines intact. */
function preset(params: BoxParams) {
    return params.style === 'roll-lid-base' && params.construction === 'folding' && params.unit === 'mm'
        && params.measuredPaperPreset === true
        && params.length === 361 && params.width === 261 && params.depth === 52
        && !Object.values(params.options ?? {}).some(Boolean)
        && !Object.entries(params.flapSizes ?? {}).some(([key, v]) => key !== 'bleed' && v !== undefined);
}

export function isGame160160E(params: BoxParams, stock = params.measuredEditorStock) {
    return preset(params) && stock === 'corrugated-e' && params.thickness === 1.5;
}

export function game160160Stock(params: BoxParams, stock = params.measuredEditorStock) {
    if (!preset(params) || !stock || !Object.hasOwn(stocks, stock)) return;
    const row = stocks[stock as keyof typeof stocks];
    return row.t === params.thickness ? row : betweenGrades(stocks, stock, params.thickness, steps);
}

/**
 * What the board alone decides, for the box in another size: the sheet was measured in every stock at 361 × 261 × 52,
 * and of its details only the corner flaps and the lid's height follow the box, all by its depth. Compared with
 * Pacdora at 451 × 261 × 52 in 0.7, 1.5 and 2 mm (customSize.test.ts).
 */
export function game160160Board(params: BoxParams) {
    const stock = params.measuredEditorStock;
    if (params.style !== 'roll-lid-base' || params.construction !== 'folding' || !params.measuredPaperPreset || Object.values(params.options ?? {}).some(Boolean)
        || !stock || !Object.hasOwn(stocks, stock)) return;
    const { L, W, D, t } = dims(params);
    if (L === 361 && W === 261 && D === 52) return;
    const own = stocks[stock as keyof typeof stocks];
    const { details, grow } = Math.abs(own.t - t) < 1e-6 ? own : betweenGrades(stocks, stock, t, steps) ?? {};
    if (!details || grow === undefined) return;
    const deeper = (v: number) => v + D - 52;
    return { grow, details: { shoulder: details.shoulder, foldOffset: details.foldOffset, slot: details.slot, cornerFlap: deeper(details.cornerFlap),
        lidDepth: deeper(details.lidDepth), lidCornerFlap: deeper(details.lidCornerFlap) } };
}

export function isGame160160(params: BoxParams, stock = params.measuredEditorStock) {
    return isGame160160E(params, stock) || !!game160160Stock(params, stock);
}
