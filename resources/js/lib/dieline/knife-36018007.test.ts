import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-36018007.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';
import { rigidOuterDimensions } from './rigidOuter';
import { buildAssembly } from '../three/assembly';

/** Pacdora 36018007 (deep square perfume box) against its own drawings read on 2026-12-30: boards and wraps, cut and crease. */
describe('Pacdora 36018007 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const params = {
            style: 'rigid-shoulder', rigidCoreProfile: 36018007, construction: 'rigid', unit: 'mm', length, width, depth, thickness: row.t,
            rigid: { boardThickness: row.t, turnIn: 20, lidDepth: 25, shoulderHeight: 23 },
        } as BoxParams;
        const gaps = knifePieceGaps(row, generateDieline(params));
        expect(gaps.map((gap) => gap.part).sort()).toEqual(['base', 'base-board', 'lid', 'lid-board', 'sleeve-a', 'sleeve-a-board', 'sleeve-b', 'sleeve-b-board']);
        for (const { part, cut, crease } of gaps) {
            expect.soft(cut, `${part} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${part} crease`).toBeLessThan(0.06);
        }
        const outer = rigidOuterDimensions(params)!;
        [outer.length, outer.width, outer.depth].forEach((value, i) => expect(value).toBeCloseTo(row.outside[i], 2));
    });

    it('still folds up on a deep box, where the lid is deeper and the frame joint has four fingers', () => {
        const result = generateDieline({
            style: 'rigid-shoulder', rigidCoreProfile: 36018007, construction: 'rigid', unit: 'mm', length: 230, width: 220, depth: 120, thickness: 2,
            rigid: { boardThickness: 2, turnIn: 20, lidDepth: 25, shoulderHeight: 23 },
        } as BoxParams);
        for (const progress of [0, 0.5, 1]) expect(buildAssembly('rigid-shoulder', result, progress, 2).map((piece) => piece.key)).toEqual(['base', 'sleeve-a', 'sleeve-b', 'lid']);
    });
});
