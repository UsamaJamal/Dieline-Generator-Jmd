import { describe, expect, it } from 'vitest';
import range from '@/fixtures/dielines/luxury-rigid-box-360151-board-range.json';
import sizes from '@/fixtures/dielines/luxury-rigid-box-360151-pacdora-sizes.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { furthestFrom, ourPiece, pacdoraReading, readingGaps } from './pacdoraReading';
import { LUXURY_360151_PARTS, luxury360151Hole } from './styles/rigid-luxury-360151';

/**
 * Pacdora 360151 at sizes and boards its formulas were not found on: the lead read these on Pacdora's own drawing
 * (24 December 2026) apart from the references the generator was written from, and holds every piece against them both ways — Pacdora's lines
 * on ours and ours on Pacdora's. The expected numbers are Pacdora's; none comes from our own output.
 */
const TOLERANCE = 0.02;
const box = (L: number, W: number, H: number, board: number): BoxParams => ({
    style: 'rigid-luxury-360151', construction: 'rigid', unit: 'mm', length: L, width: W, depth: H, thickness: board, rigid: { boardThickness: board, turnIn: 20 },
});
type Entry = { input: number[]; pieces: Record<string, string>; same?: Record<string, number> };
const entries = sizes.entries as unknown as Entry[];

describe('luxury rigid box vs Pacdora 360151: other sizes and boards, read on Pacdora\'s drawing', { timeout: 120_000 }, () => {
    it('has the five readings: three boards at one size, a large box and a small one', () => {
        expect(entries.map((entry) => entry.input.join(' '))).toEqual(['160 120 60 1.3', '160 120 60 2.6', '160 120 60 2', '260 190 150 3', '75 65 45 0.8']);
    });

    describe.each(entries.map((entry) => [entry.input.join(' × '), entry] as const))('%s', (_, entry) => {
        const [L, W, H, board] = entry.input;
        const result = generateDieline(box(L, W, H, board));
        // A piece Pacdora drew the same as another (the top box's board and wrap as the bottom box's) is held against that one's reading.
        const read = [...Object.entries(entry.pieces).map(([index, text]) => [Number(index), text] as const), ...Object.entries(entry.same ?? {}).map(([index, like]) => [Number(index), entry.pieces[String(like)]] as const)];

        it.each(read.map(([index, text]) => [LUXURY_360151_PARTS[index], text] as const))('%s: size, cuts and creases are Pacdora\'s, and ours has no others', (part, text) => {
            const theirs = pacdoraReading(text);
            const gaps = readingGaps(theirs, ourPiece(result, part));
            expect(theirs.unread).toEqual([]);
            // The size held is the extent of Pacdora's own cut lines. It is the page's piece size everywhere but on the
            // 75 × 65 × 45 box's wall boards, where Pacdora's lower hole runs 0.8 mm past the 42.4 mm board.
            const extent = [Math.max(...theirs.cut.flat().map((p) => p.x)), Math.max(...theirs.cut.flat().map((p) => p.y))];
            const past = extent.map((v, k) => Math.round((v - theirs.size![k]) * 100) / 100);
            expect(past).toEqual(entry.input.join() === '75,65,45,0.8' && part === 'base-board' ? [0, 0.8] : [0, 0]);
            expect(ourPiece(result, part).size.map((v, k) => Math.abs(v - extent[k]) <= TOLERANCE), `${ourPiece(result, part).size} against ${extent}`).toEqual([true, true]);
            expect(Math.max(gaps.theirCutOnOurs, gaps.ourCutOnTheirs), `cuts: ${gaps.where}`).toBeLessThanOrEqual(TOLERANCE);
            expect(Math.max(gaps.theirCreaseOnOurs, gaps.ourCreaseOnTheirs), `creases: ${gaps.where}`).toBeLessThanOrEqual(TOLERANCE);
        });
    });
    it('eight more boxes read to settle the open rules: every piece\'s size and the two holes are Pacdora\'s', () => {
        const rows = sizes.probes.rows as { input: number[]; sizes: number[][]; holes: number[][] }[];
        expect(rows).toHaveLength(8);
        for (const row of rows) {
            const [L, W, H, board] = row.input;
            const result = generateDieline(box(L, W, H, board));
            const ours = LUXURY_360151_PARTS.map((part) => ourPiece(result, part).size.map((v) => Math.round(v * 100) / 100));
            expect(ours, row.input.join(' × ')).toEqual(row.sizes);
            // Each hole is 12 across: its four outermost points lie on our cut.
            const points = row.holes.flatMap(([x, y]) => [[x, y + 6], [x + 12, y + 6], [x + 6, y], [x + 6, y + 12]]).map(([x, y]) => [{ x, y }, { x, y }] as [{ x: number; y: number }, { x: number; y: number }]);
            expect(furthestFrom(points, ourPiece(result, 'base-board').cut).gap, `holes of ${row.input.join(' × ')}`).toBeLessThanOrEqual(TOLERANCE);
        }
    });
    it.each(range.holesFromMiddle)('%d mm long: the holes stand %d mm from the middle of the front', (L, across) => {
        expect(luxury360151Hole(L).across).toBe(across);
        const cut = ourPiece(generateDieline(box(L, 150, 60, 2)), 'lid-board').cut.flat().map((p) => p.x);
        for (const x of [L / 2 - across, L / 2 + across]) expect(Math.min(...cut.map((v) => Math.abs(v - x)))).toBeLessThanOrEqual(TOLERANCE);
    });
});
