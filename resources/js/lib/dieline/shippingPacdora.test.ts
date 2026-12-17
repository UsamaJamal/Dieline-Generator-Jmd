import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';
import { flapFields, flapGroups } from './flaps';

const box = (length: number, width: number, depth: number, extra: Partial<BoxParams> = {}): BoxParams => ({
    style: 'rsc',
    length,
    width,
    depth,
    thickness: 3,
    unit: 'mm',
    construction: 'corrugated',
    ...extra,
});

function extent(params: BoxParams, id: string) {
    const panel = generateDieline(params).panels.find((p) => p.id === id)!;
    const xs = panel.polygon.map((p) => p.x);
    const ys = panel.polygon.map((p) => p.y);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

describe('shipping box against Pacdora', () => {
    const reference = box(434, 214, 180);

    it('has the overall size of the 17.0866 × 8.4252 × 7.0866 in box in 0.1181 in B-flute', () => {
        const mm = generateDieline(reference).overallSize;
        expect(mm.width).toBeCloseTo(1340, 3); // 52.7559 in
        expect(mm.height).toBeCloseTo(396, 3); // 15.5906 in
        const inches = generateDieline(box(17.0866, 8.4252, 7.0866, { thickness: 0.1181, unit: 'in' })).overallSize;
        expect(inches.width / 25.4).toBeCloseTo(52.7559, 3);
        expect(inches.height / 25.4).toBeCloseTo(15.5906, 3);
    });

    it('has a 45 mm glue flap, walls of exactly the sizes asked for and a last wall 1 mm narrower', () => {
        expect(extent(reference, 'glue')).toMatchObject({ x0: 0, x1: 45 });
        expect(extent(reference, 'back')).toMatchObject({ x0: 45, x1: 479, y0: 108, y1: 288 });
        expect(extent(reference, 'side-1')).toMatchObject({ x0: 479, x1: 693, y0: 110, y1: 286 });
        expect(extent(reference, 'front')).toMatchObject({ x0: 693, x1: 1127 });
        expect(extent(reference, 'side-2')).toMatchObject({ x0: 1127, x1: 1340 });
    });

    it('exposes and applies the RSC flap details', () => {
        const fields = flapFields(reference);
        expect(flapGroups(reference).map((g) => g.label)).toEqual(['Glue flap', 'Main closure', 'Side closure', 'Shared flap', 'Layer fold']);
        expect([fields.glue.value, fields.rscMain.value, fields.rscSide.value, fields.rscShared.value, fields.rscFold.value]).toEqual([45, 108, 110, 3, 2]);
        const edited = box(434, 214, 180, { flapSizes: { glue: 35, rscMain: 95, rscSide: 100, rscShared: 4, rscFold: 3 } });
        expect(extent(edited, 'glue').x1).toBe(35);
        expect(extent(edited, 'top-back').y1 - extent(edited, 'top-back').y0).toBe(95);
        expect(extent(edited, 'top-side-1').y1 - extent(edited, 'top-side-1').y0).toBe(100);
        expect(flapFields(edited).rscShared.value).toBe(4);
        expect(generateDieline(edited).sizes?.foldOffset).toBe(3);
    });

    it('has 6 mm slots between flaps that end level', () => {
        expect(extent(reference, 'top-back')).toMatchObject({ x0: 48, x1: 476, y0: 0, y1: 108 });
        expect(extent(reference, 'top-side-1')).toMatchObject({ x0: 482, x1: 690, y0: 0, y1: 110 });
        expect(extent(reference, 'bottom-front')).toMatchObject({ x0: 696, x1: 1124, y0: 288, y1: 396 });
        expect(generateDieline(reference).bleed).toBe(5);
    });

    it('draws the half slotted box of the FEFCO 0312 file (304 × 304 × 244)', () => {
        const half = box(304, 304, 244, { style: 'half-slotted' });
        const size = generateDieline(half).overallSize;
        expect(size.width).toBeCloseTo(1260, 3);
        expect(size.height).toBeCloseTo(397, 3);
        // x, y as in the file, less the 496 mm its box is down the sheet.
        expect(extent(half, 'back')).toMatchObject({ x0: 45, x1: 349, y0: 0, y1: 244 });
        expect(extent(half, 'side-1')).toMatchObject({ x0: 349, x1: 653, y0: 0, y1: 242 });
        expect(extent(half, 'bottom-side-1')).toMatchObject({ x0: 349, x1: 653, y0: 242, y1: 397 });
        const glue = generateDieline(half).panels.find((p) => p.id === 'glue')!.polygon;
        expect(Math.min(...glue.filter((p) => p.x < 1).map((p) => p.y))).toBeCloseTo(12.058, 2);
        expect(Math.max(...glue.filter((p) => p.x < 1).map((p) => p.y))).toBeCloseTo(229.942, 2);
        const creases = generateDieline(half).panels.find((p) => p.id === 'bottom-back')!.hinge!;
        expect(Math.min(creases.a.x, creases.b.x)).toBeCloseTo(47.828, 2);
    });

    it('keeps the walls at the sizes asked for on any board and flap kind', () => {
        for (const thickness of [0.4, 1.5, 3, 7]) {
            for (const flaps of ['rsc', 'fol', 'hsc'] as const) {
                const params = box(300, 200, 150, { thickness, options: { flaps } });
                const front = extent(params, 'front');
                const side = extent(params, 'side-1');
                expect(front.x1 - front.x0).toBeCloseTo(300, 6);
                expect(front.y1 - front.y0).toBeCloseTo(150, 6);
                expect(side.x1 - side.x0).toBeCloseTo(200, 6);
            }
        }
    });
});

