import type { BoxParams } from '@/types/design';
import stocks from '../reference/insert-tuck-310190-stock.json';
import { dims } from './parts';

/**
 * Pacdora 310190 at its measured Manufacture preset, 302 x 202 x 52 mm.
 * The 22 December readings cover every stock below at its captured caliper
 * (N-flute through AAA, custom corrugated to 15 mm, bleed 5 mm on paper and
 * board alike). An empty options object, all-false options, or a bleed-only
 * flapSizes entry is not an edit of the drawing, so none of them drops the
 * preset (the same allowance 310140's profile makes).
 */
function unedited(p: BoxParams) {
    return !Object.values(p.options ?? {}).some(Boolean)
        && !Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined);
}

/** The preset size itself, in mm or its four-decimal inch display, whatever the caliper. */
export function isTuck310190Preset(p: BoxParams) {
    if (p.style !== 'insert-tuck' || p.construction !== 'folding' || !p.measuredPaperPreset || !unedited(p)) return false;
    const { L, W, D } = dims(p);
    return Math.max(Math.abs(L - 302), Math.abs(W - 202), Math.abs(D - 52)) < (p.unit === 'in' ? .0013 : 1e-6);
}

/** The captured caliper of a stock at the preset; custom and edited thicknesses keep their own. */
export function tuck310190Caliper(p: BoxParams, stock = p.measuredEditorStock) {
    if (!isTuck310190Preset(p) || !stock || !Object.hasOwn(stocks, stock)) return;
    return stocks[stock as keyof typeof stocks].t;
}

export function isTuck310190(p: BoxParams, stock = p.measuredEditorStock) {
    const t = tuck310190Caliper(p, stock);
    return t !== undefined && Math.abs(dims(p).t - t) < (p.unit === 'in' ? .0013 : 1e-6);
}

export function tuck310190Stock(p: BoxParams) {
    if (isTuck310190(p)) return stocks[p.measuredEditorStock as keyof typeof stocks];
}

export function tuck310190Input(p: BoxParams): BoxParams {
    if (p.unit === 'mm' || !isTuck310190Preset(p)) return p;
    // Keep the captured crease positions when the UI rounds inches to four
    // places, at a custom or edited caliper as well as a captured one.
    return { ...p, length: 302, width: 202, depth: 52, unit: 'mm', thickness: tuck310190Stock(p)?.t ?? dims(p).t };
}
