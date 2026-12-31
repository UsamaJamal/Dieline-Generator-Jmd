import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-161013.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { doubleEars161013Insets, doubleEars161013Specs } from './styles/double-ears-lid-base';

/** Pacdora 161013 (double ears lid and base) against its own answers of 2026-12-30: cut, crease and Details. */
describe('Pacdora 161013 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const gaps = knifeGaps(row, generateDieline({ style: 'double-ears-lid-base', length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const specs = doubleEars161013Specs(length, width, depth, Math.min(row.t, 0.8));
        for (const [key, name] of [['ear', 'W1'], ['lidEar', 'TW1'], ['round', 'WR'], ['lidRound', 'TWR'], ['tip', 'C'], ['lidTip', 'TC']] as const)
            specs[key].forEach((value, i) => {
                // On a small floor Pacdora's minimum stands above its own value and maximum; our field stops at those.
                const theirs = Math.min(row.details[name][i]!, row.details[name][2]!);
                expect.soft(Math.abs(value - theirs), `${name} ${i}: ${value} for ${theirs}`).toBeLessThan(0.011);
            });
        const insets = doubleEars161013Insets(width, Math.min(row.t, 0.8));
        expect(insets.ear, 'OF2').toBeCloseTo(row.details.OF2[0]!, 2);
        expect(insets.tip, 'X').toBeCloseTo(row.details.X[0]!, 2);
    }, 60_000);
});
