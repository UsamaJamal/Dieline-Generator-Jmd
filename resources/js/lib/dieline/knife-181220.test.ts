import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-181220.json';
import type { BoxParams } from '@/types/design';
import { resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { polygonal181220Piece } from './styles/polygonal-lid-181220';

/** Pacdora 181220 (polygonal lid and base, 5 sides) against its own answers of 2026-12-30: cut, crease and Details. */
describe('Pacdora 181220 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [L, , D] = row.size;
        const t = Math.min(row.t, 1); // the thickest board Pacdora draws it in
        const params = { style: 'polygonal-lid-181220', length: L, width: L, depth: D, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams;
        const gaps = knifeGaps(row, generateDieline(params));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const { lidDepth, telescopeFit } = resolveFlaps({ ...params, thickness: t });
        expect(lidDepth, 'D1').toBeCloseTo(row.details.D1[0]!, 2);
        expect(L + telescopeFit, 'L2').toBeCloseTo(row.details.L2[0]!, 2);
        const base = polygonal181220Piece(L, D, 5, t), lid = polygonal181220Piece(L + telescopeFit, lidDepth, 5, t);
        for (const [limits, name] of [[base.flap, 'A'], [base.glue, 'G'], [base.glueAngle, 'GT'], [lid.flap, 'A1'], [lid.glueAngle, 'GT1']] as const)
            limits.forEach((value, i) => expect(Math.abs(value - row.details[name][i]!), `${name} ${i}`).toBeLessThan(0.011));
        // Pacdora holds the lid's glue flap to the base's limit.
        expect(lid.glue[0], 'G1').toBeCloseTo(row.details.G1[0]!, 2);
    });
});
