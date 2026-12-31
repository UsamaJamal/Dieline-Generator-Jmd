import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-36201105.json';
import type { BoxParams } from '@/types/design';
import { generateDieline, validateParams } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';
import { rigidOuterDimensions } from './rigidOuter';

/** Pacdora 36201105 (sleeve drawer perfume box) against its own Manufacture drawings read on 2026-12-30: boards, wraps and liner, cut and crease. */
describe('Pacdora 36201105 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const params = {
            style: 'rigid-drawer', rigidCoreProfile: 36201105, construction: 'rigid', unit: 'mm', length, width, depth, thickness: row.t,
            rigid: { boardThickness: row.t, turnIn: 20, lidClearance: 1.5 },
        } as BoxParams;
        // 20 mm deep boxes were refused before: the stored turn-in is not this box's.
        expect(validateParams(params)).toEqual([]);
        const gaps = knifePieceGaps(row, generateDieline(params));
        expect(gaps.map((gap) => gap.part).sort()).toEqual(['drawer', 'drawer-board', 'liner', 'sleeve', 'sleeve-board']);
        for (const { part, cut, crease } of gaps) {
            expect.soft(cut, `${part} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${part} crease`).toBeLessThan(0.06);
        }
        const outer = rigidOuterDimensions(params)!;
        [outer.length, outer.width, outer.depth].forEach((value, i) => expect(value).toBeCloseTo(row.outside[i], 2));
    });
});
