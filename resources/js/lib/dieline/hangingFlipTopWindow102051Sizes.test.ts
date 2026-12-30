import { describe, expect, it } from 'vitest';
import sizes from '@/fixtures/dielines/hanging-flip-top-window-box-102051-pacdora-sizes.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { furthestFrom, ourPiece, pacdoraReading, roundBetween, type Line } from './pacdoraReading';
import { hangingFlipTopWindow102051Details } from './styles/hangingFlipTopWindow102051Profile';

/**
 * Pacdora 102051 at sizes its formulas were not found on: the lead read these on Pacdora's own drawing (24 December
 * 2026) and holds ours against them. The expected numbers are Pacdora's; none comes from our own output.
 * The reading did not take the curves the page draws with Q (the window's corners): there our cut has a corner the
 * reading has not, so our cut is held to Pacdora's everywhere but at those corners.
 */
const TOLERANCE = 0.02;
const SWELL = 1;
type Entry = { input: number[]; stock: string; pieces: Record<string, string> };
const entries = sizes.entries as unknown as Entry[];
const box = ([L, W, H, t]: number[], stock: string): BoxParams => ({
    style: 'hanging-flip-top-window', construction: 'folding', unit: 'mm', length: L, width: W, depth: H, thickness: t, measuredEditorStock: stock.replace(/^([nfeb])-flute$/, 'corrugated-$1'),
});

