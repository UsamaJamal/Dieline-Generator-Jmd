import { generateDieline } from '@/lib/dieline';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { dimensionFontInside, pickBasicDimensions, pieceOf, type DimensionPiece } from './dielineAnnotations';

const piecesOf = (cutPath: string): DimensionPiece[] =>
    svgPathToPolylines(cutPath)
        .filter(({ closed, pts }) => closed && pts.length > 2)
        .map(({ pts }) => ({ minX: Math.min(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxX: Math.max(...pts.map((q) => q.x)), maxY: Math.max(...pts.map((q) => q.y)) }));

describe('a size number is written wholly inside the piece it measures', () => {
    it('is no wider than its piece and no taller than a good part of it', () => {
        const board = { minX: 0, minY: 0, maxX: 100, maxY: 200 };
        // "200 mm" (6 characters at about 0.6 em each) on a 100 mm board.
        const font = dimensionFontInside(board, 6);
        expect(font * 6 * 0.6).toBeLessThan(100);
        expect(font).toBeGreaterThan(24);
        expect(dimensionFontInside({ minX: 0, minY: 0, maxX: 400, maxY: 30 }, 6)).toBeCloseTo(30 / 2.6, 9);
    });

    it('takes the smallest piece that holds both ends of the arrow', () => {
        const sheet = { minX: 0, minY: 0, maxX: 500, maxY: 500 };
        const board = { minX: 100, minY: 100, maxX: 200, maxY: 300 };
        const hole = { minX: 140, minY: 190, maxX: 160, maxY: 210 };
        const arrow = { x1: 150, y1: 100, x2: 150, y2: 300, valueMm: 200, orientation: 'vertical' as const, color: '#000', placement: 'inside' as const };
        expect(pieceOf(arrow, [sheet, board, hole])).toBe(board);
        expect(pieceOf({ ...arrow, x1: 600, x2: 600 }, [sheet, board, hole])).toBeUndefined();
    });

    it('holds for the three sizes of the flip top luxury rigid box (360130): each fits inside its own board', () => {
        const params = { style: 'rigid-flip-top-luxury', length: 254, width: 200, depth: 100, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, magnet: true } } as unknown as BoxParams;
        const result = generateDieline(params);
        const pieces = piecesOf(result.cutPath);
        const specs = pickBasicDimensions(result, 'outside', params);
        expect(specs.map((s) => s.valueMm)).toEqual([200, 100, 254]);
        for (const s of specs) {
            const piece = pieceOf(s, pieces)!;
            expect(piece, `${s.valueMm}`).toBeDefined();
            const letters = `${s.valueMm} mm`.length;
            // The size it is given already fits its board, so nothing has to be made smaller on the canvas.
            expect(s.fontSizeMm!).toBeLessThanOrEqual(dimensionFontInside(piece, letters) + 1e-9);
            expect(s.fontSizeMm! * letters * 0.6).toBeLessThan(piece.maxX - piece.minX);
            // One size for all three.
            expect(s.fontSizeMm).toBe(specs[0].fontSizeMm);
        }
    });
});
