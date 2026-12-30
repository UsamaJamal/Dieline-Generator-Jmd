import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-310330.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';

/**
 * Pacdora 310330 (monolithic insert) against its own answers of 2026-12-30: cut and crease.
 * Not here, and not matched: the drawings of a size whose board Pacdora lowered on its own.
 */
describe('Pacdora 310330 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const gaps = knifeGaps(row, generateDieline({
            style: 'divider-monolithic', length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding', flapSizes: { standard: true },
        } as BoxParams));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    });
});
