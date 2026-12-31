import type { BoxParams } from '@/types/design';
import { dims } from './parts';

// Pacdora 161080, 61.6 × 45.6 mm Manufacture; the same rules hold at sides of 100 to 300 and heights of 30 to 90 mm. At these observed settings
// the lid's inner radius is 2.5 mm larger than the base's at the scores.
const grades: Record<string, number> = {
    'white-210g': .27, 'white-250g': .35, 'white-300g': .42, 'white-350g': .5, 'white-400g': .55, 'white-custom': .5,
    'kraft-120g': .14, 'kraft-190g': .26, 'kraft-250g': .33, 'kraft-350g': .46, 'kraft-custom': .5,
    'art-200g': .2, 'art-350g': .32, 'art-custom': .5,
    'corrugated-f': 1, 'corrugated-n': 1, 'corrugated-custom': 1,
};

export function hex161080Profile(params: BoxParams) {
    const stock = params.measuredEditorStock;
    if (params.style !== 'hex-lid-base' || !params.measuredPaperPreset || !params.flapSizes?.standard
        || params.construction !== 'folding' || !stock || !Object.hasOwn(grades, stock)
        || Object.values(params.options ?? {}).some(Boolean)
        || Object.entries(params.flapSizes).some(([key, v]) => v !== undefined && key !== 'standard' && key !== 'bleed')) return;
    const { t } = dims(params);
    // A custom board keeps the same two rules at every thickness (read from 0.2 to 1 mm).
    const expected = stock.endsWith('-custom') && t >= .1 && t <= 1 ? t : grades[stock];
    if (Math.abs(expected - t) > 1e-6) return;
    return { growth: 5 / Math.sqrt(3), relief: 4 * t, bleed: stock.startsWith('corrugated-') ? 5 : 3 };
}
