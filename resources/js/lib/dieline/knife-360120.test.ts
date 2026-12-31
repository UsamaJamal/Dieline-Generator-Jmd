import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-360120.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';

const box = ([length, width, depth]: number[], t: number) => ({
    style: 'rigid-shoulder', construction: 'rigid', unit: 'mm', length, width, depth, thickness: t, rigid: { boardThickness: t, turnIn: 30 }, rigidCoreProfile: 360120,
}) as BoxParams;

/** Pacdora 360120 (shoulder neck box) against its own drawings read on 2026-12-30: boards, wraps and liner, cut and crease. */
describe('Pacdora 360120 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifePieceGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.map((gap) => gap.part).sort()).toEqual(['base', 'base-board', 'liner', 'sleeve-a', 'sleeve-a-board']);
        for (const { part, cut, crease } of gaps) {
            expect.soft(cut, `${part} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${part} crease`).toBeLessThan(0.06);
        }
    });
});
