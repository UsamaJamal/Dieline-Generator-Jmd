import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { thicknessRange } from '../three/materials';
import { fitRigidBoard } from './boardRange';

const box = (style: string, rigidCoreProfile: number | undefined, length: number, width: number, depth: number, board = 2) =>
    ({ style, rigidCoreProfile, construction: 'rigid', unit: 'mm', length, width, depth, thickness: board, rigid: { boardThickness: board, turnIn: 30.3 } }) as BoxParams;

/** "Custom thickness" of the rigid boxes of `rigidTemplateId`: the range known at each one's own size, and what a smaller size does. */
describe('custom thickness of the rigid templates', () => {
    it.each([
        ['36018006', box('rigid-vslot-frame', undefined, 55, 55, 27, 1.5), 1.5],
        ['36018003', box('rigid-vslot-frame', 36018003, 100, 100, 30), 3],
        ['36010101', box('rigid-book', 36010101, 110, 110, 50), 3],
        ['36101109', { ...box('rigid-flip-magnetic', undefined, 184, 130, 40.15), rigid: { boardThickness: 2, turnIn: 30.3, lidDepth: 44.65 } } as BoxParams, 3],
        ['36201105', box('rigid-drawer', 36201105, 170, 130, 35), 4],
        ['36012001', box('rigid-flip-magnetic', 36012001, 180, 180, 180), 4],
        ['36601009', box('lotion-lid-36601009', undefined, 180, 100, 40), 4],
        ['36601008', box('rigid-lid-base', 36601008, 180, 120, 55), 4],
        ['36011001', box('rigid-open-gift', undefined, 184, 104, 42), 4],
        ['36021001', box('drawer-gift-36021001', undefined, 185, 133, 100), 4],
        ['36101101', box('rigid-flip-magnetic', 36101101, 200, 200, 100), 4],
        ['360210', box('long-sleeve-drawer', undefined, 304, 84, 84), 4],
        ['36010102', box('rigid-book', 36010102, 215, 215, 90), 5],
        ['36018007', box('rigid-shoulder', 36018007, 230, 220, 60), 5],
        ['36201104', box('rigid-drawer', 36201104, 240, 166, 80), 5],
        ['360120', box('rigid-shoulder', 360120, 304.3, 204.3, 102.15), 5],
    ])('%s takes 0.5 mm to its known top at its own size', (_id, params, max) => {
        expect(thicknessRange(params, 'board')).toEqual({ min: 0.5, max, fixed: false });
    });

    it('brings a board down that a smaller size does not take, and leaves one that fits', () => {
        expect(fitRigidBoard(box('rigid-lid-base', 36601008, 50, 50, 30, 2))).toMatchObject({ thickness: 1, rigid: { boardThickness: 1 } });
        expect(fitRigidBoard(box('rigid-lid-base', 36601008, 180, 120, 55, 2))).toEqual({});
    });
});
