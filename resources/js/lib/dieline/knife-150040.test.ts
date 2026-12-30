import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-150040.json';
import type { BoxParams, FlapKey } from '@/types/design';
import { flapFields } from './flaps';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';

const fields: Record<string, FlapKey> = {
    N: 'mailerCorner', NX: 'mailerCornerSetback', NY: 'dustShoulderHeight', R: 'mailerCornerRadius', R1: 'relief', GR: 'tuckRadius',
    DC: 'mailerInner', D2: 'innerBody', SX: 'mailerInnerSetback', K: 'mailerLockCount', SW: 'slotLength', SP: 'mailerSlotPitch',
    SW1: 'lidTabWidth', SD: 'foldOffset', CR: 'slotRadius',
};

/**
 * Pacdora 150040 (FEFCO 0421) against its own answers of 2026-12-30: cut, crease and Details.
 * Not here, and not matched: the drawings of a size whose board Pacdora lowered on its own.
 */
describe('Pacdora 150040 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const params = {
            style: 'fefco-0421', length, width, depth, thickness: row.t, unit: 'mm', construction: 'corrugated', flapSizes: { standard: true },
        } as BoxParams;
        const gaps = knifeGaps(row, generateDieline(params));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const ours = flapFields(params);
        for (const [code, [value, min, max]] of Object.entries(row.details)) {
            const field = ours[fields[code]];
            expect(field, code).toBeDefined();
            // The panel shows tenths.
            expect(Math.abs(field.value - value!), code).toBeLessThan(0.051);
            expect(Math.abs(field.max - max!), `${code} max`).toBeLessThan(0.051);
            // At 0.4 and 0.42 mm Pacdora's least end setback (0.5) is over the 0.4 it draws; ours is what it draws.
            if (code !== 'SX' || min! <= value!) expect(Math.abs(field.min - min!), `${code} min`).toBeLessThan(0.051);
        }
    });

    it('still reads the flap sizes of designs saved before those fields', () => {
        const box = { style: 'fefco-0421', length: 310, width: 203.5, depth: 62, thickness: 1.5, unit: 'mm', construction: 'corrugated' } as BoxParams;
        const at = (flapSizes: BoxParams['flapSizes']) => generateDieline({ ...box, flapSizes });
        expect(at({ cornerFlap: 60 }).cutPath).toBe(at({ mailerCorner: 63 }).cutPath);
        expect(at({ tab: 4.5 }).cutPath).toBe(at({ mailerInner: 64.25 }).cutPath);
        expect(at({ slotWidth: 2.5 }).cutPath).not.toBe(at({}).cutPath);
    });
});
