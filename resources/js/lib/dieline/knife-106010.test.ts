import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-106010.json';
import type { BoxParams } from '@/types/design';
import { asDrawn } from './drawnBoard';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';
import { backOpen106010Specs } from './styles/backOpen106010Flaps';

const DETAILS = {
    glue: 'G', tuck: 'C', tuckRadius: 'CR', tuckGap: 'CX', lock: 'E', lockOffset: 'Y1', lockNotch: 'Y2', lockRadius: 'CR1', dust: 'A', dustRadius: 'AR',
    dustGap: 'AX1', dustFoot: 'S', dustShoulderWidth: 'NX', dustShoulderHeight: 'NY', dustLidGap: 'AX', dustLidTop: 'AXX', dustLidFoot: 'AS', dustOffset: 'OF',
    autoHook: 'B1', autoRadius: 'BR1', autoTabGap: 'BX1', autoTabRadius: 'BR2', autoRelief: 'BX2',
} as const;

/**
 * Pacdora 106010 (back open box, auto lock bottom) against its own answers of 2026-12-30: cut, crease and Details. Read
 * at 123 sizes and boards. One is not matched and not in the fixture: 219.7 x 24.2 x 123.1 asked for with 3 mm board,
 * which Pacdora draws as 0.5 mm paper but with a dust flap 0.2 mm further in than on its own 0.5 mm paper.
 */
describe('Pacdora 106010 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [L, W, D] = row.size;
        const gaps = knifeGaps(row, generateDieline({ style: 'back-open-auto-lock', length: L, width: W, depth: D, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const specs = backOpen106010Specs(L, W, D, asDrawn({ style: 'back-open-auto-lock', length: L, width: W, depth: D, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams).thickness);
        for (const [key, name] of Object.entries(DETAILS) as [keyof typeof DETAILS, string][])
            specs[key].forEach((value, i) => expect.soft(Math.abs(value - row.details[name][i]!), `${name} ${i}: ${value} for ${row.details[name][i]}`).toBeLessThan(0.011));
    }, 60_000);

    it('gives the size Pacdora gives for one it does not take', () => {
        const size = (length: number, width: number, depth: number) => ({ length, width, depth, ...pacdoraFormSize({ style: 'back-open-auto-lock', length, width, depth }) });
        expect(size(84.4, 103, 161.6)).toEqual({ length: 84.4, width: 84.4, depth: 161.6 });
        expect(size(120.6, 60.6, 20)).toEqual({ length: 120.6, width: 60.6, depth: 40 });
        expect(size(20, 20, 20)).toEqual({ length: 20, width: 20, depth: 40 });
        expect(size(120.6, 60.6, 161.6)).toEqual({ length: 120.6, width: 60.6, depth: 161.6 });
    });
});
