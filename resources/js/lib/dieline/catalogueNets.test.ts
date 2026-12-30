import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { editorCatalogueMeasurement } from './catalogueMeasurements';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';
import { thicknessRange } from '../three/materials';
import { bounds } from './geometry';
import { generateCatalogueNet } from './styles/catalogueNets';

const profiles = [
    ['flip-top-tuck-front-mailer-151030', 'mailer', 309, 204.5, 102, 29, 30,
        [1.5, 620, 753.5, 5134.61357, 5148.9928], [2, 621, 756, 5132.36887, 5167.2067]],
    ['rotary-chocolate-box-150233', 'flip-top-gift', 300, 200, 50, 31, 34,
        [1.5, 513, 822, 4861.5, 5422.8033], [2, 514, 821, 4852.5, 5408.3838]],
    ['roof-suitcase-box-112370', 'tuck-roof-type', 302, 122, 203.5, 29, 34,
        [1.5, 892, 413.5, 4574.83332, 3795.52], [2, 892, 413.5, 4573.9876, 3791.8032]],
    ['tuck-end-auto-bottom-snap-lock-102012', 'double-snap-lock', 120.6, 60.6, 161.1, 15, 15,
        [0.5, 377.9, 282.25, 1369.03467, 1813.9604], [0.27, 377.9, 282.6, 1372.7, 1811.2221]],
] as const;

function pathLength(path: string) {
    let sum = 0;
    for (const { pts, closed } of svgPathToPolylines(path)) {
        if (closed) pts.push(pts[0]);
        for (let i = 1; i < pts.length; i++) sum += Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
    }
    return sum;
}

for (const [slug, style, length, width, depth, faces, scores, initial, second] of profiles) {
    const paper = style === 'double-snap-lock';
    const p: BoxParams = { style, length, width, depth, unit: 'mm', thickness: initial[0],
        construction: paper ? 'folding' : 'corrugated' };
    const { params, material } = editorCatalogueMeasurement(p, slug)!;
    it(slug + ' scopes the measured template to its own catalogue product', () => {
        expect(material).toBe(paper ? 'white-350g' : 'corrugated-e');
        expect(thicknessRange(params, material)).toEqual(paper
            ? { min: 0.5, max: 0.5, fixed: true } : { min: 1.1, max: 2, fixed: false });
        expect(generateCatalogueNet(p)).toBeUndefined();
        expect(generateCatalogueNet({ ...params, thickness: 1.1 })).toBeUndefined();
    });
    for (const [thickness, w, h, crease, cut] of [initial, second]) {
        it(slug + ' checks both tool lengths and bounds at ' + thickness, () => {
            const result = generateDieline({ ...params, thickness }, thickness === 0.27 ? 'white-210g' : material);
            expect(result.panels).toHaveLength(faces);
            expect(result.creasePaths).toHaveLength(scores);
            expect(result.overallSize.width).toBeCloseTo(w, 5);
            expect(result.overallSize.height).toBeCloseTo(h, 5);
            expect(pathLength(result.creasePaths.join(' '))).toBeCloseTo(crease, 4);
            // Numerical integration error from flattening the same physical arcs.
            expect(Math.abs(pathLength(result.cutPath) - cut)).toBeLessThan(0.01);
            const bleed = bounds(svgPathToPolylines(result.bleedPath).map(s => s.pts));
            expect(bleed.height).toBeCloseTo(h + (paper ? 6 : 10), 4);
            expect(bleed.width).toBeCloseTo(w + (paper ? 6 - 16 : 10), 4);
        });
    }
    if (style === 'mailer') it('151030 moves the side dies and preserves the roll widths', () => {
        for (const L of [length + 10, length + 40]) {
            const result = generateDieline({ ...params, length: L }, material);
            expect(result.overallSize.width).toBe(L + 3 * depth + 5);
            expect(result.overallSize.height).toBe(initial[2]);
        }
    });
    if (style === 'tuck-roof-type' || paper) it(slug + ' extends the body without stretching either closure', () => {
        const result = generateDieline({ ...params, depth: depth + 10 }, material);
        expect(result.overallSize.height).toBeCloseTo(initial[2] + 10);
        expect(result.overallSize.width).toBeCloseTo(initial[1]);
        expect(result.creasePaths[0]).toEqual(generateDieline(params, material).creasePaths[0]);
    });
}
