import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-163020.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';

/** Pacdora 163020 (flower-type box with lid) against its own answers of 2026-12-30. It has no Details. */
const rows = (reference.rows as unknown as (KnifeRow & { asked?: number[] })[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const);

describe('Pacdora 163020 against its own drawings', () => {
    it.each(rows)('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const gaps = knifeGaps(row, generateDieline({ style: 'flower-lid-base', length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    }, 60_000);

    it.each(rows.filter(([, row]) => row.asked))('takes a typed size as Pacdora does: %s', (_name, row) => {
        const [length, width, depth] = row.asked!;
        const typed = { style: 'flower-lid-base' as const, length, width, depth };
        const form = { ...typed, ...pacdoraFormSize(typed) };
        [form.length, form.width, form.depth].forEach((value, i) => expect(value).toBeCloseTo(row.size[i], 2));
    });
});
