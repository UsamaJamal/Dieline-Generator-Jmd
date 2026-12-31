import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-157080.json';
import type { BoxParams } from '@/types/design';
import { hasAuditProfile } from './audit25Sheet';
import { extractPart, generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';

/** Pacdora 157080 (packaging renovate box: blank and sleeve) against its own drawings of 2026-12-30. It has no Details. */
const box = ([length, width, depth]: number[], thickness: number, more: Partial<BoxParams> = {}): BoxParams => ({
    style: 'flip-top-renovate', length, width, depth, thickness, unit: 'mm', construction: 'folding', flapSizes: { standard: true }, ...more,
});

describe('Pacdora 157080 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifeGaps(row, generateDieline(box(row.size, row.t)));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    }, 60_000);

    it('is never wider than long, as in Pacdora', () => {
        expect(pacdoraFormSize(box([150, 180, 60], 0.5))).toEqual({ width: 150 });
        expect(pacdoraFormSize(box([150, 150, 60], 0.5))).toEqual({});
    });

    it('shows its own drawing, not a saved sheet', () => expect(hasAuditProfile('flip-top-renovate')).toBe(false));

    it('each piece alone is the same drawing as on the sheet', () => {
        const sheet = generateDieline(box([150, 60, 60], 0.5));
        const [blank, sleeve] = ['tray', 'sleeve'].map((part) => extractPart(sheet, part));
        expect(blank.creasePaths.length + sleeve.creasePaths.length).toBe(sheet.creasePaths.length);
        expect(sleeve.overallSize).toEqual({ width: 90, height: 261.5 });
        expect(blank.overallSize.width + sleeve.overallSize.width + 6).toBeCloseTo(sheet.overallSize.width, 6);
    });

    it('a design saved with its own flap sizes keeps them', () => {
        const flapSizes = { standard: true, renovateWing: 60, renovateLid: 80, renovateTip: 20, renovateSleeve: 100, renovateGlue: 15, partGap: 12 };
        const sheet = generateDieline(box([150, 60, 60], 0.5, { flapSizes }));
        expect(sheet.overallSize.width).toBeCloseTo(100 + 12 + 60 + 150 + 60, 6);
        const lid = sheet.panels.find((p) => p.id === 'lid')!.polygon.map((p) => p.y);
        expect(Math.max(...lid) - Math.min(...lid)).toBeCloseTo(80, 6);
    });
});
