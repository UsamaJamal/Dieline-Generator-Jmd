import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { sleevePanels } from './styles/trays';
import { bounds } from './geometry';

/**
 * Paper sleeve / open tube (Pacdora 240012, "Box Sleeve"). The flat net is an open sleeve with no
 * top/bottom end flaps, laid out as [glue][wall L][wall W][wall L][last wall W].
 *
 * Live-measured on Pacdora 240012 via the logged-in Chrome extension (2026-12-20), dieline read at
 * mm 1:1 with t = 0.42 mm board:
 *   L 55 × W 9 × D 105 mm -> overall 135 × 105 mm (height = D, no end flaps)
 *   x-creases: 7.5 | 62.5 | 71.5 | 126.5 ; right edge 135
 *   => glue 7.5 | wall L 55 | wall W 9 | wall L 55 | LAST wall 8.5 (= W − 0.5)
 * The last side wall is trimmed by a constant 0.5 mm (the systemic Pacdora last-wall trim, the same the
 * plain tucks apply — see tuckGlueFlapPacdora.test.ts), so its edge meets the glue seam at x = 135.
 *
 * generateDieline() rejects W < 20, so the measured W = 9 case is checked on the sleevePanels geometry
 * directly; the Pacdora reference dimensions themselves are below that editor limit.
 */
const sleeve = (over: Partial<BoxParams> = {}): BoxParams => ({
    style: 'sleeve', length: 55, width: 9, depth: 105, unit: 'mm', thickness: 0.42,
    construction: 'folding', ...over,
});

const span = (p: BoxParams, id: string) => {
    const panel = sleevePanels(p).find((pan) => pan.id === id);
    if (!panel) throw new Error(`no ${id} panel`);
    const xs = panel.polygon.map((q) => q.x);
    return { x0: Math.min(...xs), x1: Math.max(...xs), w: Math.max(...xs) - Math.min(...xs) };
};

describe('paper sleeve overall + walls match Pacdora 240012 (live-measured 2026-12-20)', () => {
    it('55 × 9 × 105 mm, t 0.42 -> 135 × 105 mm overall', () => {
        const b = bounds(sleevePanels(sleeve()).map((p) => p.polygon));
        expect(b.maxX - b.minX).toBeCloseTo(135, 3);
        expect(b.maxY - b.minY).toBeCloseTo(105, 3); // height = D, open tube with no end flaps
    });

    it('glue 7.5 | wall L 55 | wall W 9 | wall L 55 | last wall W − 0.5', () => {
        expect(span(sleeve(), 'glue').w).toBeCloseTo(7.5, 3);
        expect(span(sleeve(), 'bottom').w).toBeCloseTo(55, 3); // wall L
        expect(span(sleeve(), 'side-right').w).toBeCloseTo(9, 3); // wall W (first, full)
        expect(span(sleeve(), 'top').w).toBeCloseTo(55, 3); // wall L
        expect(span(sleeve(), 'side-left').w).toBeCloseTo(8.5, 3); // LAST wall = W − 0.5
    });

    it('x-creases fall at 7.5, 62.5, 71.5, 126.5 with the right edge at 135', () => {
        expect(span(sleeve(), 'glue').x1).toBeCloseTo(7.5, 3);
        expect(span(sleeve(), 'bottom').x1).toBeCloseTo(62.5, 3);
        expect(span(sleeve(), 'side-right').x1).toBeCloseTo(71.5, 3);
        expect(span(sleeve(), 'top').x1).toBeCloseTo(126.5, 3);
        expect(span(sleeve(), 'side-left').x1).toBeCloseTo(135, 3);
    });

    it('trims the last wall by a constant 0.5 mm (not board- or width-scaled)', () => {
        // First side wall keeps the full W; only the last one is narrowed, by the same 0.5 at any W.
        expect(span(sleeve({ width: 40 }), 'side-right').w).toBeCloseTo(40, 3);
        expect(span(sleeve({ width: 40 }), 'side-left').w).toBeCloseTo(39.5, 3);
        expect(span(sleeve({ width: 40, thickness: 1.5 }), 'side-left').w).toBeCloseTo(39.5, 3);
    });
});
