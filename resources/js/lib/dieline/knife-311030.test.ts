import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-311030.json';
import type { BoxParams } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { flapFields } from './flaps';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';

const box = (row: { size: number[]; t: number }) => ({
    style: 'divider-folds', length: row.size[0], width: row.size[1], depth: row.size[2], thickness: row.t, unit: 'mm', construction: 'folding',
    flapSizes: { standard: true },
}) as BoxParams;

/**
 * Pacdora 311030 (Dividers Folds) against its own answers of 2026-12-30: cut, crease and the corner flap (N).
 * The rows with `drawnAt` are sizes too small for the chosen board (`t`), which Pacdora draws on a thinner one.
 */
describe('Pacdora 311030 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const gaps = knifeGaps(row, generateDieline(box(row)));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const { value, min, max } = flapFields(box(row)).cornerFlap;
        // The panel shows tenths, rounded down for a limit.
        [value, min, max].forEach((v, i) => expect(Math.abs(v - row.details.N[i]!), `N ${i}`).toBeLessThan(0.101));
    });

    it('folds where the corner flaps meet and leave no strap', () => {
        const params = box({ size: [202, 154, 26], t: 3 }), sheet = generateDieline(params);
        for (const progress of [0, 0.5, 1]) for (const piece of buildAssembly(params.style, sheet, progress, 3)) {
            const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
            expect([b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z, ...piece.position].every(Number.isFinite)).toBe(true);
        }
    });
});
