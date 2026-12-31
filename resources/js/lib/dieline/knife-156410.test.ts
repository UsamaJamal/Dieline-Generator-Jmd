import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-156410.json';
import type { BoxParams } from '@/types/design';
import { hasAuditProfile } from './audit25Sheet';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';

/**
 * Pacdora 156410 (flip top, interlocking buckles) against its own drawings of 2026-12-30. It has no Details.
 * Where Pacdora lowers the board itself (60 mm long at 1.5 mm: drawn at 1 mm) it keeps some allowances of the board it
 * was asked for: drawnBoard.ts does the same.
 */
const box = ([length, width, depth]: number[], thickness: number, more: Partial<BoxParams> = {}): BoxParams => ({
    style: 'buckle-lock-mailer', length, width, depth, thickness, unit: 'mm', construction: 'corrugated', flapSizes: { standard: true }, ...more,
});

describe('Pacdora 156410 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifeGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    }, 60_000);

    it('keeps the height within the width and the length, as Pacdora does', () => {
        expect(pacdoraFormSize(box([75, 132, 82], 1.5))).toEqual({ depth: 75 });
        expect(pacdoraFormSize(box([150, 66, 82], 1.5))).toEqual({ depth: 66 });
        expect(pacdoraFormSize(box([150, 132, 82], 1.5))).toEqual({});
    });

    it('shows its own drawing, not a saved sheet', () => expect(hasAuditProfile('buckle-lock-mailer')).toBe(false));

    it('a design saved with its own flap sizes keeps them', () => {
        const sheet = generateDieline(box([150, 132, 82], 1.5, { flapSizes: { standard: true, wing: 70, tuck: 28 } }));
        expect(sheet.overallSize.width).toBeCloseTo(495 - 2 * 10.5, 6);
        expect(sheet.overallSize.height).toBeCloseTo(539 - 4, 6);
    });
});
