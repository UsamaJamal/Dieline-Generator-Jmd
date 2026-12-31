import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-111100.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { rhombus111100Specs } from './styles/rhombus-lid-base-111100';

/** Pacdora 111100 (rhombus lid and base) against its own answers of 2026-12-30: cut, crease and Details. */
describe('Pacdora 111100 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [L, , D] = row.size;
        const gaps = knifeGaps(row, generateDieline({
            style: 'rhombus-lid-base-111100', length: L, width: L, depth: D, thickness: row.t, unit: 'mm', construction: 'folding', flapSizes: { standard: true },
        } as BoxParams));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const specs = rhombus111100Specs(L, D, Math.min(row.t, 1));
        for (const [key, name] of [['glue', 'G'], ['lidGlue', 'G1'], ['dust', 'F'], ['lidHeight', 'D1']] as const)
            specs[key].forEach((value, i) => expect(Math.abs(value - row.details[name][i]!), `${name} ${i}`).toBeLessThan(0.011));
    });
});
