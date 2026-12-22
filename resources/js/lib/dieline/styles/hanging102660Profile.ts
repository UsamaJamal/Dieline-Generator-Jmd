import type { BoxParams } from '@/types/design';
import { dims } from './parts';

/** Scope the measured stock selector to newly opened 102660 Manufacture drawings. */
export function isHangingDisplay102660(p: BoxParams) {
    if (!p.measuredPaperPreset || p.style !== 'hanging-display' || p.construction !== 'folding'
        || p.flapSizes || Object.values(p.options ?? {}).some(Boolean)) return false;
    const { L, W, D } = dims(p);
    return Math.max(Math.abs(L - 120), Math.abs(W - 40), Math.abs(D - 180)) < (p.unit === 'in' ? .0013 : 1e-6);
}
