import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-128091.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';
import { pacdoraFormSize } from './size';

const box = (row: { size: number[]; t: number }): BoxParams => {
    const [length, width, depth] = row.size;
    return { style: 'gift-drawer-insert', giftTrayDrawer128091: true, length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding' };
};

/**
 * Pacdora 128091 (gift tray drawer box) against its own Manufacture drawings read on 2026-12-30, tray and sleeve on one
 * sheet. `t` is the board asked for: it draws no more than 0.5 mm. The fixture leaves out Pacdora's stray speck, a 1 mm
 * crease on a cut of no length left of the tray.
 */
describe('Pacdora 128091 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const { cut, crease } = knifeGaps(row, generateDieline(box(row)));
        expect.soft(cut, 'cut').toBeLessThan(0.06);
        expect.soft(crease, 'crease').toBeLessThan(0.06);
    });

    it('is no wider than long', () => {
        expect(pacdoraFormSize(box({ size: [48.8, 61.2, 77.8], t: 0.5 }))).toEqual({ width: 48.8 });
        expect(pacdoraFormSize(box({ size: [120, 60, 160], t: 0.5 }))).toEqual({});
    });
});
