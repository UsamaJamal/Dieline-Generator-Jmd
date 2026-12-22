import type { BoxParams } from '@/types/design';
import grades from '../reference/lock-lid-160024-stock.json';
import { dims } from './parts';

// Public Manufacture preset. Four-place inch readouts may round by 0.00127 mm.
export const lockLid160024 = { length: 302, width: 302, depth: 251, thickness: 1.5, unit: 'mm' as const };

export function isLockLid160024(params: BoxParams, stock = params.measuredEditorStock) {
    if (params.style !== 'lock-lid-base' || params.construction !== 'folding' || !params.measuredPaperPreset
        || !stock || params.options || params.flapSizes) return false;
    const { L, W, D, t } = dims(params);
    const { length, width, depth } = lockLid160024;
    const thickness = stock === 'corrugated-e' ? lockLid160024.thickness : grades[stock as keyof typeof grades]?.t;
    if (!thickness) return false;
    return Math.max(Math.abs(L - length), Math.abs(W - width), Math.abs(D - depth), Math.abs(t - thickness))
        < (params.unit === 'in' ? .0013 : 1e-6);
}

export function lockLid160024Grade(params: BoxParams) {
    const stock = params.measuredEditorStock;
    if (stock && stock !== 'corrugated-e' && isLockLid160024(params)) return grades[stock as keyof typeof grades];
}
