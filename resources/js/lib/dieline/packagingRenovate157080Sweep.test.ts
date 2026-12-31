import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { extractPart, generateDieline } from './index';

/**
 * Pacdora 157080 authoritative design-area sweep, 2026-12-23: every enabled
 * grade selected one by one at Manufacture 150 x 60 x 60. Overall sheet,
 * Box piece and Sleeve piece must match per grade (E/B width was previously
 * extrapolated to 393/420; Pacdora shows 387/384).
 */
const seed: BoxParams = {
    style: 'flip-top-renovate', length: 150, width: 60, depth: 60,
    thickness: 0.5, unit: 'mm', construction: 'folding',
};
const fresh = catalogueMeasurement(seed, 'packaging-renovate-box')!.params;

// [stock, caliper, sheet width, sheet height]
const SWEEP: [string, number, number, number][] = [
    ['white-210g', 0.27, 385.46, 398.66],
    ['white-250g', 0.35, 385.3, 398.9],
    ['white-300g', 0.42, 385.16, 399.11],
    ['white-350g', 0.5, 385, 399.35],
    ['white-custom', 0.5, 385, 399.35],
    ['white-400g', 0.55, 384.9, 399.5],
    ['kraft-190g', 0.26, 385.48, 398.63],
    ['kraft-250g', 0.33, 385.34, 398.84],
    ['kraft-350g', 0.46, 385.08, 399.23],
    ['kraft-custom', 0.5, 385, 399.35],
    ['art-200g', 0.2, 385.6, 398.45],
    ['art-350g', 0.32, 385.36, 398.81],
    ['art-custom', 0.2, 385.6, 398.45],
    ['corrugated-n', 1, 384, 400.85],
    ['corrugated-f', 1.2, 387.6, 401.45],
    ['corrugated-e', 1.5, 387, 402.35],
    ['corrugated-b', 3, 384, 406.85],
    ['corrugated-custom', 1.5, 387, 402.35],
];

