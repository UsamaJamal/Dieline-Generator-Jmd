import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams } from '@/types/design';
import { bounds } from './geometry';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 150120 in its editor, Manufacture 300 x 200 x 60: what it marks, and its bleed (reference/pacdora-captures/150120-*.json). */
describe.each(['sleeve-mailer', 'sleeve-tuck-front'] as const)('150120 on the sheet: %s', (style) => {
    const params = (thickness: number, measuredEditorStock: string) => ({ style, length: 300, width: 200, depth: 60, thickness, unit: 'mm', construction: 'folding', measuredEditorStock }) as BoxParams;
    const white = params(0.5, 'white-350g');

    it.each(['outside', 'inside'] as const)('gives the tray and the sleeve their own overall size (%s)', (side) => {
        const specs = buildOverallDimensionSpecs(generateDieline(white), side);
        expect(specs.map((s) => [s.orientation, Math.round(s.valueMm * 100) / 100]).sort((a, b) => Number(a[1]) - Number(b[1]))).toEqual([['horizontal', 200], ['horizontal', 543], ['vertical', 551.5], ['vertical', 580.5]]);
        // Each height stands on the outer side of its own piece.
        const width = generateDieline(white).overallSize.width;
        const [tray, sleeve] = [580.5, 551.5].map((v) => specs.find((s) => s.orientation === 'vertical' && Math.abs(s.valueMm - v) < 0.01)!);
        expect(side === 'outside' ? tray.x1 : sleeve.x1).toBeLessThan(0);
        expect(side === 'outside' ? sleeve.x1 : tray.x1).toBeGreaterThan(width);
    });

    // [L, W, H, board, tray width and height, sleeve width and height] as Pacdora's outsideArrowData, read by script on 2026-12-31.
    it.each([
        [300, 200, 60, 0.2, 543, 580.2, 200, 548.5], [300, 200, 60, 0.55, 543, 580.55, 200, 552], [300, 200, 60, 0.9, 549, 580.9, 200, 555],
        [300, 200, 60, 1.5, 553, 581.5, 200, 561], [300, 200, 60, 3, 562, 583, 200, 576], [300, 200, 60, 5, 574, 585, 200, 595],
        [250, 150, 40, 0.5, 413, 420.5, 167, 408.5], [300, 200, 300, 0.5, 1503, 1300.5, 200, 1057.5], [20, 20, 20, 0.5, 103, 101.25, 20, 105.5],
        [300, 20, 60, 3, 562, 223, 200, 210],
    ])('names the overall sizes Pacdora names at %s x %s x %s on %s mm', (length, width, depth, thickness, ...sizes) => {
        const { editorPieces } = generateDieline({ ...white, length, width, depth, thickness, measuredEditorStock: thickness < 0.9 ? 'white-custom' : 'corrugated-custom' } as BoxParams);
        editorPieces!.flatMap((piece) => [piece.width, piece.height]).forEach((mm, i) => expect(mm).toBeCloseTo(sizes[i], 2));
    });

    it('marks the three sizes on the tray', () => {
        const result = generateDieline(white);
        const specs = pickBasicDimensions(result, 'outside', white);
        expect(specs.map((s) => [s.orientation, Math.round(s.valueMm * 100) / 100])).toEqual([['horizontal', 300], ['vertical', 200], ['vertical', 60]]);
        specs.forEach((s) => expect(Math.max(s.x1, s.x2)).toBeLessThan(543));
    });

    it.each([[0.5, 'white-350g', 206, 538.5], [1.5, 'corrugated-e', 210, 552], [3, 'corrugated-b', 210, 567], [5, 'corrugated-a', 210, 586]])('keeps the bleed off the glue flap at %s mm (%s)', (t, stock, width, height) => {
        const result = generateDieline(params(t, stock));
        const outline = svgPathToPolylines(result.bleedPath).map((line) => bounds([line.pts])).find((b) => b.minX > 400 && b.width < 230)!;
        expect(outline.width).toBeCloseTo(width, 1);
        expect(outline.height).toBeCloseTo(height, 1);
    });
});
