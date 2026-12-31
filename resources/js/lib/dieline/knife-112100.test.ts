import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-112100.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { favor112100Specs } from './styles/favor112100Rules';

/**
 * Pacdora 112100 (Barbie favor box) against its own answers of 2026-12-30: cut, crease and Details. Read at 97 sizes
 * and boards. Three of them (277.4 x 55.1 x 632.7, 162.4 x 40 x 567.8, 128.1 x 126.3 x 361.6) were asked for with an E or
 * B flute, which Pacdora greys on this box: it then draws 1 mm board with that flute's scores, as we do.
 */
describe('Pacdora 112100 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [L, W, D] = row.size;
        const gaps = knifeGaps(row, generateDieline({ style: 'barbie-favor-112100', length: L, width: W, depth: D, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const specs = favor112100Specs(L, W, row.t);
        for (const [key, name] of [['glue', 'G'], ['ring', 'RW'], ['top', 'W2'], ['notch', 'K1'], ['slot', 'X']] as const)
            specs[key].forEach((value, i) => expect.soft(Math.abs(value - row.details[name][i]!), `${name} ${i}: ${value} for ${row.details[name][i]}`).toBeLessThan(0.011));
    }, 60_000);
});
