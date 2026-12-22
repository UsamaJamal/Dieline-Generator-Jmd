import type { BoxParams } from '@/types/design';
import replacements from '../reference/support-310140-stocks.json';
import originals from '../reference/inserts-310140-310190-editor.json';

export const support310140Profiles = { ...replacements, 'white-350g': originals['310140'] };

export function support310140Row(p: BoxParams, stock = p.measuredEditorStock) {
    if (p.style !== 'insert-support' || p.construction !== 'folding' || !p.measuredPaperPreset || p.unit !== 'mm'
        || p.options || !stock || !Object.hasOwn(replacements, stock)
        || Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined)) return;
    const row = replacements[stock as keyof typeof replacements];
    if ([p.length, p.width, p.depth, p.thickness].every((v, i) => Math.abs(v - row.input[i]) < 1e-6)) return row;
}

export function isSupport310140(p: BoxParams, stock = p.measuredEditorStock) {
    return !!support310140Row(p, stock);
}
