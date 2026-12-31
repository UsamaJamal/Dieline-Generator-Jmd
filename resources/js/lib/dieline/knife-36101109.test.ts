import { describe, expect, it } from 'vitest';
import reference from '@/fixtures/dielines/knife-36101109.json';
import type { BoxParams } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { flipMagneticSizes, generateDieline, withBoard } from './index';
import { type KnifePiecesRow, knifePieceGaps } from './knifePieces';
import { rigidOuterDimensions } from './rigidOuter';

const box = (length: number, width: number, height: number, t: number): BoxParams => ({
    // The stored height is the inside one, a board less than Pacdora's.
    style: 'rigid-flip-magnetic', construction: 'rigid', unit: 'mm', length, width, depth: Math.round((height - t) * 1000) / 1000, thickness: t,
    rigid: { boardThickness: t, turnIn: 30.3, lidDepth: 44.65, lidClearance: 1.5, magnet: true },
} as BoxParams);

/** Pacdora 36101109 (flip top magnetic perfume box) against its own drawings read on 2026-12-30: boards and papers, cut and crease. */
describe('Pacdora 36101109 against its own drawings', () => {
    it.each((reference.rows as unknown as KnifePiecesRow[]).map((row) => [`${row.size.join(' x ')} at ${row.t} mm (${row.tag})`, row] as const))('%s', (_name, row) => {
        const params = box(row.size[0], row.size[1], row.size[2], row.t);
        const gaps = knifePieceGaps(row, generateDieline(params));
        expect(gaps.map((gap) => gap.part).sort()).toEqual(['base', 'base-board', 'lid', 'lid-board', 'lid-liner', 'liner']);
        for (const { part, cut, crease } of gaps) {
            expect.soft(cut, `${part} cut`).toBeLessThan(0.06);
            expect.soft(crease, `${part} crease`).toBeLessThan(0.06);
        }
        const outer = rigidOuterDimensions(params)!;
        [outer.length, outer.width, outer.depth].forEach((value, i) => expect(value).toBeCloseTo(row.outside[i], 2));
    });

    it('keeps the Manufacture height when the board changes', () => {
        for (const t of [0.5, 1.5, 3]) {
            const params = { ...box(184, 130, 42.2, 2), ...withBoard(box(184, 130, 42.2, 2), t) };
            expect(flipMagneticSizes(params).tray.height).toBeCloseTo(42.2, 6);
        }
    });

    it('puts a tall tray together from its belt and back wall', () => {
        const result = generateDieline(box(184, 130, 126.5, 2));
        const keys = buildAssembly('rigid-flip-magnetic', result, 1, 2).map((piece) => piece.key);
        expect(keys).toEqual(expect.arrayContaining(['base', 'back-strip', 'lid']));
    });
});
