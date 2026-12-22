import type { BoxParams } from '@/types/design';
import { dims } from './parts';

/** Scope the measured stock selector to newly opened 120290 Manufacture drawings. */
export function isTrayHandle120290(p: BoxParams) {
    if (!p.measuredPaperPreset || p.style !== 'tray-handles' || p.construction !== 'folding'
        || p.flapSizes || Object.values(p.options ?? {}).some(Boolean)) return false;
    const { L, W, D } = dims(p);
    return Math.max(Math.abs(L - 90.6), Math.abs(W - 60.6), Math.abs(D - 40.6)) < (p.unit === 'in' ? .0013 : 1e-6);
}
