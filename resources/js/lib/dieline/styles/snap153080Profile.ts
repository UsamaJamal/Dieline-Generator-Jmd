import type { BoxParams } from '@/types/design';
import replacements from '../reference/snap-153080-stocks.json';
import original from '../reference/default-153080-editor.json';

export const snap153080Profiles = { ...replacements, 'corrugated-e': original };

export function snap153080Row(p: BoxParams, stock = p.measuredEditorStock) {
    if (p.style !== 'double-snap-lock' || !p.measuredPaperPreset || p.unit !== 'mm' || p.construction !== 'folding'
        || p.length !== 306 || p.width !== 201 || p.depth !== 61 || !stock || !Object.hasOwn(snap153080Profiles, stock)
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined)) return;
    const row = snap153080Profiles[stock as keyof typeof snap153080Profiles];
    if (Math.abs(p.thickness - row.t) < 1e-6) return row;
}

export function isSnap153080(p: BoxParams, stock = p.measuredEditorStock) {
    return !!snap153080Row(p, stock);
}
