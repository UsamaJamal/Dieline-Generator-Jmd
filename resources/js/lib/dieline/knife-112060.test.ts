import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-112060.json';
import type { BoxParams } from '@/types/design';
import { flapFields } from './flaps';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';

const box = (length: number, width: number, depth: number, thickness: number): BoxParams => ({ style: 'christmas-heart-112060', length, width, depth, thickness, unit: 'mm', construction: 'folding' });

/**
 * Pacdora 112060 (Christmas fruit gift box) against its own answers of 2026-12-30: cut and crease (it shows no Details).
 * Read at 134 sizes and boards, all matched. 47.5 x 116.8 x 188.5 asked for in 1.5 mm E flute is drawn with 1 mm
 * board but the corner cuts of 1.5 mm (drawnBoard.ts). Its curves are kept in four pieces each.
 */
describe('Pacdora 112060 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [L, W, D] = row.size;
        const gaps = knifeGaps(row, generateDieline(box(L, W, D, row.t)));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    }, 60_000);

    it('takes a length from 40, as Pacdora does', () => {
        expect(pacdoraFormSize(box(20, 120, 120, 0.5))).toEqual({ length: 40 });
        expect(pacdoraFormSize(box(40, 20, 20, 0.5))).toEqual({});
    });

    it('draws its own flaps within the editor bounds at every size read', () => {
        for (const row of reference.rows) {
            const [L, W, D] = row.size;
            for (const [key, field] of Object.entries(flapFields(box(L, W, D, row.t)))) {
                expect(field.value, `${row.size} ${key}`).toBeGreaterThanOrEqual(field.min);
                expect(field.value, `${row.size} ${key}`).toBeLessThanOrEqual(field.max);
            }
        }
    });
});
