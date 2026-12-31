import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-151040.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';
import { magnetFlipTop151040Specs } from './styles/magnet-flip-top-151040';

/** Pacdora 151040 (magnet flip top) against its own answers of 2026-12-30: cut, crease, Details and the size its form keeps. */
describe('Pacdora 151040 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const params = {
            style: 'magnet-flip-top-151040', length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding', flapSizes: { standard: true },
        } as BoxParams;
        const gaps = knifeGaps(row, generateDieline(params));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const specs = magnetFlipTop151040Specs(length, width, depth, row.t);
        for (const [key, name] of [['earStep', 'X'], ['earShelf', 'Y'], ['earR', 'R1'], ['notchR', 'R2'], ['notchDepth', 'R3'], ['flapR', 'TR']] as const)
            expect(Math.abs(specs[key] - row.details[name][0]!), name).toBeLessThan(0.011);
    });

    it.each([
        [[200.6, 100.9, 50.5], [200.6, 100.9, 50.45]], [[100.3, 100.9, 50.5], [100.3, 100.3, 50.15]], [[20, 20, 20], [40, 20, 10]],
        [[20, 100.9, 50.5], [40, 40, 20]], [[200.6, 201.8, 50.5], [200.6, 200.6, 50.5]], [[70.3, 74.9, 68.5], [70.3, 70.3, 35.15]],
        [[293.2, 157.6, 62.4], [293.2, 157.6, 62.4]],
    ])('takes %j as %j', (asked, got) => {
        const typed = { style: 'magnet-flip-top-151040', length: asked[0], width: asked[1], depth: asked[2] } as BoxParams;
        const { length, width, depth } = { ...typed, ...pacdoraFormSize(typed) };
        expect([length, width, depth]).toEqual(got);
    });
});
