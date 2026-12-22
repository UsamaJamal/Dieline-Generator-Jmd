import type { BoxParams } from '@/types/design';
import grades from '../reference/gift-sleeve-128022-stock.json';
import { dims } from './parts';

/** 128022 Manufacture. Preserve the four-decimal inch equivalent of each measured setting. */
export const giftSleeve128022 = { length: 200.6, width: 110.6, depth: 51, thickness: .5, unit: 'mm' as const };

export function giftSleeve128022Caliper(params: BoxParams, stock = params.measuredEditorStock) {
    if (params.style !== 'gift-sleeve' || params.construction !== 'folding' || !params.measuredPaperPreset
        || !stock || params.options || params.flapSizes) return;
    const { L, W, D } = dims(params);
    const { length, width, depth, thickness } = giftSleeve128022;
    const error = Math.max(Math.abs(L - length), Math.abs(W - width), Math.abs(D - depth));
    if (!Number.isFinite(error) || error >= (params.unit === 'in' ? .0013 : 1e-6)) return;
    if (stock === 'white-350g') return thickness;
    return grades[stock as keyof typeof grades]?.t;
}

export function isGiftSleeve128022(params: BoxParams, stock = params.measuredEditorStock) {
    const t = giftSleeve128022Caliper(params, stock);
    return t !== undefined && Math.abs(dims(params).t - t) < (params.unit === 'in' ? .0013 : 1e-6);
}

export function giftSleeve128022Grade(params: BoxParams) {
    const stock = params.measuredEditorStock;
    if (stock && stock !== 'white-350g' && isGiftSleeve128022(params)) return grades[stock as keyof typeof grades];
}

export function giftSleeve128022Input(params: BoxParams): BoxParams {
    if (!isGiftSleeve128022(params)) return params;
    return { ...params, ...giftSleeve128022, thickness: giftSleeve128022Caliper(params)! };
}
