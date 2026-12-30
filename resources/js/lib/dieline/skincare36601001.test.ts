import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { generateDieline, sheetBoxes } from './index';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import {
    isSkincare36601001,
    skincareBoardPatch,
    skincareDisplayValue,
    skincareManufactureValue,
    skincareSizeMode,
    skincareSizeModePatch,
} from './skincare36601001Size';

const params = products.find(p => p.slug === 'skincare-box-with-lid')!.params as BoxParams;
// The DXF pieces were drawn at a 2.1 mm board; Pacdora's default board is 2 mm.
const dxfParams: BoxParams = { ...params, thickness: 2.1, rigid: { ...params.rigid!, boardThickness: 2.1 } };

function pieceSize(part: string, p: BoxParams = dxfParams) {
    const panels = generateDieline(p).panels.filter(panel => panel.part === part);
    const xs = panels.flatMap(panel => panel.polygon.map(q => q.x));
    const ys = panels.flatMap(panel => panel.polygon.map(q => q.y));
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

const shown = (p: BoxParams) => [
    skincareDisplayValue(p, 'length'),
    skincareDisplayValue(p, 'width'),
    skincareDisplayValue(p, 'depth'),
];

describe('Skincare box with lid (36601001)', () => {
    it('defaults to a 2 mm board in manufacture dimensions', () => {
        expect(params.thickness).toBe(2);
        expect(params.rigid?.boardThickness).toBe(2);
        expect(skincareSizeMode(params)).toBe('manufacture');
        expect(shown(params)).toEqual([200, 130, 60]);
    });

    it.each([
        ['base-board', 320, 250],
        ['base', 370.95, 300.95],
        ['lid-board', 329.8, 259.8],
        ['lid', 380.75, 310.76],
    ])('matches DXF piece size for %s at the explicit 2.1 mm fixture', (part, w, h) => {
        const [pw, ph] = pieceSize(part as string);
        expect(pw).toBeCloseTo(w as number, 2);
        expect(ph).toBeCloseTo(h as number, 2);
    });

    it('marks 200 x 130 x 60 on the hard board paper of bottom box only', () => {
        const dims = pickBasicDimensions(generateDieline(params), 'outside', params);
        expect(dims.map(d => [d.orientation, d.valueMm])).toEqual([
            ['horizontal', 200],
            ['vertical', 130],
            ['vertical', 60],
        ]);
    });

    it('gives overall arrows and stats per piece, not the combined sheet', () => {
        const result = generateDieline(params);
        const boxes = sheetBoxes(result);
        expect(boxes.map(b => b.part)).toEqual(['base-board', 'base', 'lid-board', 'lid']);
        expect(boxes.map(b => [Number(b.width.toFixed(2)), Number(b.height.toFixed(2))])).toEqual([
            [320, 250],
            [370.55, 300.55],
            [329.4, 259.4],
            [379.95, 309.96],
        ]);
        const specs = buildOverallDimensionSpecs(result);
        expect(specs).toHaveLength(8);
        expect(specs.map(s => Number(s.valueMm.toFixed(2)))).toEqual([
            320, 250, 370.55, 300.55, 329.4, 259.4, 379.95, 309.96,
        ]);
        // No combined-sheet arrow.
        expect(specs.some(s => Math.abs(s.valueMm - result.overallSize.width) < 0.01)).toBe(false);
        expect(specs.some(s => Math.abs(s.valueMm - result.overallSize.height) < 0.01)).toBe(false);
    });

    // Outer = manufacture + (4t + 1.95, 4t + 1.95, 2t + 0.45); inner = manufacture.
    it('shows the inner and outer sizes for a manufacture size at t = 2 mm', () => {
        expect(shown({ ...params, skincareSizeMode: 'inner' })).toEqual([200, 130, 60]);
        expect(shown({ ...params, skincareSizeMode: 'outer' })).toEqual([209.95, 139.95, 64.45]);
    });

    it('keeps the entered numbers when switching mode and moves the stored manufacture size', () => {
        const inner = { ...params, ...skincareSizeModePatch(params, 'inner') };
        expect(inner.skincareSizeMode).toBe('inner');
        expect([inner.length, inner.width, inner.depth]).toEqual([200, 130, 60]);
        expect(shown(inner)).toEqual([200, 130, 60]);

        const outer = { ...inner, ...skincareSizeModePatch(inner, 'outer') };
        expect([outer.length, outer.width, outer.depth]).toEqual([190.05, 120.05, 55.55]);
        expect(shown(outer)).toEqual([200, 130, 60]);

        const back = { ...outer, ...skincareSizeModePatch(outer, 'manufacture') };
        expect([back.length, back.width, back.depth]).toEqual([200, 130, 60]);
    });

    it('commits an entered outer value as manufacture = outer - (4t + 1.95, 4t + 1.95, 2t + 0.45)', () => {
        expect(skincareManufactureValue(params, 'length', 209.95, 'outer')).toBe(200);
        expect(skincareManufactureValue(params, 'width', 139.95, 'outer')).toBe(130);
        expect(skincareManufactureValue(params, 'depth', 64.45, 'outer')).toBe(60);
        expect(skincareManufactureValue(params, 'length', 200, 'inner')).toBe(200);
    });

    it('keeps the displayed outer size when the board thickness changes', () => {
        const outer = { ...params, ...skincareSizeModePatch(params, 'outer') };
        const thicker = { ...outer, ...skincareBoardPatch(outer, 3) };
        expect(thicker.thickness).toBe(3);
        expect(thicker.rigid?.boardThickness).toBe(3);
        expect([thicker.length, thicker.width, thicker.depth]).toEqual([186.05, 116.05, 53.55]);
        expect(shown(thicker)).toEqual([200, 130, 60]);
    });

    it('gates on the skincareLid option only', () => {
        expect(isSkincare36601001(params)).toBe(true);
        expect(isSkincare36601001({ ...params, options: undefined })).toBe(false);
        expect(isSkincare36601001({ ...params, options: { skincareLid: false } })).toBe(false);
        expect(isSkincare36601001(null)).toBe(false);
    });
});
