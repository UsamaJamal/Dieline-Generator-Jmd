import type { BoxParams } from '../../types/design';

/**
 * Two Pacdora families were built under the one style key 'rigid-flip-magnetic', and saved designs carry it:
 * the flap boxes 36101109 / 36012001 / 36101101 (styles/rigid-flip-magnetic.ts) and the pointed-flap gift box
 * 360110 (styles/rigid-flip-magnetic-360110.ts). Every design of the first family is saved with its flap's magnet
 * or a profile; 360110's only ever holds its board and its turn-in.
 */
export const isFlipMagnetic360110 = (params: Pick<BoxParams, 'style' | 'rigidCoreProfile' | 'rigid'>): boolean =>
    params.style === 'rigid-flip-magnetic' && !params.rigidCoreProfile
    && !params.rigid?.magnet && params.rigid?.lidDepth === undefined && params.rigid?.lidClearance === undefined;