describe('Hanging flip-top window box vs Pacdora 102051: other sizes, read on Pacdora\'s drawing', { timeout: 120_000 }, () => {
    it('has the three readings: one on B-flute, a large and a small box on white card', () => {
        expect(entries.map((entry) => `${entry.input.join(' ')} ${entry.stock}`)).toEqual(['100 30 140 3 b-flute', '220 50 280 0.5 white-350g', '70 40 110 0.5 white-350g']);
    });

    describe.each(entries.map((entry) => [entry.input.join(' × '), entry] as const))('%s', (_, entry) => {
        const ours = ourPiece(generateDieline(box(entry.input, entry.stock)));
        const theirs = pacdoraReading(entry.pieces['0']);

        // The reading keeps a round's radius and two ends, not which way it bends: of the ways a round of that radius
        // can run between those ends, the one lying on our cut is taken, and it must lie on it.
        const rounds = theirs.rounds.map(({ radius, from, to }) => {
            const ways = [[false, false], [false, true], [true, false], [true, true]].map(([large, sweep]) => roundBetween(radius, large, sweep, from, to));
            const gaps = ways.map((way) => furthestFrom(way, ours.cut).gap);
            const best = gaps.indexOf(Math.min(...gaps));
            return { lines: ways[best], gap: gaps[best], at: `${from.x},${from.y} to ${to.x},${to.y} r ${radius}` };
        });
        // Where the page drew curves with Q, the reading left them out and started the next straight cut at the first
        // curve's start instead of the last one's end: such a cut is askew, with both its ends on our cut. The curves
        // and the cut after them lie in the box its two ends span: there, and only there, ours is not held.
        const onOurs = (line: Line) => furthestFrom([line], ours.cut).gap <= TOLERANCE;
        const askew = theirs.straight.filter((line) => !onOurs(line));
        const read: Line[] = [...theirs.straight.filter(onOurs), ...rounds.flatMap((round) => round.lines)];
        // A curve can swell past the box its ends span: by under a millimetre on the three boxes read (0.38, 0.75, 0.94).
        const inLeftOut = (p: { x: number; y: number }) => askew.some(([from, to]) => p.x >= Math.min(from.x, to.x) - SWELL && p.x <= Math.max(from.x, to.x) + SWELL && p.y >= Math.min(from.y, to.y) - SWELL && p.y <= Math.max(from.y, to.y) + SWELL);
        const theirCut: Line[] = [...read, ...askew];

        it('the sheet is Pacdora\'s size', () => {
            const xs = theirCut.flat().map((p) => p.x), ys = theirCut.flat().map((p) => p.y);
            const size = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
            expect(ours.size.map((v, k) => Math.abs(v - size[k]) <= TOLERANCE), `${ours.size} against ${size}`).toEqual([true, true]);
        });

        it('every straight cut and every round of Pacdora\'s reading is ours', () => {
            // Only cuts that follow a curve the reading left out may be askew, and each must start and end on our cut.
            expect(askew.length).toBeLessThanOrEqual(18);
            for (const [from, to] of askew) expect(furthestFrom([[from, from], [to, to]], ours.cut).gap, `${from.x},${from.y} to ${to.x},${to.y}`).toBeLessThanOrEqual(TOLERANCE);
            expect(theirs.straight.length - askew.length).toBeGreaterThan(40);
            expect(rounds.length).toBeGreaterThan(0);
            for (const round of rounds) expect(round.gap, round.at).toBeLessThanOrEqual(TOLERANCE);
        });

        it('ours has no cut besides, but where the reading left curves out', () => {
            const besides = ours.cut.filter((line) => furthestFrom([line], read).gap > TOLERANCE);
            const stray = besides.filter(([from, to]) => !inLeftOut({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }));
            expect(stray.map(([from, to]) => `${from.x.toFixed(2)},${from.y.toFixed(2)} to ${to.x.toFixed(2)},${to.y.toFixed(2)}`).slice(0, 6)).toEqual([]);
        });

        it('the creases are Pacdora\'s, and ours has no others', () => {
            const there = furthestFrom(theirs.crease, ours.crease);
            const back = furthestFrom(ours.crease, theirs.crease);
            expect(there.gap, `Pacdora's on ours at ${JSON.stringify(there.at)}`).toBeLessThanOrEqual(TOLERANCE);
            expect(back.gap, `ours on Pacdora's at ${JSON.stringify(back.at)}`).toBeLessThanOrEqual(TOLERANCE);
        });
    });

    it('control: a reading does not pass a box 1 mm longer', () => {
        const theirs = pacdoraReading(entries[2].pieces['0']);
        const longer = ourPiece(generateDieline(box([71, 40, 110, 0.5], 'white-350g')));
        expect(furthestFrom(theirs.straight, longer.cut).gap).toBeGreaterThan(0.4);
    });

    /**
     * The bottom flaps' depths, read at 23 widths on Pacdora's drawing (L 120, H 160, 0.5 mm white). Pacdora steps
     * them, so each width is held on its own: none is taken from between two others.
     */
    describe('the bottom flaps are as deep as Pacdora draws them', () => {
        const flaps = sizes.bottomFlaps;
        const depths = (input: number[]) => {
            const { rules } = hangingFlipTopWindow102051Details(box(input, flaps.input.stock));
            return [rules.bottomSide, rules.bottom];
        };

        it('has the 23 widths read, 20 to 60', () => {
            expect(flaps.rows.map(([W]) => W)).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 35, 38, 40, 45, 47, 48, 50, 55, 60]);
        });

        it.each(flaps.rows.map(([W, side, front]) => [W, side, front] as const))('W %s: side flap %s, front and back flap %s', (W, side, front) => {
            const [ourSide, ourFront] = depths([flaps.input.length, W, flaps.input.height, flaps.input.thickness]);
            expect(Math.abs(ourSide - side), `side flap ${ourSide} against ${side}`).toBeLessThanOrEqual(1e-6);
            expect(Math.abs(ourFront - front), `front and back flap ${ourFront} against ${front}`).toBeLessThanOrEqual(1e-6);
        });

        it('70 × 40 × 110: the side flap stops 1 short of the middle of the length (one reading)', () => {
            const [ourSide, ourFront] = depths(flaps.capped.input);
            expect(Math.abs(ourSide - flaps.capped.side), `side flap ${ourSide} against ${flaps.capped.side}`).toBeLessThanOrEqual(1e-6);
            expect(Math.abs(ourFront - flaps.capped.front), `front and back flap ${ourFront} against ${flaps.capped.front}`).toBeLessThanOrEqual(1e-6);
        });

        it('B flute at W 30 reads the same two depths', () => {
            const { rules } = hangingFlipTopWindow102051Details(box([120, 30, 160, 3], 'b-flute'));
            expect([rules.bottomSide, rules.bottom]).toEqual([26, 22.5]);
        });
    });

    /** Pacdora's sheet size and the summed lengths of its cuts and creases at six widths (L 120, H 160, 0.5 mm white). */
    describe('six widths: the sheet\'s size and its lines\' lengths are Pacdora\'s', () => {
        const rows = sizes.sums.rows as { input: number[]; size: number[]; cut: number; crease: number }[];
        const length = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);

        it('has the six widths', () => {
            expect(rows.map((row) => row.input.join(' '))).toEqual(['120 20 160 0.5', '120 22 160 0.5', '120 30 160 0.5', '120 40 160 0.5', '120 50 160 0.5', '120 60 160 0.5']);
        });

        it.each(rows.map((row) => [row.input.join(' × '), row] as const))('%s', (_, row) => {
            const ours = ourPiece(generateDieline(box(row.input, 'white-350g')), null);
            const [cut, crease] = [length(ours.cut), length(ours.crease)];
            expect.soft(ours.size.map((v, k) => Math.abs(v - row.size[k]) <= TOLERANCE), `sheet ${ours.size} against ${row.size}`).toEqual([true, true]);
            expect.soft(Math.abs(crease - row.crease), `creases ${crease.toFixed(3)} against ${row.crease}`).toBeLessThanOrEqual(0.06);
            // Ours draws each round as short straight pieces, a hair shorter than the round.
            expect.soft(Math.abs(cut - row.cut), `cuts ${cut.toFixed(3)} against ${row.cut}`).toBeLessThanOrEqual(0.15);
        });
    });
});
