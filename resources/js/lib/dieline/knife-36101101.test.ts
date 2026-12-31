import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-36101101.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';

const box = ([length, width, depth]: number[], t: number) => ({
    style: 'rigid-flip-magnetic', construction: 'rigid', unit: 'mm', length, width, depth, thickness: t, rigidCoreProfile: 36101101,
    rigid: { boardThickness: t, turnIn: 30.3, lidClearance: 1.5, magnet: true },
}) as BoxParams;

/** Pacdora 36101101 (flip top square magnetic box) against its own drawings read on 2026-12-30: boards and papers, cut and crease. */
describe('Pacdora 36101101 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifePieceGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.map((gap) => gap.part).sort()).toEqual(['base', 'base-board', 'lid', 'lid-board', 'lid-liner', 'liner']);
        for (const { part, cut, crease } of gaps) {
            expect.soft(cut, `${part} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${part} crease`).toBeLessThan(0.06);
        }
    });
});
