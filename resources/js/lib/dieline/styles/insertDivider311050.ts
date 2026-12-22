import type { BoxParams } from '@/types/design';
import { dims } from './parts';

// 311050 is a single sheet sized crease to crease. Older saved inserts
// and edited dimensions retain the original stock and motion settings.
export function isDivider311050(p: BoxParams) {
    if (!p.measuredPaperPreset || p.style !== 'insert-divider' || p.construction !== 'folding'
        || p.flapSizes || Object.values(p.options ?? {}).some(Boolean)) return false;
    const { L, W, D } = dims(p);
    const tolerance = p.unit === 'in' ? .0013 : 1e-6;
    return Math.abs(L - 52) < tolerance && Math.abs(W - 32) < tolerance && Math.abs(D - 41) < tolerance;
}
