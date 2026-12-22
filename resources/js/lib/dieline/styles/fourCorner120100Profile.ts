import type { BoxParams } from '@/types/design';
import publicTray from '../reference/four-corner-120100-305.json';
import grades from '../reference/four-corner-120100-stock.json';
import { dims } from './parts';

// Pacdora 120100 Manufacture stock presets, including the archived E-flute tray.
export const tray120100 = { length: 180, width: 120, depth: 50, thickness: 1.5, unit: 'mm' as const };

export function fourCorner120100Grade(p: BoxParams, stock = p.measuredEditorStock) {
    if (p.style !== 'four-corner-tray' || !p.measuredPaperPreset || !stock
        || p.construction !== 'folding' || p.options || p.flapSizes) return;
    const { L, W, D } = dims(p);
    if (L === 305 && W === 202 && D === 61 && (stock === 'white-210g' || stock === 'corrugated-e')) {
        const paper = stock === 'white-210g';
        return { t: paper ? .27 : 1.5, offset: paper ? .27 : 1.5, radius: paper ? .54 : 1.5,
            tab: paper ? 61.5 : 62.5, extra: paper ? .23 : 0, bleedMm: 5, bleed: publicTray[stock].bleed };
    }
    const { length, width, depth } = tray120100;
    const error = Math.max(Math.abs(L - length), Math.abs(W - width), Math.abs(D - depth));
    if (!(error < (p.unit === 'in' ? .0013 : 1e-6))) return;
    if (stock === 'corrugated-e') return { t: tray120100.thickness, bleedMm: 5, offset: 1.5, radius: 1.5, tab: 51.5, extra: 0, bleed: '' };
    if (Object.hasOwn(grades, stock)) return grades[stock as keyof typeof grades];
}

export function isFourCorner120100(p: BoxParams, stock = p.measuredEditorStock) {
    const grade = fourCorner120100Grade(p, stock);
    return !!grade && Math.abs(dims(p).t - grade.t) < (p.unit === 'in' ? .0013 : 1e-6);
}
