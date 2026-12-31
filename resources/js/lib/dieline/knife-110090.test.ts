import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-110090.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';

/**
 * Pacdora 110090 (tuck-end box with lid, heart tabs) against its own drawings of 2026-12-30. It has no Details.
 * Where Pacdora lowers the board itself (164 x 164 x 270 at 4.5 mm: drawn at 4 mm) it keeps some allowances of the board
 * it was asked for: drawnBoard.ts does the same.
 */
const box = ([length, width, depth]: number[], thickness: number, more: Partial<BoxParams> = {}): BoxParams => ({
    style: 'tuck-lid-110090', length, width, depth, thickness, unit: 'mm', construction: 'folding', flapSizes: { standard: true }, ...more,
});

describe('Pacdora 110090 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifeGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    }, 60_000);

    it('a design saved with its own flap sizes keeps them', () => {
        const sheet = generateDieline(box([164, 164, 270], 0.5, { flapSizes: { standard: true, lidFlap: 70, lidTab: 50, dust: 100, glue: 20 } }));
        expect(sheet.overallSize.width).toBeCloseTo(675.5, 6);
        expect(sheet.overallSize.height).toBeCloseTo(70 + 50 + 270 + 100, 6);
    });
});
