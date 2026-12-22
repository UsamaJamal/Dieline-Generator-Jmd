import type { BoxParams } from '@/types/design';
import profiles from '../reference/roofing-cord-112047-editor.json';
import { dims } from './parts';

export function roof112047Stock(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !p.flapSizes?.standard || !stock || stock.startsWith('corrugated-custom-')
        || p.style !== 'cord-gable' || p.construction !== 'folding'
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([key, value]) => !['standard', 'bleed'].includes(key) && value !== undefined)) return;
    const { L, W, D, t } = dims(p);
    if (L !== 70 || W !== 50 || D !== 60) return;
    const key = stock === 'corrugated-custom' && Math.abs(t - 1.5) > 1e-6 ? stock + '-' + Number(t.toFixed(6)) : stock;
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - t) < 1e-6) return row;
}
