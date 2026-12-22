import type { BoxParams } from '@/types/design';
import editor from '../reference/easy-flip-top-152210-editor.json';

// Only the fresh 152210 Manufacture preset carries the measurement marker.
// Retain custom flap dimensions and older saved designs, even at this size.
export function easy152210Stock(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !p.flapSizes?.standard || !stock || !Object.hasOwn(editor, stock)
        || p.style !== 'flip-top-easy' || p.unit !== 'mm' || p.construction !== 'folding'
        || p.length !== 100.6 || p.width !== 150.6 || p.depth !== 101.1
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([key, value]) => !['standard', 'bleed'].includes(key) && value !== undefined)) return;
    const row = editor[stock as keyof typeof editor];
    if (Math.abs(row.t - p.thickness) < 1e-7) return row;
}
