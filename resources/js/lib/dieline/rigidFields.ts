import type { BoxParams, BoxStyle } from '@/types/design';
import { boxKind } from './boxKind';
import { isFlipMagnetic360110 } from './flipMagnetic';

/**
 * Rigid boxes that keep the editor's own fields: a chipboard and a wrap paper to choose, turn-in, lid depth, clearance.
 * They were here before `thicknessOnly`, or belong to templates checked separately.
 */
const OWN_FIELDS: readonly BoxStyle[] = [
    'drawer-gift-36021001', 'long-sleeve-drawer', 'lotion-lid-36601009', 'rigid-book', 'rigid-box-with-lid', 'rigid-double-door',
    'rigid-double-door-open', 'rigid-drawer', 'rigid-flip-top-luxury', 'rigid-half-center-open', 'rigid-lid-base', 'rigid-luxury-360090',
    'rigid-luxury-360151', 'rigid-magnetic', 'rigid-magnetic-gift', 'rigid-open-gift', 'rigid-shoulder', 'rigid-tube', 'rigid-vslot-frame',
    'gift-sleeve', // 36201107, built rigid on a folding style
];

/**
 * Whether the editor asks for nothing but the "Custom thickness" of a rigid box's board, as Pacdora does on each of them.
 * That is the rule for every rigid box not named above, so a new one needs nothing done for it.
 */
export const thicknessOnly = (params: BoxParams): boolean =>
    boxKind(params) === 'rigid' && !OWN_FIELDS.includes(params.style) && (params.style !== 'rigid-flip-magnetic' || isFlipMagnetic360110(params));
