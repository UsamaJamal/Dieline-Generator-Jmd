import { describe, expect, it } from 'vitest';
import sizes from '@/fixtures/dielines/fefco-0471-polygonal-mailer-156000-pacdora-sizes.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { furthestFrom, ourPiece, pacdoraReading, type Line } from './pacdoraReading';

/**
 * Pacdora 156000 at sizes its formulas were not found on: the lead read these on Pacdora's own drawing (24 December
 * 2026) and holds ours against them. The expected numbers are Pacdora's; none comes from our own output.
 * The reading wrote each round down with one radius; the ears' rounds are quarter ellipses, so a round is held by its
 * two ends and by ours having a curve between them, not by its shape.
 */
const TOLERANCE = 0.02;
type Entry = { input: number[]; stock: string; overall: number[]; pieces: Record<string, string> };
const entries = sizes.entries as unknown as Entry[];
const box = ([L, W, H, t]: number[], stock: string): BoxParams => ({
    style: 'fefco-0471', construction: 'folding', unit: 'mm', length: L, width: W, depth: H, thickness: t, measuredEditorStock: `corrugated-${stock.split('-')[0]}`,
});

describe('FEFCO 0471 mailer vs Pacdora 156000: other sizes, read on Pacdora\'s drawing', { timeout: 120_000 }, () => {
    it('has the three readings: a small and a large box on E-flute, and one on B-flute', () => {
        expect(entries.map((entry) => `${entry.input.join(' ')} ${entry.stock}`)).toEqual(['120 80 50 1.5 e-flute', '180 110 70 3 b-flute', '300 200 120 1.5 e-flute']);
    });

    describe.each(entries.map((entry) => [entry.input.join(' × '), entry] as const))('%s', (_, entry) => {
        const ours = ourPiece(generateDieline(box(entry.input, entry.stock)));
        const theirs = pacdoraReading(entry.pieces['0']);
        const inRound = (p: { x: number; y: number }) => theirs.rounds.some(({ from, to }) => p.x >= Math.min(from.x, to.x) - 0.05 && p.x <= Math.max(from.x, to.x) + 0.05 && p.y >= Math.min(from.y, to.y) - 0.05 && p.y <= Math.max(from.y, to.y) + 0.05);
        const middle = ([a, b]: Line) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

        it('the sheet is Pacdora\'s size', () => {
            expect(theirs.unread).toEqual([]);
            expect(ours.size.map((v, k) => Math.abs(v - entry.overall[k]) <= TOLERANCE), `${ours.size} against ${entry.overall}`).toEqual([true, true]);
        });

        it('every straight cut of Pacdora\'s is ours, and ours has no straight cut besides', () => {
            const there = furthestFrom(theirs.straight, ours.cut);
            expect(there.gap, `Pacdora's on ours at ${JSON.stringify(there.at)}`).toBeLessThanOrEqual(TOLERANCE);
            const back = furthestFrom(ours.cut.filter((line) => !inRound(middle(line))), theirs.straight);
            expect(back.gap, `ours on Pacdora's at ${JSON.stringify(back.at)}`).toBeLessThanOrEqual(TOLERANCE);
        });

        it('every round of Pacdora\'s starts and ends on our cut, with a curve of ours between', () => {
            expect(theirs.rounds.length).toBeGreaterThan(0);
            for (const { from, to } of theirs.rounds) {
                const ends = furthestFrom([[from, from], [to, to]], ours.cut);
                expect(ends.gap, `round ${from.x},${from.y} to ${to.x},${to.y}`).toBeLessThanOrEqual(TOLERANCE);
            }
            expect(ours.cut.filter((line) => inRound(middle(line))).length).toBeGreaterThanOrEqual(theirs.rounds.length);
        });

        it('the creases are Pacdora\'s, and ours has no others', () => {
            const there = furthestFrom(theirs.crease, ours.crease);
            const back = furthestFrom(ours.crease, theirs.crease);
            expect(there.gap, `Pacdora's on ours at ${JSON.stringify(there.at)}`).toBeLessThanOrEqual(TOLERANCE);
            expect(back.gap, `ours on Pacdora's at ${JSON.stringify(back.at)}`).toBeLessThanOrEqual(TOLERANCE);
        });
    });

    it('control: a reading does not pass a box 1 mm longer', () => {
        const theirs = pacdoraReading(entries[0].pieces['0']);
        const longer = ourPiece(generateDieline(box([121, 80, 50, 1.5], 'e-flute')));
        expect(furthestFrom(theirs.straight, longer.cut).gap).toBeGreaterThan(0.4);
    });
    it('six more sizes read to settle the floor flap and the ear: the sheet\'s size and its lines\' lengths are Pacdora\'s', () => {
        const rows = sizes.sums.rows as { input: number[]; size: number[]; cut: number; crease: number }[];
        expect(rows).toHaveLength(6);
        const length = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        for (const row of rows) {
            const ours = ourPiece(generateDieline(box(row.input, 'e-flute')));
            const name = row.input.join(' × ');
            expect(ours.size.map((v, k) => Math.abs(v - row.size[k]) <= TOLERANCE), `${name}: ${ours.size} against ${row.size}`).toEqual([true, true]);
            expect(Math.abs(length(ours.crease) - row.crease), `${name}: creases`).toBeLessThanOrEqual(0.05);
            // A millimetre on an ear is 3.2 to 3.6 mm of cut; ours draws each round as short straight pieces, a hair shorter.
            expect(Math.abs(length(ours.cut) - row.cut), `${name}: cuts ${length(ours.cut)} against ${row.cut}`).toBeLessThanOrEqual(0.1);
        }
    });
});
