import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { extractPart, generateDieline } from './index';

/**
 * Rigid book box laid out like the reference (Packfino): two rows of three sheets, tray and
 * cover, each with its greyboard, wrapping paper and liner. Inside 200 × 150 × 60 mm, 2 mm board,
 * 18 mm turn-in, 1.5 mm clearance: tray 204 × 154 with 60 mm walls, cover boards 209.9 × 159.9
 * with a 62 mm spine.
 */
const BOOK: BoxParams = {
    style: 'rigid-book',
    length: 200,
    width: 150,
    depth: 60,
    thickness: 2,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 18, lidClearance: 1.5 },
};
const result = generateDieline(BOOK);
const size = (part: string) => {
    const { width, height } = extractPart(result, part).overallSize;
    return [Math.round(width * 10) / 10, Math.round(height * 10) / 10];
};
/** Where a sheet sits on the combined sheet (its top-left corner). */
const at = (part: string) => {
    const pts = result.panels.filter((p) => p.part === part).flatMap((p) => p.polygon);
    return { x: Math.min(...pts.map((q) => q.x)), y: Math.min(...pts.map((q) => q.y)) };
};

describe('rigid book box: six sheets like the reference', () => {
    it('shows tray and cover rows of greyboard, wrapping paper and liner, each named', () => {
        expect(result.combinedSheet).toBe(true);
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Tray · greyboard',
            'Tray · wrapping paper',
            'Tray · liner',
            'Cover · greyboard',
            'Cover · wrapping paper',
            'Cover · liner',
        ]);
        for (const row of [
            ['base-board', 'base', 'liner'],
            ['lid-board', 'lid', 'lid-liner'],
        ]) {
            expect(at(row[1]).y).toBe(at(row[0]).y);
            expect(at(row[2]).y).toBe(at(row[0]).y);
            expect(at(row[1]).x).toBeGreaterThan(at(row[0]).x);
            expect(at(row[2]).x).toBeGreaterThan(at(row[1]).x);
        }
        expect(at('lid-board').y).toBeGreaterThan(at('base-board').y);
    });

    it('tray greyboard: one cross-shaped piece, the floor and four 60 mm walls', () => {
        expect(size('base-board')).toEqual([324, 274]);
        const board = extractPart(result, 'base-board').panels;
        expect(board.map((p) => p.id)).toEqual(['base-board-floor', 'base-board-back', 'base-board-front', 'base-board-left', 'base-board-right']);
        // Chipboard is cut, not printed: no bleed.
        expect(extractPart(result, 'base-board').bleedPath).toBe('');
    });

    it('tray liner is the floor only', () => {
        expect(extractPart(result, 'liner').panels.map((p) => p.id)).toEqual(['liner-floor']);
        expect(size('liner')).toEqual([199, 149]);
    });

    it('cover greyboard: front, spine and back boards stacked, the spine along the length', () => {
        expect(size('lid-board')).toEqual([209.9, 381.8]);
        const board = extractPart(result, 'lid-board').panels;
        const ys = board.flatMap((p) => (p.hinge ? [p.hinge.a.y, p.hinge.b.y] : [])).map((v) => Math.round(v * 10) / 10);
        expect([...new Set(ys)].sort((a, b) => a - b)).toEqual([159.9, 221.9]);
        expect(board.find((p) => p.id === 'lid-board-spine')?.parentId).toBe('lid-board-back');
        expect(board.find((p) => p.id === 'lid-board-front')?.parentId).toBe('lid-board-spine');
    });

    it('cover wrapping paper turns in 20 mm all round with diagonal corners', () => {
        expect(size('lid')).toEqual([249.9, 421.8]);
        const wrap = extractPart(result, 'lid').panels;
        const top = wrap.find((p) => p.id === 'lid-turnin-top')!;
        // The corner is cut on the diagonal 3 mm (1.5 boards) off the board's corner, not notched.
        const corner = top.polygon[1];
        expect(Math.hypot(corner.x - top.polygon[0].x, corner.y - top.polygon[0].y)).toBeCloseTo(3, 2);
        // The paper there stays whole: the side turn-in meets the top one without a cut.
        expect(wrap.find((p) => p.id === 'lid-turnin-front-left')?.bends).toHaveLength(1);
    });

    it('cover liner: inside the front board and the spine', () => {
        expect(extractPart(result, 'lid-liner').panels.map((p) => p.id)).toEqual(['lid-liner-front', 'lid-liner-spine']);
        expect(size('lid-liner')).toEqual([203.9, 215.9]);
    });
});
