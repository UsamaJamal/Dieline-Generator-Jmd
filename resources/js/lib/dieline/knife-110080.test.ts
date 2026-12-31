import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-110080.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';

/** Pacdora 110080 (tuck-end round lock box) against its own drawings of 2026-12-30. It has no Details. */
const box = ([length, width, depth]: number[], thickness: number, more: Partial<BoxParams> = {}): BoxParams => ({
    style: 'tuck-round-lock', length, width, depth, thickness, unit: 'mm', construction: 'folding', flapSizes: { standard: true }, ...more,
});

describe('Pacdora 110080 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifeGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    }, 60_000);

    it('a design saved with its own flap sizes keeps them', () => {
        const flapSizes = { standard: true, roundLockGlue: 12, roundLockSide: 14, roundLockLidWall: 24, roundLockArch: 60, roundLockRise: 70, roundLockBottom: 30 };
        const sheet = generateDieline(box([230, 20, 310], 0.5, { flapSizes }));
        expect(sheet.overallSize.width).toBeCloseTo(12 + 230 + 20 + 230 + 14, 6);
        expect(sheet.overallSize.height).toBeCloseTo(70 + 60 + 24 + 310 + 30, 6);
    });
});
