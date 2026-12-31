import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-360210.json';
import type { BoxParams, DesignPartKey, DielineResult } from '@/types/design';
import { generateDieline } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';
import { rigidOuterDimensions } from './rigidOuter';

/** Our two board parts each hold a strip and its end board, two sheets at Pacdora: give the end boards a part of their own. */
const endBoardsApart = (result: DielineResult): DielineResult => ({
    ...result,
    panels: result.panels.map((panel) => (panel.id.endsWith('-board-end') ? { ...panel, part: panel.id as DesignPartKey } : panel)),
});

/** Pacdora 360210 (long sleeve gift drawer box) against its own drawings read on 2026-12-30: boards and wraps. */
describe('Pacdora 360210 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const params = {
            style: 'long-sleeve-drawer', construction: 'rigid', unit: 'mm', length, width, depth, thickness: row.t,
            rigid: { boardThickness: row.t, turnIn: 30, lidClearance: 1 },
        } as BoxParams;
        const gaps = knifePieceGaps(row, endBoardsApart(generateDieline(params)));
        expect(gaps.map((gap) => gap.part).sort()).toEqual(['drawer', 'drawer-board', 'drawer-board-end', 'sleeve', 'sleeve-board', 'sleeve-board-end']);
        for (const { part, cut, crease } of gaps) {
            expect.soft(cut, `${part} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${part} crease`).toBeLessThan(0.06);
        }
        const outer = rigidOuterDimensions(params)!;
        [outer.length, outer.width, outer.depth].forEach((value, i) => expect(value).toBeCloseTo(row.outside[i], 2));
    });
});
