import type { BoxParams } from '../../../types/design';
import { STEPS } from '../betweenGrades';
import { diagonalStep, insetStep } from '../pacdoraSteps';
import { AUTO_LOCK, dims } from './parts';

const SIZES = { 102010: [120.6, 60.6, 161.1], 105014: [120.6, 60.6, 161.6] } as const;

/** Which of the two catalogue boxes on a snap or auto lock bottom this is, if it has another size than the one that was measured. */
export function isTuckBySize(params: BoxParams): keyof typeof SIZES | undefined {
    const id = params.autoLock105014 && params.options?.bottom === 'auto-lock' ? 105014 : params.snapLock102010 && params.options?.bottom === 'snap-lock' ? 102010 : undefined;
    if (!id || params.style !== 'reverse-tuck' || params.construction !== 'folding' || Object.entries(params.options ?? {}).some(([key, value]) => key !== 'bottom' && value)) return;
    const { L, W, D } = dims(params);
    const own = [L, W, D].every((v, i) => Math.abs(v - SIZES[id][i]) < 1e-6);
    return own ? undefined : id;
}

/** The front's lock tab: a fifth of the length up to 200 mm, a quarter from 250 mm on, 100 mm at most. */
const lockTab = (L: number) => Math.min(100, Math.round(L < 250 ? L / 5 : L / 4));

/** The auto lock's bottom and what the lid locks with, which 105014 has besides the sizes of `resolveFlaps`. */
export function autoLockSizes(params: BoxParams) {
    const { L, W, t } = dims(params);
    const gap = STEPS.run(t);
    const hook = Math.round(W * 0.6) / 2;
    const tab = lockTab(L);
    const reach = L < 250 ? 20 : L < 400 ? 25 : 30;
    const slotHeight = t <= 0.5 ? STEPS.drop(t) : 2 * t + 0.5;
    return {
        gap,
        hook,
        corner: Math.min(AUTO_LOCK.r, Math.round(hook / 3)),
        inset: insetStep(W),
        notch: diagonalStep(W) / Math.SQRT2 - gap / 2,
        tab,
        /** How far the tab stands above the front, and how far its cuts go down into it. */
        reach,
        root: reach - (t <= 0.5 ? t : t < 0.95 ? t + 0.15 : 2 * STEPS.joint(t)),
        slotWidth: tab + (t <= 0.5 ? t : t < 2.25 ? 1 : 1.5),
        slotHeight,
        slotRadius: Math.round((slotHeight / 4) * 10) / 10,
        thumb: Math.max(5, Math.min(20, Math.round(tab / 4))),
    };
}
