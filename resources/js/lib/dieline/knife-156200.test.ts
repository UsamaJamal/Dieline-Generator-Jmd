import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-156200.json';
import type { BoxParams } from '@/types/design';
import { hasAuditProfile } from './audit25Sheet';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';

/** Pacdora 156200 (flip top box with handle) against its own drawings of 2026-12-30. Its Details offer no flap sizes. */
const box = ([length, width, depth]: number[], thickness: number): BoxParams => ({
    style: 'flip-top-handle', length, width, depth, thickness, unit: 'mm', construction: 'corrugated',
    measuredEditorStock: thickness < 0.8 ? 'white-custom' : 'corrugated-custom', flapSizes: { standard: true },
});

describe('Pacdora 156200 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifeGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    });

    it('keeps the height within the width, as Pacdora does', () => {
        expect(pacdoraFormSize(box([305, 50, 100.5], 1.5))).toEqual({ depth: 50 });
        expect(pacdoraFormSize(box([150, 166.8, 120.8], 1.5))).toEqual({});
    });

    it('shows its own drawing, not a saved sheet', () => expect(hasAuditProfile('flip-top-handle')).toBe(false));
});
