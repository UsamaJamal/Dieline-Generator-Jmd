import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-36208001.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';

const box = ([length, width, depth]: number[], t: number) => ({
    style: 'rigid-half-center-open', construction: 'rigid', unit: 'mm', length, width, depth, thickness: t, rigid: { boardThickness: t, turnIn: 15 },
}) as BoxParams;

/** Pacdora 36208001 (luxury jewelry gift box) against its own drawings read on 2026-12-30: boards and wraps, cut and crease. */
describe('Pacdora 36208001 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifePieceGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.map((gap) => gap.part).sort()).toEqual(['base', 'base-board', 'bottom-board', 'connect-left', 'connect-right', 'lid', 'lid-board']);
        for (const { part, cut, crease } of gaps) {
            expect.soft(cut, `${part} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${part} crease`).toBeLessThan(0.06);
        }
    });

    it("keeps the other product's own drawing: a cut beside each notch where Pacdora creases", () => {
        const own = generateDieline(box([130, 100, 45], 2)), other = generateDieline({ ...box([130, 100, 45], 2), rigidCoreProfile: 36208001 } as BoxParams);
        expect(other.panels.map((panel) => panel.polygon)).toEqual(own.panels.map((panel) => panel.polygon));
        expect(other.cutPath).not.toBe(own.cutPath);
    });
});
