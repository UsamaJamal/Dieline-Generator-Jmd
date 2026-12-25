import { describe, expect, it } from 'vitest';
import readings from '@/fixtures/dielines/flip-top-luxury-rigid-box-360130-pacdora-boards.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { ourPiece } from './pacdoraReading';
import { FLIP_TOP_LUXURY_PARTS, flipTopLuxurySizes } from './styles/rigid-flip-top-luxury';

/**
 * Pacdora 360130 at boards and sizes that were not used to find the rules (read on 2026-12-24): 47 boards to the
 * tenth and 34 to the hundredth at 340 × 260 × 150, 8 sizes that are not whole numbers, and 6 whole drawings.
 */
const box = (L: number, W: number, H: number, board: number): BoxParams => ({
    style: 'rigid-flip-top-luxury', construction: 'rigid', unit: 'mm', length: L, width: W, depth: H, thickness: board, rigid: { boardThickness: board, turnIn: 20, magnet: true },
});
const boards = (L: number, W: number, H: number, board: number) => {
    const s = flipTopLuxurySizes(box(L, W, H, board));
    return [s.square, s.cover.width, s.cover.flap, s.cover.top, s.cover.spine, s.cover.bottom, s.cover.front].map((v) => Math.round(v * 1e4) / 1e4);
};

type Drawing = { size: number[]; cut: number; crease: number; X: number[]; Y: number[]; CX: number[]; CY: number[] };
const drawing = (text: string): Drawing => {
    const m = /^size (\S+) (\S+) cutLen (\S+) creaseLen (\S+) X (.*?) Y (.*?) CX (.*?) CY (.*)$/.exec(text);
    if (!m) throw new Error(`not a drawing: ${text}`);
    const list = (part: string) => part.split(' ').filter(Boolean).map(Number);
    return { size: [Number(m[1]), Number(m[2])], cut: Number(m[3]), crease: Number(m[4]), X: list(m[5]), Y: list(m[6]), CX: list(m[7]), CY: list(m[8]) };
};
const lacking = (need: number[], have: number[], tol = 0.02) => [...new Set(need.filter((v) => !have.some((w) => Math.abs(v - w) <= tol)).map((v) => Math.round(v * 1e3) / 1e3))];

describe('Pacdora 360130 at boards between the ones first read', () => {
    const [L, W, H] = readings.boardsAt;

    it.each(readings.boards.map((row) => [row[0], row] as const))('%s mm board: the squares and the cover board', (board, row) => {
        expect(boards(L, W, H, board)).toEqual(row.slice(1));
    });

    it.each(readings.squares.map((row) => [row[0], row] as const))('%s mm board: the square and the flap', (board, row) => {
        const ours = boards(L, W, H, board);
        expect([ours[0], ours[2]]).toEqual(row.slice(1));
    });

    it.each(readings.sizes.map((row) => [row.slice(0, 4).join(' × '), row] as const))('%s: sizes that are not whole numbers', (_name, row) => {
        expect(boards(row[0], row[1], row[2], row[3])).toEqual(row.slice(4));
    });

    it('every quarter step of the board from 0.5 to 5 mm was read', () => {
        const steps = new Set([...readings.boards, ...readings.squares].map((row) => Math.ceil((row[0] + 0.15) * 4 - 1e-6)));
        // 0.5 mm itself is in the first references (and in the sizes above); 5 mm ends the range.
        for (let step = 4; step <= 21; step++) expect(steps.has(step), `quarter ${step / 4}`).toBe(true);
    });

    it('the readings are not our own output: a board 0.25 mm thicker fails most of them', () => {
        const wrong = readings.boards.filter((row) => JSON.stringify(boards(L, W, H, row[0] + 0.25)) === JSON.stringify(row.slice(1)));
        expect(wrong.length).toBe(0);
    });
});

describe('Pacdora 360130: whole drawings at other sizes and boards', () => {
    for (const entry of readings.drawings) {
        const [L, W, H] = entry.input;
        const result = generateDieline(box(L, W, H, entry.board));
        it.each(entry.pieces.map((text, index) => [FLIP_TOP_LUXURY_PARTS[index], text] as const))(`${L} × ${W} × ${H}, ${entry.board} mm: %s`, (part, text) => {
            const theirs = drawing(text);
            const ours = ourPiece(result, part);
            const length = (lines: typeof ours.cut) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
            const xs = (lines: typeof ours.cut) => lines.flat().map((p) => p.x);
            const ys = (lines: typeof ours.cut) => lines.flat().map((p) => p.y);
            expect(Math.abs(ours.size[0] - theirs.size[0])).toBeLessThan(0.02);
            expect(Math.abs(ours.size[1] - theirs.size[1])).toBeLessThan(0.02);
            // Our magnets are 96-sided, so the cover board's cut is 0.06 mm shorter than Pacdora's circles.
            expect(Math.abs(length(ours.cut) - theirs.cut)).toBeLessThan(0.1);
            expect(Math.abs(length(ours.crease) - theirs.crease)).toBeLessThan(0.05);
            // Every x and y Pacdora's creases use is one of ours, and the other way round.
            expect(lacking(theirs.CX, xs(ours.crease))).toEqual([]);
            expect(lacking(theirs.CY, ys(ours.crease))).toEqual([]);
            expect(lacking(xs(ours.crease), theirs.CX)).toEqual([]);
            expect(lacking(ys(ours.crease), theirs.CY)).toEqual([]);
            // Every x and y of Pacdora's cut is one of ours; Pacdora also puts a point on a straight edge where a crease meets it.
            expect(lacking(theirs.X, [...xs(ours.cut), ...xs(ours.crease)])).toEqual([]);
            expect(lacking(theirs.Y, [...ys(ours.cut), ...ys(ours.crease)])).toEqual([]);
        });
    }
});
