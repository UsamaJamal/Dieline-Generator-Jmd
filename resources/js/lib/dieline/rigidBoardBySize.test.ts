import rows from '@/fixtures/dielines/rigid-board-range-by-size.json';
import { thicknessRange } from '@/lib/three/materials';
import type { BoxParams, BoxStyle } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { fitRigidBoard, rigidBoardRange } from './boardRange';
import { boardThickness, withBoard } from './boxKind';
import { thicknessOnly } from './rigidFields';

const box = (style: string, [length, width, depth]: number[], unit: 'mm' | 'in' = 'mm') =>
    ({ style: style as BoxStyle, construction: 'rigid', unit, length, width, depth, thickness: 2 }) as BoxParams;

describe.each([
    ['361010', 'rigid-jewelry'],
    ['362010', 'rigid-jewelry-drawer'],
    ['36018004', 'rigid-jewelry-gift'],
    ['360110', 'rigid-flip-magnetic'],
    ['360011', 'rigid-lined-lid'],
] as const)('Pacdora %s: only a thickness to set, its range by the size', (id, style) => {
    it.each(rows[id])('%d x %d x %d mm takes up to %d mm', (length, width, depth, top) => {
        expect(thicknessRange(box(style, [length, width, depth]), '')).toEqual({ min: 0.5, max: top, fixed: false });
    });

    it('asks for nothing else, and brings a board too thick for a smaller size down to its top', () => {
        const small = box(style, [150, 110, 60]);
        expect(thicknessOnly(small)).toBe(true);
        const thick = { ...small, ...withBoard(small, 5) };
        expect(boardThickness({ ...thick, ...fitRigidBoard(thick) })).toBe(3);
        expect(fitRigidBoard({ ...small, ...withBoard(small, 2) })).toEqual({});
    });
});

it('gives a rigid box nobody has listed the same treatment', () => {
    const next = box('rigid-not-made-yet', [160, 104, 42]);
    expect(thicknessOnly(next)).toBe(true);
    expect(rigidBoardRange(next)).toEqual({ min: 0.5, max: 3 });
    expect(rigidBoardRange({ ...next, length: 161 })).toEqual({ min: 0.5, max: 4 });
});

it.each(['rigid-lid-base', 'rigid-drawer', 'rigid-magnetic', 'rigid-book', 'rigid-magnetic-gift', 'gift-sleeve'])('leaves %s with its own fields', (style) => {
    expect(thicknessOnly(box(style, [180, 100, 40]))).toBe(false);
    expect(rigidBoardRange(box(style, [180, 100, 40]))).toBeNull();
});
