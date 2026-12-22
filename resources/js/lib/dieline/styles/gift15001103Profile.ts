import { measuredFlipGiftStock } from '@/lib/three/boxStock';
import type { BoxParams } from '@/types/design';
import profiles from '../reference/flip-gift-15001103-editor.json';

// The original E-flute fixture predates the replacement detail fields.
type GiftReading = typeof profiles['corrugated-e'] & { details?: typeof profiles['white-210g']['details'] };

export function gift15001103Row(p: BoxParams, stock = p.measuredEditorStock): GiftReading | undefined {
    if (!measuredFlipGiftStock(p) || !stock || !Object.hasOwn(profiles, stock)) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(p.thickness - row.t) < 1e-6) return row;
}

export function isGift15001103(p: BoxParams, stock = p.measuredEditorStock) {
    return !!gift15001103Row(p, stock);
}
