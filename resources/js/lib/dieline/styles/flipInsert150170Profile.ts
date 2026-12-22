import type { BoxParams } from '../../../types/design';
import profiles from '../reference/flip-insert-150170-editor.json';

export const flipInsert150170Samples: Record<string, typeof profiles['corrugated-e']> = profiles;

/** 150170 Manufacture, 313 × 202 × 62 mm. Keep manual structural overrides independent. */
export function isFlipInsert150170(params: BoxParams, stock = params.measuredEditorStock) {
    return params.style === 'flip-top-insert' && params.construction === 'folding' && params.unit === 'mm'
        && params.measuredPaperPreset === true && !!stock && Object.hasOwn(flipInsert150170Samples, stock)
        && params.thickness === flipInsert150170Samples[stock].t
        && params.length === 313 && params.width === 202 && params.depth === 62
        && !Object.values(params.options ?? {}).some(Boolean)
        && !Object.entries(params.flapSizes ?? {}).some(([key, v]) => key !== 'bleed' && v !== undefined);
}

export function isFlipInsert150170E(params: BoxParams, stock = params.measuredEditorStock) {
    return stock === 'corrugated-e' && isFlipInsert150170(params, stock);
}

type InsertDetails = typeof profiles['white-210g']['details'];

export function flipInsert150170Details(params: BoxParams): InsertDetails | undefined {
    const stock = params.measuredEditorStock;
    if (!stock || !isFlipInsert150170(params)) return;
    const row: { t: number; details?: InsertDetails } = profiles[stock as keyof typeof profiles];
    return row.details;
}
