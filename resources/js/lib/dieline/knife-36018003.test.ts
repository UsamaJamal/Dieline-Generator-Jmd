import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-36018003.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';
import { rigidOuterDimensions } from './rigidOuter';

/** Pacdora 36018003 (jewelry luxury gift box) against its own drawings read on 2026-12-30: boards and wraps, cut and crease. */
describe('Pacdora 36018003 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const params = {
            style: 'rigid-vslot-frame', rigidCoreProfile: 36018003, construction: 'rigid', unit: 'mm', length, width, depth, thickness: row.t,
            rigid: { boardThickness: row.t },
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
});
