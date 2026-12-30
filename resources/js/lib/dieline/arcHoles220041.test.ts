import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { flapFields, flapGroups, generateDieline } from './index';
import { constructionMarks } from '../../components/editor/constructionMarks';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { boxStock } from '../three/boxStock';

const params = products.find(p => p.slug === 'arc-holes-paper-bag')!.params as BoxParams;

type Seg = [[number, number], [number, number]];

/** Crease paths ("M x y L x y") as endpoint pairs, direction normalised. */
function creases(p: BoxParams): Seg[] {
    return generateDieline(p).creasePaths.map(path => {
        const n = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
        const seg: Seg = [[n[0], n[1]], [n[2], n[3]]];
        return seg[0][0] < seg[1][0] || (seg[0][0] === seg[1][0] && seg[0][1] <= seg[1][1]) ? seg : [seg[1], seg[0]];
    });
}

const key = (s: Seg) => s.flat().map(v => v.toFixed(3)).join(',');
const has = (segs: Seg[], a: [number, number], b: [number, number]) =>
    segs.some(s => key(s) === key(a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]) ? [a, b] : [b, a]));

describe('Arc holes paper bag (220041)', () => {
    it('matches Pacdora overall at default 220 x 80 x 280 mm, 190g kraft 0.26 mm', () => {
        const result = generateDieline(params);
        expect(result.overallSize.width).toBeCloseTo(619.74, 3);
        expect(result.overallSize.height).toBeCloseTo(340, 3);
        const xs = result.panels.flatMap(p => p.polygon.map(q => q.x));
        const ys = result.panels.flatMap(p => p.polygon.map(q => q.y));
        expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(619.74, 3);
        expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(340, 3);
    });

    it('matches Pacdora overall on every selectable material subcategory, in sequence', () => {
        // Read on Pacdora 2026-12-24 at 220 x 80 x 280, White then Kraft then Art (corrugated
        // all greyed, left alone): sheet width is 620 - t, height 340 in every material, and
        // the panel geometry itself moves with t, not only the dimension label.
        const cases: [string, number, number][] = [
            ['white-210g', 0.27, 619.73],
            ['white-250g', 0.35, 619.65],
            ['white-custom at 0.4 (range 0.1-0.4)', 0.4, 619.6],
            ['kraft-120g', 0.14, 619.86],
            ['kraft-190g', 0.26, 619.74],
            ['kraft-250g', 0.33, 619.67],
            ['art-200g', 0.2, 619.8],
            ['art-350g', 0.32, 619.68],
        ];
        for (const [material, thickness, width] of cases) {
            const result = generateDieline({ ...params, thickness });
            const xs = result.panels.flatMap(p => p.polygon.map(q => q.x));
            const ys = result.panels.flatMap(p => p.polygon.map(q => q.y));
            expect([material, result.overallSize.width, result.overallSize.height]).toEqual([
                material, expect.closeTo(width, 3), expect.closeTo(340, 3),
            ]);
            expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(width, 3);
            expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(340, 3);
        }
    });

    it('draws the DXF gusset Vs and peak horizontals exactly (asymmetric, no overshoot)', () => {
        const segs = creases(params);
        // Left gusset is 79.74 wide (80 - 0.26), so its V peaks at y 240.13, 45 degrees.
        expect(has(segs, [0, 280], [39.87, 240.13])).toBe(true);
        expect(has(segs, [39.87, 240.13], [79.74, 280])).toBe(true);
        // Right gusset is the full 80 wide: peak y 240.
        expect(has(segs, [299.74, 280], [339.74, 240])).toBe(true);
        expect(has(segs, [339.74, 240], [379.74, 280])).toBe(true);
        // Peak horizontals: left half of the left gusset only; from the right gusset centre
        // across back + glue to the right cut edge. The other halves have none.
        expect(has(segs, [0, 240.13], [39.87, 240.13])).toBe(true);
        expect(has(segs, [339.74, 240], [619.74, 240])).toBe(true);
        expect(segs.some(s => s[0][1] === 240.13 && s[1][1] === 240.13 && s[1][0] > 39.87)).toBe(false);
        expect(segs.some(s => s[0][1] === 240 && s[1][1] === 240 && s[0][0] < 339.74)).toBe(false);
        // Nothing is drawn outside the sheet (the old back run ended at x 639.74).
        expect(segs.every(s => s.every(([x, y]) => x >= 0 && x <= 619.74 && y >= 0 && y <= 340))).toBe(true);
    });

    it('draws the glue diagonal above the bottom crease, as the DXF, and none below it', () => {
        const segs = creases(params);
        expect(has(segs, [599.74, 280], [619.74, 260])).toBe(true);
        expect(has(segs, [599.74, 280], [619.74, 300])).toBe(false);
    });

    it('cuts the arc holes at the exact DXF centre, bbox and chord', () => {
        const result = generateDieline(params);
        for (const [id, cx] of [['front', 189.74], ['back', 489.74]] as const) {
            const hole = result.panels.find(p => p.id === id)!.holes![0];
            const xs = hole.map(q => q.x);
            const ys = hole.map(q => q.y);
            // 80 wide x 35 tall, centre 45 below the top edge, chord at y 60.
            expect(Math.min(...xs)).toBeCloseTo(cx - 40, 3);
            expect(Math.max(...xs)).toBeCloseTo(cx + 40, 3);
            expect(Math.min(...ys)).toBeCloseTo(25, 3);
            expect(Math.max(...ys)).toBeCloseTo(60, 3);
            const at = (x: number, y: number) => hole.some(q => Math.abs(q.x - x) < 0.001 && Math.abs(q.y - y) < 0.001);
            expect(at(cx, 25)).toBe(true); // ellipse top
            expect(at(cx - 40, 45)).toBe(true); // arc/ellipse join
            expect(at(cx + 40, 45)).toBe(true);
            // Chord endpoints cx +/- sqrt(40^2 - 15^2) = cx +/- 37.080992, rounded to 0.001.
            expect(at(cx - 37.081, 60)).toBe(true);
            expect(at(cx + 37.081, 60)).toBe(true);
            // Finely sampled: polyline length within 0.01 of the true curve (201.798).
            const length = hole.reduce((sum, q, i) => {
                const next = hole[(i + 1) % hole.length];
                return sum + Math.hypot(next.x - q.x, next.y - q.y);
            }, 0);
            expect(length).toBeGreaterThan(201.79);
            expect(length).toBeLessThan(201.81);
        }
    });

    it('stays parametric in thickness and L/W/D', () => {
        // t = 0.5: first gusset 79.5 wide, peak y 240.25, sheet 619.5 wide.
        const thick = { ...params, thickness: 0.5 };
        expect(generateDieline(thick).overallSize.width).toBeCloseTo(619.5, 3);
        const thickSegs = creases(thick);
        expect(has(thickSegs, [0, 280], [39.75, 240.25])).toBe(true);
        expect(has(thickSegs, [0, 240.25], [39.75, 240.25])).toBe(true);
        expect(has(thickSegs, [339.5, 240], [619.5, 240])).toBe(true);
        expect(has(thickSegs, [599.5, 280], [619.5, 260])).toBe(true);
        // 240 x 100 x 300 at t = 0.26: sheet 699.74 x 375, peaks 250.13 (left) and 250 (right).
        const big = { ...params, length: 240, width: 100, depth: 300 };
        const bigResult = generateDieline(big);
        expect(bigResult.overallSize.width).toBeCloseTo(699.74, 3);
        expect(bigResult.overallSize.height).toBeCloseTo(375, 3);
        const bigSegs = creases(big);
        expect(has(bigSegs, [0, 300], [49.87, 250.13])).toBe(true);
        expect(has(bigSegs, [0, 250.13], [49.87, 250.13])).toBe(true);
        expect(has(bigSegs, [389.74, 250], [699.74, 250])).toBe(true);
        expect(has(bigSegs, [679.74, 300], [699.74, 280])).toBe(true);
    });

    it('shows arc-specific Flap Details SL80 SA20 SB15 SY25 G20 F1=60 bleed3', () => {
        const groups = flapGroups(params);
        expect(groups.map(g => g.size)).toEqual(['slotLength', 'glue', 'dust', 'bleed']);
        expect(groups[0].label).toContain('SL');
        expect(groups[0].more.map(f => f.code)).toEqual(['SA', 'SB', 'SY']);
        expect(groups[1].label).toContain('G');
        expect(groups[2].label).toContain('F1');
        const fields = flapFields(params);
        expect([fields.slotLength.value, fields.slotHeight.value, fields.slotWidth.value, fields.slotDepth.value,
            fields.glue.value, fields.dust.value, fields.bleed.value]).toEqual([80, 20, 15, 25, 20, 60, 3]);
        // Plain bag keeps its hem/rope-hole details, no arc codes.
        expect(flapGroups({ ...params, options: {} }).flatMap(g => [g.size, ...g.more.map(f => f.key)])).not.toContain('slotLength');
    });

    it('draws construction marks without hem panels (no crash) and a full bleed outline', () => {
        const result = generateDieline(params);
        const groups = flapGroups(params);
        const fields = flapFields(params);
        for (const focus of [null, 'tuck', 'glue', 'dust', 'bleed'] as const) {
            expect(() => constructionMarks(result, params, groups, fields, focus, false)).not.toThrow();
        }
        expect(constructionMarks(result, params, groups, fields, 'tuck', false).map(m => m.key))
            .toEqual(expect.arrayContaining(['slotLength', 'slotHeight', 'slotWidth', 'slotDepth']));
        // Full sheet + 3 mm bleed each side, glue strip included.
        const n = result.bleedPath.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
        const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
        expect(Math.min(...xs)).toBeCloseTo(-3, 3);
        expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(625.74, 3);
        expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(346, 3);
        expect(result.bleed).toBe(3);
        // Geometry preserved: width 620 - t and total crease length unchanged.
        const creaseTotal = result.creasePaths.reduce((sum, path) => {
            const v = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
            let s = sum;
            for (let i = 2; i + 1 < v.length; i += 2) s += Math.hypot(v[i] - v[i - 2], v[i + 1] - v[i - 1]);
            return s;
        }, 0);
        expect(creaseTotal).toBeCloseTo(3573.21, 1);
    });

    it('shows BB/BC/AB greyed (visible) for arc only, Art 350g on', () => {
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
            expect(boxStock(params, slug)).toBe('greyed');
            expect(boxStock({ ...params, options: {} }, slug)).toBe('none');
        }
        const items = pickerMaterialGroups(params).flatMap(g => g.items);
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
            expect(items.find(i => i.value === slug)?.disabled).toBe(true);
        }
        expect(items.find(i => i.value === 'art-350g')?.disabled).toBe(false);
    });

    it('leaves the plain shopping bag (no arc option) unchanged', () => {
        const segs = creases({ ...params, options: {} });
        // Hem shifts the sheet down 40: back peak run and the below-crease glue diagonal stay
        // exactly as the generic bag draws them.
        expect(has(segs, [259.74, 280], [559.74, 280])).toBe(true);
        expect(has(segs, [599.74, 320], [619.74, 340])).toBe(true);
    });
});
