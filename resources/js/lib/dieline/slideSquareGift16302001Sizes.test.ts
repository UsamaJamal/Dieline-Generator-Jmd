import { describe, expect, it } from 'vitest';
import sizes from '@/fixtures/dielines/slide-square-gift-box-16302001-pacdora-sizes.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { furthestFrom, ourPiece, pacdoraReading, readingGaps, type Line } from './pacdoraReading';

/**
 * Pacdora 16302001 at sizes its formulas were not found on: the lead read these on Pacdora's own drawing (24 December
 * 2026) and holds ours against them. The expected numbers are Pacdora's; none comes from our own output. One reading
 * holds both pieces as the sheet shows them.
 * The reading wrote each round's radius to four decimals, so a round redrawn from it lies up to 0.1 mm off Pacdora's
 * own: a round is held exactly by its two ends and to ROUND by its shape; straight cuts and creases are held exactly.
 */
const TOLERANCE = 0.02;
const ROUND = 0.1;
type Entry = { input: number[]; stock: string; pieces: Record<string, string> };
const entries = sizes.entries as unknown as Entry[];
const box = ([L, W, H, t]: number[]): BoxParams => ({ style: 'slide-square-gift', construction: 'folding', unit: 'mm', length: L, width: W, depth: H, thickness: t });

describe('Slide square gift box vs Pacdora 16302001: other sizes, read on Pacdora\'s drawing', { timeout: 120_000 }, () => {
    it('has the three readings: a cube, a taller box, and a small box twice as high as long on kraft', () => {
        expect(entries.map((entry) => `${entry.input.join(' ')} ${entry.stock}`)).toEqual(['150 150 150 0.5 white-350g', '150 150 165 0.5 white-350g', '70 70 140 0.26 kraft-190g']);
    });

    describe.each(entries.map((entry) => [entry.input.join(' × '), entry] as const))('%s', (_, entry) => {
        const ours = ourPiece(generateDieline(box(entry.input)));
        const read = pacdoraReading(entry.pieces['0']);
        // Both drawings are measured from their cut's top left corner, which on this box is a round's outermost point:
        // the reading's corner is a hair off (its radii have four decimals). One shift, taken from the creases' own
        // corner and never over ROUND, puts the reading on ours; every line is then held under that one shift.
        const corner = (lines: Line[]) => ({ x: Math.min(...lines.flat().map((p) => p.x)), y: Math.min(...lines.flat().map((p) => p.y)) });
        const [mine, its] = [corner(ours.crease), corner(read.crease)];
        const shift = { x: mine.x - its.x, y: mine.y - its.y };
        const moved = (lines: Line[]) => lines.map(([a, b]) => [{ x: a.x + shift.x, y: a.y + shift.y }, { x: b.x + shift.x, y: b.y + shift.y }] as Line);
        const theirs = { ...read, cut: moved(read.cut), straight: moved(read.straight), crease: moved(read.crease), rounds: read.rounds.map((round) => ({ ...round, from: moved([[round.from, round.from]])[0][0], to: moved([[round.to, round.to]])[0][0] })) };

        it('the reading\'s frame is ours to the reading\'s own precision', () => {
            expect(Math.max(Math.abs(shift.x), Math.abs(shift.y)), `${shift.x}, ${shift.y}`).toBeLessThanOrEqual(ROUND);
        });

        it('every cut is Pacdora\'s both ways, rounds to the reading\'s own precision', () => {
            expect(theirs.unread).toEqual([]);
            const gaps = readingGaps(theirs, ours);
            expect(Math.max(gaps.theirCutOnOurs, gaps.ourCutOnTheirs), gaps.where).toBeLessThanOrEqual(ROUND);
            expect(gaps.size.map((v) => Math.abs(v) <= ROUND), `${gaps.size}`).toEqual([true, true]);
        });

        it('every straight cut of Pacdora\'s is ours, and every round starts and ends on our cut', () => {
            const straight = furthestFrom(theirs.straight, ours.cut);
            expect(straight.gap, `at ${JSON.stringify(straight.at)}`).toBeLessThanOrEqual(TOLERANCE);
            expect(theirs.rounds.length).toBeGreaterThan(0);
            const ends = furthestFrom(theirs.rounds.flatMap(({ from, to }) => [[from, from], [to, to]] as [typeof from, typeof from][]), ours.cut);
            expect(ends.gap, `round end at ${JSON.stringify(ends.at)}`).toBeLessThanOrEqual(TOLERANCE);
        });

        it('the creases are Pacdora\'s, and ours has no others', () => {
            const there = furthestFrom(theirs.crease.filter(([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) > 0.001), ours.crease);
            const back = furthestFrom(ours.crease, theirs.crease);
            expect(there.gap, `Pacdora's on ours at ${JSON.stringify(there.at)}`).toBeLessThanOrEqual(TOLERANCE);
            expect(back.gap, `ours on Pacdora's at ${JSON.stringify(back.at)}`).toBeLessThanOrEqual(TOLERANCE);
        });
    });

    it('control: a reading does not pass a box 1 mm higher', () => {
        const theirs = pacdoraReading(entries[1].pieces['0']);
        const higher = ourPiece(generateDieline(box([150, 150, 166, 0.5])));
        expect(furthestFrom(theirs.straight, higher.cut).gap).toBeGreaterThan(0.4);
    });
    it('seven more sizes read to settle the tongue and the tray wall: the sheet\'s size and its lines\' lengths are Pacdora\'s', () => {
        const rows = sizes.sums.rows as { input: number[]; size: number[]; cut: number; crease: number }[];
        expect(rows).toHaveLength(7);
        const length = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        for (const row of rows) {
            const ours = ourPiece(generateDieline(box(row.input)));
            const name = row.input.join(' × ');
            expect(ours.size.map((v, k) => Math.abs(v - row.size[k]) <= TOLERANCE), `${name}: ${ours.size} against ${row.size}`).toEqual([true, true]);
            expect(Math.abs(length(ours.crease) - row.crease), `${name}: creases`).toBeLessThanOrEqual(0.05);
            // Ours draws each round as short straight pieces, a hair shorter than the round itself.
            expect(Math.abs(length(ours.cut) - row.cut), `${name}: cuts ${length(ours.cut)} against ${row.cut}`).toBeLessThanOrEqual(0.15);
        }
    });
});
