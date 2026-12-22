import type { BoxParams } from '@/types/design';
import grades from '../reference/gable-112290-editor-grades.json';
import row from '../reference/gable-112290-editor.json';
import { dims } from './parts';

type Sample = typeof row & { slotMm: number; cornerMm: number; reliefMm: number };
export const gable112290Samples: Record<string, Sample> = {
    ...grades,
    [row.stock]: { ...row, slotMm: 3, cornerMm: .5, reliefMm: .3 },
};

/** Each 112290 reading applies to one stock at the original Manufacture dimensions. */
export function isGable112290(p: BoxParams, stock = p.measuredEditorStock) {
    if (p.style !== 'gable' || !p.measuredPaperPreset || p.construction !== 'folding' || !stock || !Object.hasOwn(gable112290Samples, stock)
        || !p.options?.window || p.options.bottom !== 'snap-lock'
        || Object.entries(p.options).some(([key, value]) => value && key !== 'window' && key !== 'bottom')
        || Object.entries(p.flapSizes ?? {}).some(([key, value]) => value !== undefined && key !== 'bleed')) return false;
    const { L, W, D, t } = dims(p);
    return Math.max(Math.abs(L - 300), Math.abs(W - 150), Math.abs(D - 180), Math.abs(t - gable112290Samples[stock].t)) < 1e-6;
}
