import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-156004.json';
import type { BoxParams } from '@/types/design';
import { flapFields } from './flaps';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';

/** Pacdora 156004 (tuck end, snap lock) against its own answers of 2026-12-30: cut, crease and Details. */
const box = ([length, width, depth]: number[], thickness: number, more: Partial<BoxParams> = {}): BoxParams => ({
    style: 'tuck-snap-lock', length, width, depth, thickness, unit: 'mm', construction: 'folding',
    measuredEditorStock: thickness < 0.8 ? 'white-custom' : 'corrugated-custom', flapSizes: { standard: true }, ...more,
});

describe('Pacdora 156004 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const params = box(row.size, row.t);
        const gaps = knifeGaps(row, generateDieline(params));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const fields = flapFields(params);
        for (const [key, name] of [['snapLockGlue', 'N'], ['snapLockTuck', 'SL'], ['snapLockSide', 'L1'], ['snapLockTongue', 'F']] as const)
            [fields[key].value, fields[key].min, fields[key].max].forEach((value, i) => expect(Math.abs(value - row.details[name][i]!), `${name} ${i}`).toBeLessThan(0.011));
    });

    it('keeps the height within the width and the length, as Pacdora does', () => {
        expect(pacdoraFormSize(box([81.3, 102, 82], 0.5))).toEqual({ depth: 81.3 });
        expect(pacdoraFormSize(box([162.5, 51, 82], 0.5))).toEqual({ depth: 51 });
        expect(pacdoraFormSize(box([162.5, 102, 82], 0.5))).toEqual({});
    });

    it('a design saved with the older sizes keeps what they moved', () => {
        const height = (flapSizes: BoxParams['flapSizes']) => generateDieline(box([162.5, 102, 82], 0.5, { flapSizes })).overallSize.height;
        expect(height({ standard: true, tuck: 28 })).toBeCloseTo(height({ standard: true }), 6);
        expect(height({ standard: true, tuck: 20 })).toBeCloseTo(height({ standard: true }) - 8, 6);
        expect(height({ standard: true, snapLockTuck: 20 })).toBeCloseTo(height({ standard: true }) - 7, 6);
    });
});
