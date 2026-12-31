import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-150120.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { sleeve150120Specs } from './styles/sleeve150120';

/**
 * Pacdora 150120 (sleeve box with a tuck front) against its own answers of 2026-12-30, in both products that draw it:
 * cut, crease and Details. Read at 142 sizes and boards; the rows here are the board steps, the ends and random sizes.
 */
const rows = (reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const);

describe.each(['sleeve-tuck-front', 'sleeve-mailer'] as const)('Pacdora 150120 against its own drawings: %s', (style) => {
    it.each(rows)('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const gaps = knifeGaps(row, generateDieline({ style, length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    }, 60_000);
});

it.each(rows)('shows the Details of 150120 at %s', (_name, row) => {
    const [L, W, D] = row.size;
    const specs = sleeve150120Specs(L, W, D, row.t);
    for (const [key, name] of [['corner', 'N'], ['lock', 'SW'], ['inner', 'DC'], ['lidSide', 'M'], ['frontSide', 'TRH'], ['band', 'LX'], ['glue', 'G']] as const)
        if (row.details[name]) specs[key].forEach((value, i) => expect.soft(Math.abs(value - row.details[name][i]!), `${name} ${i}: ${value} for ${row.details[name][i]}`).toBeLessThan(name === 'LX' ? 0.11 : 0.02));
});
