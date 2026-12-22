import type { BoxParams } from '../../../types/design';
import stocks from '../reference/game-160160-stocks.json';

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
    if (row.t === params.thickness) return row;
}

export function isGame160160(params: BoxParams, stock = params.measuredEditorStock) {
    return isGame160160E(params, stock) || !!game160160Stock(params, stock);
}
