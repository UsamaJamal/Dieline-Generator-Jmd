import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-150083.json';
import type { BoxParams } from '@/types/design';
import { flapFields } from './flaps';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';

/** Pacdora 150083 (flip top rectangle) against its own answers of 2026-12-30: cut, crease and Details. */
const box = ([length, width, depth]: number[], thickness: number, more: Partial<BoxParams> = {}): BoxParams => ({
    style: 'flip-top-rectangle-150083', length, width, depth, thickness, unit: 'mm', construction: 'folding',
    measuredEditorStock: thickness < 0.8 ? 'white-custom' : 'corrugated-custom', flapSizes: { standard: true }, ...more,
});
const DETAILS = [['lidFlap', 'D1'], ['tuck', 'D1'], ['wing', 'F'], ['gussetCrease', 'X'], ['cornerRadius', 'XR'], ['innerWall', 'D2'], ['lockLength', 'SW']] as const;

describe('Pacdora 150083 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const params = box(row.size, row.t);
        const gaps = knifeGaps(row, generateDieline(params));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const fields = flapFields(params);
        for (const [key, name] of DETAILS)
            // One decimal is shown: Pacdora gives 13.44 and 26.25.
            [fields[key].value, fields[key].min, fields[key].max].forEach((value, i) => expect(Math.abs(value - row.details[name][i]!), `${name} ${i}`).toBeLessThan(0.051));
    });

    it('draws a board over 1 mm as 1 mm, as Pacdora does', () => {
        expect(generateDieline(box([150, 150, 80], 1.2)).cutPath).toBe(generateDieline(box([150, 150, 80], 1)).cutPath);
    });

    it('a design saved with the older sizes keeps what they moved', () => {
        const saved = generateDieline(box([150, 150, 80], 0.5, { flapSizes: { standard: true, cornerFlap: 30, slotLength: 50 } }));
        const pleat = saved.panels.find((p) => p.id === 'gusset-front-left')!.creases![0];
        expect(Math.abs(pleat.b.x - pleat.a.x)).toBeCloseTo(30, 6);
        const [gap] = saved.panels.find((p) => p.id === 'lid-side-left')!.hingeGaps!;
        expect(Math.abs(gap.b.y - gap.a.y)).toBeCloseTo(54, 6);
    });
});
