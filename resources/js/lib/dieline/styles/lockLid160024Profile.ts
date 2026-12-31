import type { BoxParams } from '@/types/design';
import { STEPS } from '../betweenGrades';
import grades from '../reference/lock-lid-160024-stock.json';
import { dims } from './parts';

// Public Manufacture preset. Four-place inch readouts may round by 0.00127 mm.
export const lockLid160024 = { length: 302, width: 302, depth: 251, thickness: 1.5, unit: 'mm' as const };

export function isLockLid160024(params: BoxParams, stock = params.measuredEditorStock) {
    if (params.style !== 'lock-lid-base' || params.construction !== 'folding' || !params.measuredPaperPreset
        || !stock || params.options || params.flapSizes) return false;
    const { L, W, D, t } = dims(params);
    const { length, width, depth } = lockLid160024;
    const custom = /^(white|kraft|art|corrugated)-custom$/.test(stock) && t >= .2 && t <= 3;
    const thickness = custom ? t : stock === 'corrugated-e' ? lockLid160024.thickness : grades[stock as keyof typeof grades]?.t;
    if (!thickness) return false;
    return Math.max(Math.abs(L - length), Math.abs(W - width), Math.abs(D - depth), Math.abs(t - thickness))
        < (params.unit === 'in' ? .0013 : 1e-6);
}

/**
 * A custom board of any thickness. Every number here is the rule behind the named grades, which it gives back; the
 * lid's length was also read at 0.6-0.9, 1.1, 1.3, 1.7, 2 and 2.5 mm. Its width past 1.5 mm is as long as at 3 mm.
 */
export function lockLid160024Custom(t: number): (typeof grades)['white-400g'] {
    const { length, width, depth } = lockLid160024;
    const lidLength = length + (t <= .5 ? 2.5 + 2 * Math.max(t, .25) : 2 * t + (t < 2 ? STEPS.ease(t) : 4));
    const lidWidth = lidLength + (t > .5 && t < 2 ? t : 0);
    const tray = (wide: number, height: number, tabHeight: number, flap: number) => {
        const tab = Math.round(wide / 12);
        return {
            length: 0, width: wide, height, offset: t, flap, tab, tabHeight,
            tabRadius: Math.round(.65 * tab), topRadius: 6, slitRadius: Math.floor((tab + 2 * t) / 3 + 1e-9),
            room: t, near: flap - tab - 2 * t, far: flap,
        };
    };
    return {
        t, bleedMm: 5,
        base: { ...tray(width, depth, 50, width / 4), length },
        lid: { ...tray(lidWidth, 84, 28, Math.round(lidWidth / 4)), length: lidLength },
    };
}

export function lockLid160024Grade(params: BoxParams) {
    const stock = params.measuredEditorStock;
    if (stock && stock !== 'corrugated-e' && isLockLid160024(params)) {
        const row = grades[stock as keyof typeof grades], { t } = dims(params);
        return Math.abs(row.t - t) < .0013 ? row : lockLid160024Custom(t);
    }
}
