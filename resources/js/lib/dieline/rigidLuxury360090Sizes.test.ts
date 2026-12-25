import { describe, expect, it } from 'vitest';
import sizes from '@/fixtures/dielines/luxury-rigid-box-360090-pacdora-sizes.json';
import type { BoxParams } from '@/types/design';
import { generateDieline, validateParams } from './index';
import { ourPiece, pacdoraReading, readingGaps } from './pacdoraReading';
import { LUXURY_360090_PARTS } from './styles/rigid-luxury-360090';

/**
 * Pacdora 360090 at sizes and boards its formulas were not found on: the lead read these on Pacdora's own drawing
 * (24 December 2026) after the generator was written, and holds every piece against them both ways — Pacdora's lines
 * on ours and ours on Pacdora's. The expected numbers are Pacdora's; none comes from our own output.
 */
const TOLERANCE = 0.02;
const box = (L: number, W: number, H: number, board: number): BoxParams => ({
    style: 'rigid-luxury-360090', construction: 'rigid', unit: 'mm', length: L, width: W, depth: H, thickness: board, rigid: { boardThickness: board, turnIn: 20 },
});
type Entry = { input: number[]; pieces: Record<string, string>; same?: Record<string, number> };
const entries = sizes.entries as unknown as Entry[];

describe('luxury rigid box vs Pacdora 360090: other sizes and boards, read on Pacdora\'s drawing', { timeout: 120_000 }, () => {
    it('has the seven readings: a small, a middle and a large box, and four boards between the reference ones', () => {
        expect(entries.map((entry) => entry.input.join(' '))).toEqual([
            '120 90 25 2', '199 150 42 2', '208.6 220 42 0.7', '208.6 220 42 1.8', '208.6 220 42 2.5', '208.6 220 42 3.5', '300 220 80 3',
        ]);
        for (const entry of entries) expect(validateParams(box(...(entry.input as [number, number, number, number])))).toEqual([]);
    });

    describe.each(entries.map((entry) => [entry.input.join(' × '), entry] as const))('%s', (_, entry) => {
        const [L, W, H, board] = entry.input;
        const result = generateDieline(box(L, W, H, board));
        // A piece Pacdora drew the same as another (the top box's board and wrap as the bottom box's) is held against that one's reading.
        const read = [...Object.entries(entry.pieces).map(([index, text]) => [Number(index), text] as const), ...Object.entries(entry.same ?? {}).map(([index, like]) => [Number(index), entry.pieces[String(like)]] as const)];

        it.each(read.map(([index, text]) => [LUXURY_360090_PARTS[index], text] as const))('%s: size, cuts and creases are Pacdora\'s, and ours has no others', (part, text) => {
            const theirs = pacdoraReading(text);
            const gaps = readingGaps(theirs, ourPiece(result, part));
            expect(theirs.unread).toEqual([]);
            expect(ourPiece(result, part).size.map((v, k) => Math.abs(v - theirs.size![k]) <= TOLERANCE), `${ourPiece(result, part).size} against ${theirs.size}`).toEqual([true, true]);
            expect(Math.max(gaps.theirCutOnOurs, gaps.ourCutOnTheirs), `cuts: ${gaps.where}`).toBeLessThanOrEqual(TOLERANCE);
            expect(Math.max(gaps.theirCreaseOnOurs, gaps.ourCreaseOnTheirs), `creases: ${gaps.where}`).toBeLessThanOrEqual(TOLERANCE);
        });
    });

    it('the frame wrap turns over 20 mm at the top, 30 mm once the frame\'s board is 80 mm high, and never over half the board', () => {
        const rows = sizes.frameProbes.rows as [number, number, number, number, number, number][];
        expect(rows).toHaveLength(12);
        for (const [H, board, boardX, boardY, wrapX, wrapY] of rows) {
            const result = generateDieline(box(208.6, 158.6, H, board));
            const r1 = (v: number) => Math.round(v * 10) / 10;
            expect([H, board, ...ourPiece(result, 'sleeve-board').size.map(r1), ...ourPiece(result, 'sleeve').size.map(r1)]).toEqual([H, board, boardX, boardY, wrapX, wrapY]);
        }
        // What the probes say, from Pacdora's numbers alone: the step lies between a 79 and an 80 mm board, whatever the height.
        const turn = rows.map(([, board, , boardY, , wrapY]) => [boardY, Math.round((wrapY - boardY - (board + 0.5)) * 10) / 10]);
        expect(turn.filter(([y]) => y < 80).every(([, v]) => v === 20)).toBe(true);
        expect(turn.filter(([y]) => y >= 80).every(([, v]) => v === 30)).toBe(true);
    });

    it('controls: a reading does not pass a box 1 mm longer, nor a board 0.3 mm thicker', () => {
        const entry = entries.find((e) => e.input.join() === '199,150,42,2')!;
        const wrap = pacdoraReading(entry.pieces['1']);
        const longer = readingGaps(wrap, ourPiece(generateDieline(box(200, 150, 42, 2)), 'base'));
        expect(Math.max(longer.theirCutOnOurs, longer.ourCutOnTheirs)).toBeGreaterThan(0.4);
        const thicker = readingGaps(wrap, ourPiece(generateDieline(box(199, 150, 42, 2.3)), 'base'));
        expect(Math.max(thicker.theirCutOnOurs, thicker.ourCutOnTheirs)).toBeGreaterThan(TOLERANCE);
    });
});
