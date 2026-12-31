import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-151240.json';
import type { BoxParams, FlapKey } from '@/types/design';
import { flapFields } from './flaps';
import { extractPart, generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';

/** Pacdora's Details codes and our field for each. FC, OF and R are not offered. */
const CODES: Record<string, FlapKey> = { C1: 'cornerFlap', C: 'shoulder', C2: 'relief', F: 'lidFlap', A: 'dust', F2: 'innerWall', SX: 'innerSetback', K: 'lockCount', SW1: 'lidTabWidth', SP: 'lockSpacing' };

/** Pacdora 151240 (four-sided corner flip top box) against its own Manufacture drawings read on 2026-12-30. It draws one of our two equal halves. */
describe('Pacdora 151240 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const params: BoxParams = { style: 'four-sided-corner-flip-top', length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding', flapSizes: { standard: true } };
        const sheet = generateDieline(params);
        for (const half of ['base', 'lid']) {
            const { cut, crease } = knifeGaps(row, extractPart(sheet, half));
            expect.soft(cut, `${half} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${half} crease`).toBeLessThan(0.06);
        }
        const fields = flapFields(params);
        for (const [code, key] of Object.entries(CODES)) {
            const theirs = row.details[code];
            if (!theirs) continue;
            const { value, min, max } = fields[key];
            // Our fields show one decimal.
            [value, min, max].forEach((ours, i) => expect.soft(Math.abs(ours - theirs[i]!), `${code} ${i}`).toBeLessThan(0.101));
        }
    });
});
