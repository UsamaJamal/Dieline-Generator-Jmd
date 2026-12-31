import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-36018006.json';
import type { BoxParams } from '@/types/design';
import { catalogueMeasurement } from './catalogueMeasurements';
import { generateDieline } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';

const box = ([length, width, depth]: number[], t: number) => ({
    style: 'rigid-vslot-frame', construction: 'rigid', unit: 'mm', length, width, depth, thickness: t, rigid: { boardThickness: t, turnIn: 15 },
}) as BoxParams;

/** Pacdora 36018006 (square jewelry box) against its own drawings read on 2026-12-30: boards and wraps, cut and crease. */
describe('Pacdora 36018006 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifePieceGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.map((gap) => gap.part).sort()).toEqual(['base', 'base-board', 'lid', 'lid-board', 'sleeve-a', 'sleeve-a-board', 'sleeve-b', 'sleeve-b-board']);
        for (const { part, cut, crease } of gaps) {
            expect.soft(cut, `${part} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${part} crease`).toBeLessThan(0.06);
        }
    });

    it('opens on 1.5 mm board as on Pacdora, though the product is stored with 1 mm', () => {
        const opened = catalogueMeasurement(box([55, 55, 27], 1), 'square-jewelry-box');
        expect(opened?.params).toMatchObject({ thickness: 1.5, rigid: { boardThickness: 1.5, turnIn: 15 } });
    });
});
