import bookHandle from '@/fixtures/dielines/book-box-with-handle-361030-board-range.json';
import flipTop from '@/fixtures/dielines/flip-top-luxury-rigid-box-360130-board-range.json';
import lotionBox from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-board-range.json';
import luxury from '@/fixtures/dielines/luxury-rigid-box-360151-board-range.json';
import squareDrawer from '@/fixtures/dielines/square-drawer-gift-box-36201102-board-range.json';
import { thicknessRange } from '@/lib/three/materials';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { fitRigidBoard } from './boardRange';
import { boardThickness, withBoard } from './boxKind';

const box = (style: string, [length, width, depth]: number[], unit: 'mm' | 'in' = 'mm') =>
    ({ style, construction: 'rigid', unit, length, width, depth, thickness: 2 }) as BoxParams;

describe.each([
    ['360130', 'rigid-flip-top-luxury', flipTop.boardRangeTop, [150, 190, 97], 3],
    ['360151', 'rigid-luxury-360151', luxury.boardRangeTop, [150, 190, 97], 3],
    ['36201102', 'rigid-square-drawer', squareDrawer.boardRangeTop, [150, 190, 60], 4],
    ['361030', 'rigid-book-handle', bookHandle.boardRangeTop, [150, 190, 97], 3],
    ['36101108', 'rigid-lotion-flip-top', lotionBox.boardRangeTop, [150, 190, 97], 3],
] as const)('Pacdora %s: the board range follows the size', (_id, style, rows, size, top) => {
    it.each(rows as number[][])('%d x %d x %d mm takes up to %d mm', (length, width, depth, top) => {
        expect(thicknessRange(box(style, [length, width, depth]), '')).toEqual({ min: 0.5, max: top, fixed: false });
    });

    it('brings a board too thick for a smaller size down to its top, and leaves the others', () => {
        const small = box(style, [...size]);
        const thick = { ...small, ...withBoard(small, 5, 'manufacture') };
        expect(boardThickness({ ...thick, ...fitRigidBoard(thick) })).toBe(top);
        expect(fitRigidBoard({ ...small, ...withBoard(small, 2, 'manufacture') })).toEqual({});
    });
});
