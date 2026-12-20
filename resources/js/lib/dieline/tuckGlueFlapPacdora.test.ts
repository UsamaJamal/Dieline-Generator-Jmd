import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';

/**
 * Plain tuck boxes: the glue flap width, measured on Pacdora's symmetric straight tuck 102600
 * (Same-Panel Tuck End Box, default 120 x 60 x 160 mm, read from its on-screen dieline). Its glue
 * flap is 16 mm wide at W = 60 (and the last side wall is 59.5 = W - 0.5). The generator used to
 * cap the plain glue flap at 14 mm; this locks it to Pacdora's 16 mm.
 *
 * Overall sheet size: live-measured on Pacdora 102600 ("Same-Panel Tuck End Box") via the logged-in
 * Chrome extension (2026-12-20), dieline read at mm 1:1 with t = 0.5 mm board:
 *   120 × 60  × 160 mm -> 375.5 × 309.25 mm  (x-creases 16 | 120 | 60 | 120 | 59.5; closure W + 14.625)
 *   120 × 100 × 160 mm -> 455.5 × 389.25 mm  (closure 114.625 = W + 14.625, the SAME 14.625 as at W = 60)
 * So the last side wall is W - 0.5 (the last wall's edge is the sheet's right edge; no dust flap reaches
 * past it), and each end closure is the lid (= W) plus a constant 14.625 mm tuck, not proportional to W.
 */
const straightTuck = (over: Partial<BoxParams> = {}): BoxParams => ({
    style: 'straight-tuck', length: 120, width: 60, depth: 160, unit: 'mm', thickness: 0.5,
    construction: 'folding', ...over,
});

const glueWidth = (p: BoxParams) => {
    const g = generateDieline(p).panels.find((pan) => pan.id === 'glue');
    if (!g) throw new Error('no glue panel');
    const xs = g.polygon.map((q) => q.x);
    return Math.max(...xs) - Math.min(...xs);
};

describe('plain tuck glue flap (Pacdora 102600)', () => {
    it('is 16 mm wide at W = 60', () => {
        expect(glueWidth(straightTuck())).toBeCloseTo(16, 1);
    });
    it('stays 16 mm at a thicker board (glue does not depend on the board)', () => {
        expect(glueWidth(straightTuck({ thickness: 1.5 }))).toBeCloseTo(16, 1);
    });
});

describe('plain straight tuck overall sheet matches Pacdora 102600 (live-measured 2026-12-20)', () => {
    it('120 x 60 x 160 mm, t 0.5 -> 375.5 x 309.25 mm', () => {
        const { overallSize } = generateDieline(straightTuck());
        expect(overallSize.width).toBeCloseTo(375.5, 2);
        expect(overallSize.height).toBeCloseTo(309.25, 2);
    });
    it('120 x 100 x 160 mm, t 0.5 -> 455.5 x 389.25 mm (tuck stays 14.625, not W-proportional)', () => {
        const { overallSize } = generateDieline(straightTuck({ width: 100 }));
        expect(overallSize.width).toBeCloseTo(455.5, 2);
        expect(overallSize.height).toBeCloseTo(389.25, 2);
    });
    it('trims the last side wall to W - 0.5 (= 59.5 at W = 60); no dust flap reaches past it', () => {
        const panels = generateDieline(straightTuck()).panels;
        const span = (id: string) => {
            const xs = panels.find((p) => p.id === id)!.polygon.map((q) => q.x);
            return Math.max(...xs) - Math.min(...xs);
        };
        const maxX = (id: string) => Math.max(...panels.find((p) => p.id === id)!.polygon.map((q) => q.x));
        expect(span('side-1')).toBeCloseTo(60, 3); // first side wall keeps full W
        expect(span('side-2')).toBeCloseTo(59.5, 3); // last side wall trimmed by 0.5
        // The last wall's edge is the sheet's right edge: its dust flaps do not extend past it.
        const wallRight = maxX('side-2');
        expect(maxX('top-dust-2')).toBeLessThanOrEqual(wallRight + 1e-6);
        expect(maxX('bottom-dust-2')).toBeLessThanOrEqual(wallRight + 1e-6);
    });
});
