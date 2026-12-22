import readings from '@/fixtures/dielines/straight-tuck-102600.json';
import type { BoxParams, Pt } from '@/types/design';
import { expect, it } from 'vitest';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueMeasurement } from './catalogueMeasurements';
import { bounds } from './geometry';
import { generateDieline, newBoxParams } from './index';
import { svgPathToPolylines } from './svgPath';

const base: BoxParams = { style: 'straight-tuck', length: 120, width: 60, depth: 160, unit: 'mm', construction: 'folding', thickness: 0.5 };
const factory = newBoxParams(catalogueMeasurement(base, 'straight-tuck')!.params);

function near(points: Pt[], x: number, y: number) {
    const delta = Math.min(...points.map((p) => Math.hypot(p.x - x, p.y - y)));
    expect(delta, 'vertex ' + x + ',' + y).toBeLessThan(0.0011);
}

// 2026-12-21. Sheet and 13 undirected score segments from the visible SVG.
// The 5 mm bleed SVG has a separate origin translated by (-5,-5).
it.for(readings)('102600 %s sheet, scores, slit, relief and bleed landmarks', ([stock, ...values]) => {
    const [t, h, w, y, gap, root, slit, joinX, joinY, slitY, lockY, bx, by, tip, head] = values.map(Number);
    const sheet = generateDieline({ ...factory, thickness: t });
    expect(sheet.overallSize, String(stock)).toMatchObject({ width: w, height: h });
    const top = h - 235,
        bottom = top + 160,
        foot = top + bottom - y;
    const scores = sheet.creasePaths.flatMap((d) => svgPathToPolylines(d)).flatMap(({ pts }) => pts.slice(1).map((p, i) => [pts[i], p]));
    expect(scores).toHaveLength(13);
    for (const [x1, y1, x2, y2] of [
        [16, y, 16, foot],
        [136, y, 136, foot],
        [196, top, 196, bottom],
        [316, top, 316, bottom],
        [136 + gap, y, 196 - root, y],
        [136 + gap, foot, 196 - root, foot],
        [316 + root, y, w, y],
        [316 + root, foot, w, foot],
        [196, top, 316, top],
        [196, bottom, 316, bottom],
        [196 + t, 15, 246 - slit, 15],
        [266 + slit, 15, 316 - t, 15],
        [204, h - 15, 308, h - 15],
    ]) {
        const fits = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - x1), Math.abs(a.y - y1), Math.abs(b.x - x2), Math.abs(b.y - y2)) < 0.00056;
        expect(
            scores.some(([a, b]) => fits(a, b) || fits(b, a)),
            [x1, y1, x2, y2].join(','),
        ).toBe(true);
    }
    const cut = svgPathToPolylines(sheet.cutPath);
    expect(cut).toHaveLength(4);
    const outer = cut[0].pts;
    near(outer, 316 + joinX, joinY);
    near(outer, 196 - joinX, top + bottom - joinY);
    near(outer, 0, y + 4.2872);
    near(cut[1].pts, 246, lockY);
    near(cut[1].pts, 266 + Math.min(0.5, t) / 2, slitY);
    // The lower slit uses the rounded paper allowance, as on the upper
    // lock. Corrugated stock retains full depth beyond the 1 mm upper limit.
    const lowerDepth = t > 1 ? t : slitY - 15;
    near(cut[2].pts, 204, h - 15 - lowerDepth);
    near(cut[3].pts, 308, h - 15 - lowerDepth);
    const [bleed] = svgPathToPolylines(sheet.bleedPath);
    expect(bounds([bleed.pts]).width).toBeCloseTo(w + 10, 4);
    expect(bounds([bleed.pts]).height).toBeCloseTo(h + 10, 4);
    near(bleed.pts, bx - 5, by - 5);
    near(bleed.pts, tip - 5, h + 5);
    near(bleed.pts, head - 5, -5);
    const tree = buildFoldTree(sheet.panels);
    for (const progress of [0, 0.5, 1]) {
        const matrices = panelMatrices(tree, progress);
        expect(matrices.size).toBe(13);
        for (const matrix of matrices.values()) expect(matrix.elements.every(Number.isFinite)).toBe(true);
    }
});
it('preserves archived calipers, manual flaps and zero bleed', () => {
    const old = { ...base, thickness: 1.5 };
    expect(generateDieline(old).overallSize.width).toBe(375.5);
    expect(generateDieline({ ...factory, flapSizes: { standard: true, bleed: 0 } }).bleedPath).toBe('');
    const edited = { ...old, flapSizes: { glue: 20 } };
    expect(generateDieline({ ...edited, straightTuck102600: true }).cutPath).toBe(generateDieline(edited).cutPath);
});
