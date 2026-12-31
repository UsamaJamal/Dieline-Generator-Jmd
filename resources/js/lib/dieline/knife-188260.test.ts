import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-188260.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { type KnifeRow, knifeGaps } from './knifeRows';

/**
 * Pacdora 188260 (square box with lid) against its own answers of 2026-12-30: cut and crease. It lists no Details.
 * `t` is the board asked for: Pacdora draws the sheet at its limit for the size (squareLidTop, boardRange.ts), but the small reliefs go by the board asked.
 */
describe('Pacdora 188260 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifeRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const [length, width, depth] = row.size;
        const gaps = knifeGaps(row, generateDieline({ style: 'square-lid-base', length, width, depth, thickness: row.t, unit: 'mm', construction: 'folding' } as BoxParams));
        expect(gaps.cut).toBeLessThan(0.06);
        expect(gaps.crease).toBeLessThan(0.06);
    }, 60_000);
});

it('draws F flute, held at 1 mm here, with the reliefs of the 1.2 mm board', () => {
    const draw = (thickness: number, measuredEditorStock: string) =>
        generateDieline({ style: 'square-lid-base', length: 120, width: 120, depth: 161, thickness, measuredEditorStock, unit: 'mm', construction: 'corrugated' } as BoxParams).cutPath;
    expect(draw(1, 'corrugated-f')).toBe(draw(1.2, 'corrugated-f'));
    expect(draw(1, 'corrugated-n')).not.toBe(draw(1, 'corrugated-f'));
});
