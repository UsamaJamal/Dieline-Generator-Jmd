import type { BoxParams } from '@/types/design';
import profiles from '../reference/house-113000-editor.json';
import { dims } from './parts';

/** Only unedited stock selections of the 140 × 125 × 105 mm Manufacture preset. */
export function house113000Profile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (p.style !== 'house-gift' || p.construction !== 'folding' || !p.flapSizes?.standard || !p.measuredPaperPreset
        || !stock || stock.includes('-custom-') || !Object.hasOwn(profiles, stock)
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([k, v]) => !['standard', 'bleed'].includes(k) && v !== undefined)) return;
    const { L, W, D, t } = dims(p);
    if (Math.abs(L - 140) + Math.abs(W - 125) + Math.abs(D - 105) > 1e-6) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(row.t - t) <= 1e-6) return row;
    const alternate = stock + '-' + Number(t.toFixed(6));
    if (stock.endsWith('-custom') && Object.hasOwn(profiles, alternate)) return profiles[alternate as keyof typeof profiles];
}