describe('157080 design-area sweep calibration', () => {
    it('every enabled grade: exact caliper, sheet, Box and Sleeve piece sizes', () => {
        for (const [stock, t, width, height] of SWEEP) {
            expect(catalogueCaliper(fresh, stock), stock).toBeCloseTo(t, 6);
            const params = drawingForMaterial({ ...fresh, thickness: t }, stock);
            const r = generateDieline(params);
            expect(r.overallSize.width, `${stock} sheet width`).toBeCloseTo(width, 6);
            expect(r.overallSize.height, `${stock} sheet height`).toBeCloseTo(height, 2); // sweep display precision
            // DXF 2026-12-24 per flute: gap 6 paper/N, 10 F/E/B;
            // sleeve totals N268 F270.8 E275 B296. Paper is 254.5+14t in
            // Pacdora's own drawings of 2026-12-30 (0.2, 0.27, 0.35, 0.42,
            // 0.5, 0.55 mm read), not the 259.5+4t assumed before.
            const gap = t > 1 ? 10 : 6;
            const box = extractPart(r, 'tray').overallSize;
            expect(box.width, `${stock} box width`).toBeCloseTo(width - 90 - gap, 6);
            expect(box.height, `${stock} box height`).toBeCloseTo(height, 2);
            const sleeve = extractPart(r, 'sleeve').overallSize;
            const sleeveH = ({ 1: 268, 1.2: 270.8, 1.5: 275, 3: 296 } as Record<number, number>)[t] ?? 254.5 + 14 * t;
            expect(sleeve.width, `${stock} sleeve width`).toBeCloseTo(90, 6);
            expect(sleeve.height, `${stock} sleeve height`).toBeCloseTo(sleeveH, 6);
        }
    }, 60000);

    it('B-flute DXF: Box 284x406.85 Sleeve 90x296; B2.5 Box 285x405.35 Sleeve 90x289', () => {
        const r = generateDieline(drawingForMaterial({ ...fresh, thickness: 3 }, 'corrugated-b'));
        expect(extractPart(r, 'tray').overallSize.width).toBeCloseTo(284, 6);
        expect(extractPart(r, 'tray').overallSize.height).toBeCloseTo(406.85, 2);
        expect(extractPart(r, 'sleeve').overallSize).toEqual({ width: 90, height: 296 });
        const r25 = generateDieline({ ...fresh, thickness: 2.5 });
        expect(r25.overallSize.width).toBeCloseTo(385, 6);
        expect(extractPart(r25, 'tray').overallSize.width).toBeCloseTo(285, 6);
        expect(extractPart(r25, 'tray').overallSize.height).toBeCloseTo(405.35, 2);
        expect(extractPart(r25, 'sleeve').overallSize).toEqual({ width: 90, height: 289 });
    });
    it('corrugated DXF rows: lid fixed, hinge allowances, tabs, wing, bottom steps', () => {
        // Per-flute DXFs 2026-12-24 (N/F/E/B2.5/B3): lid row stays 84.853,
        // base/front hinge strips are 2t, sleeve top and tab/slot/wing/
        // bottom-step points below are read off those files.
        const cases = [
            // stock, t, colX, sleeveTop, tabOuterX, slotVertX, slotMouthX, wingTopY, bottomStepX
            ['corrugated-n', 1, 165, 32.103, 156, 165.5, 166.5, 219.853, 168.034],
            ['corrugated-f', 1.2, 168.8, 31.103, 160, 169.5, 170.5, 220.253, 172.034],
            ['corrugated-e', 1.5, 168.5, 29.603, 160, 169, 171, 220.853, 172.034],
            ['corrugated-b', 2.5, 167.5, 24.603, 160, 168.5, 171.5, 222.853, 173.268],
            ['corrugated-b', 3, 167, 22.103, 160, 168, 172, 223.853, 173.268],
        ] as const;
        for (const [stock, t, colX, sleeveTop, tabOuterX, slotVertX, slotMouthX, wingTopY, bottomStepX] of cases) {
            const r = generateDieline(drawingForMaterial({ ...fresh, thickness: t }, stock));
            const panel = (id: string) => r.panels.find((q) => q.id === id)!;
            const lid = panel('lid').polygon;
            expect(Math.max(...lid.map((q) => q.y)) - Math.min(...lid.map((q) => q.y)), `${stock} lid`).toBeCloseTo(84.853, 3);
            expect(Math.min(...lid.map((q) => q.x)), `${stock} colX`).toBeCloseTo(colX, 3);
            expect(Math.min(...panel('sleeve-1').polygon.map((q) => q.y)), `${stock} sleeve top`).toBeCloseTo(sleeveTop, 2);
            expect(Math.min(...panel('wall-top-tab-left').polygon.map((q) => q.x)), `${stock} tab outer`).toBeCloseTo(tabOuterX, 3);
            const slot = panel('wall-top').slits!;
            expect(Math.min(...slot.map((q) => Math.min(q.a.x, q.b.x))), `${stock} slot`).toBeCloseTo(slotVertX, 3);
            expect(Math.max(...slot.filter((q) => q.a.x < colX + 10).map((q) => Math.max(q.a.x, q.b.x))), `${stock} slot mouth`).toBeCloseTo(slotMouthX, 3);
            expect(Math.min(...panel('wing-left').polygon.map((q) => q.y)), `${stock} wing top`).toBeCloseTo(wingTopY, 3);
            expect(panel('bottom-flap').polygon.some((q) => Math.abs(q.x - bottomStepX) < 0.01), `${stock} bottom step`).toBe(true);
            // Wall folds inset t from the column (x170 B-flute), so the
            // side tabs stay 10 wide on every flute — inset 0 made them
            // narrow triangles and the walls L wide (screenshot 2026-12-28).
            const wall = panel('wall-top').polygon;
            expect(Math.max(...wall.map((q) => q.x)) - Math.min(...wall.map((q) => q.x)), `${stock} wall width`).toBeCloseTo(150 - 2 * t, 3);
            const tab = panel('wall-top-tab-left').polygon;
            expect(Math.max(...tab.map((q) => q.x)) - Math.min(...tab.map((q) => q.x)), `${stock} tab width`).toBeGreaterThan(9.9);
            // Base bottom crease sits on the front-wall fold (yWall3).
            const baseCreases = panel('base').creases!;
            expect(Math.max(...baseCreases.map((c) => c.a.y)), `${stock} base crease`).toBeCloseTo(217.853 + 60 + 2 * t, 3);
        }
    });
});
