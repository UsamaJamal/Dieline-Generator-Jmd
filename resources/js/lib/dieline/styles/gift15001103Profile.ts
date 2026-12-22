import type { BoxParams } from '@/types/design';
import profiles from '../reference/flip-gift-15001103-editor.json';

// The original E-flute fixture predates the replacement detail fields.
type GiftReading = typeof profiles['corrugated-e'] & { details?: typeof profiles['white-210g']['details'] };

export function gift15001103Row(p: BoxParams, stock = p.measuredEditorStock): GiftReading | undefined {
    if (p.style !== 'flip-top-gift' || !p.measuredPaperPreset || p.unit !== 'mm' || p.construction !== 'folding'
        || p.length !== 304 || p.width !== 304 || p.depth !== 101 || !stock || !Object.hasOwn(profiles, stock)
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined)) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(p.thickness - row.t) < 1e-6) return row;
}

export function isGift15001103(p: BoxParams, stock = p.measuredEditorStock) {
    return !!gift15001103Row(p, stock);
}
