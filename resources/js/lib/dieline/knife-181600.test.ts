import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-181600.json';
import type { BoxParams, FlapKey } from '@/types/design';
import { flapFields } from './flaps';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';

const fields: Record<string, FlapKey> = {
    L1: 'treeNeck', L2: 'treeL2', W1: 'treeW1', G: 'glue', GT: 'glueAngle', TD: 'lidDepth', GT1: 'treeLidGlueAngle', G1: 'treeSlopeFlap1', G2: 'treeSlopeFlap2',
};

/** Pacdora 181600 (tree-shaped holiday box) against its own answers of 2026-12-30: cut, crease and Details. */
describe('Pacdora 181600 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const params = {
            style: 'tree-holiday', length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding', flapSizes: { standard: true },
        } as BoxParams;
        const gaps = knifeGaps(row, generateDieline(params));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
        const ours = flapFields(params);
        for (const [code, theirs] of Object.entries(row.details)) {
            const { value, min, max } = ours[fields[code]];
            // The panel shows tenths, rounded down for a limit.
            [value, min, max].forEach((v, i) => expect(Math.abs(v - theirs[i]!), `${code} ${i}`).toBeLessThan(0.101));
        }
    });

    it('takes a tree no lower than 0.6 of its base, as Pacdora does', () => {
        const size = (length: number, width: number) => pacdoraFormSize({ style: 'tree-holiday', length, width, depth: 60 });
        expect([size(180, 100), size(324, 120), size(149.7, 74.1), size(180, 108)]).toEqual([{ width: 108 }, { width: 194.4 }, { width: 89.82 }, {}]);
    });

    it('keeps the body height of a design saved when L1 was taken for it', () => {
        const box = { style: 'tree-holiday', length: 180, width: 200, depth: 60, thickness: 0.5, unit: 'mm', construction: 'folding', flapSizes: { treeL1: 70 } } as BoxParams;
        const band = generateDieline(box).panels.find((p) => p.id === 'band-3')!.polygon.map((p) => p.y);
        expect(Math.max(...band) - Math.min(...band)).toBeCloseTo(70, 5);
    });
});
