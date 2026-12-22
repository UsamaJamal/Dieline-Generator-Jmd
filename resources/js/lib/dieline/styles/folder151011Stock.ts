import type { BoxParams } from '@/types/design';
import rows from '../reference/folder-151011-calipers.json';

// 151011 · 400 × 120 × 80 mm Manufacture. Preserve the separate 300 × 200 × 50 controls.
export function isFolder151011Preset(p: BoxParams) {
    return p.style === 'five-panel-folder' && p.unit === 'mm' && p.construction === 'corrugated'
        && p.length === 400 && p.width === 120 && p.depth === 80
        && !Object.values(p.options ?? {}).some(Boolean)
        && !Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined);
}

export function folder151011Grade(p: BoxParams, stock?: string) {
    if (!p.measuredPaperPreset || !stock || !Object.hasOwn(rows, stock) || !isFolder151011Preset(p)) return;
    return { t: rows[stock as keyof typeof rows] };
}

export function folder151011Stock(p: BoxParams, stock = p.measuredEditorStock) {
    const row = folder151011Grade(p, stock);
    return row?.t === p.thickness ? row : undefined;
}
