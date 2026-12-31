import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { boxMaxThickness, boxStock } from '../three/boxStock';
import { thicknessRange } from '../three/materials';
import { catalogueCaliper, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, resolveFlaps, validateParams } from './index';
import { insertTuckPanels } from './styles/insert-tuck';

/**
 * Pacdora 310190 scratch inspection 2026-12-31: default 302x202x52
 * E1.5 overall 703x560, width L + 8H - 10t, height 2W + 3H, bleed 5
 * measured (re-inspection), no safe line, art greyed, N-BC on,
 * AB+ greyed, clamps L15 W17 H17, pointed flaps at small sizes.
 */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({
    style: 'insert-tuck', length: 302, width: 202, depth: 52, thickness: 1.5,
    unit: 'mm', construction: 'folding', measuredPaperPreset: true,
    measuredEditorStock: 'corrugated-e', ...over,
});

describe('310190 parametric sheet and bleed', () => {
    it.each([0.2, 0.5, 0.8, 1.5, 2.4, 4, 7, 10, 12, 15])('t=%s gives width 718-10t x 560, bleed 5, no safe', (t) => {
        const params = box({ thickness: t, measuredEditorStock: 'corrugated-custom' });
        const sheet = generateDieline(params);
        expect(sheet.overallSize.width).toBeCloseTo(718 - 10 * t, 5);
        expect(sheet.overallSize.height).toBeCloseTo(560, 5);
        expect(sheet.bleed).toBe(5);
        expect(sheet.safePath).toBe('');
        expect(sheet.dxfBleed).toBe(true);
        expect(resolveFlaps(params).bleed).toBe(5);
    });

    it('clamps L15 W17 H17 and pointed tuck at small size', () => {
        expect(validateParams(box({ length: 15, width: 17, depth: 17 }))).toEqual([]);
        expect(validateParams(box({ length: 14 }))).not.toEqual([]);
        expect(validateParams(box({ width: 16 }))).not.toEqual([]);
        expect(validateParams(box({ depth: 16 }))).not.toEqual([]);
        // L < 2H: the 45° mitres meet at a centred apex H - L/2 below
        // the sheet top (pointed flap, as Pacdora small), never a
        // crossed/reversed flat edge. Cut height drops by that much.
        const small = box({ length: 40, width: 30, depth: 30 });
        const tuck = insertTuckPanels(small).find((p) => p.id === 'tuck')!;
        expect(tuck.polygon).toHaveLength(3);
        expect(tuck.polygon[1].x).toBeCloseTo((tuck.polygon[0].x + tuck.polygon[2].x) / 2, 5);
        expect(tuck.polygon[1].y).toBeCloseTo(10, 5);
        expect(generateDieline(small).overallSize).toEqual({ width: 265, height: 140 });
        // W - t < H: side outer flaps point the same way (apex W - t out).
        const narrow = insertTuckPanels(box({ width: 30 })).find((p) => p.id === 'side-right-flap')!;
        expect(narrow.polygon).toHaveLength(3);
        expect(narrow.polygon[1].x - narrow.polygon[0].x).toBeCloseTo(28.5, 5);
        // Flat at/above the thresholds: trapezoid tuck, 4-point outer flap.
        expect(insertTuckPanels(box()).find((p) => p.id === 'tuck')!.polygon).toHaveLength(4);
        expect(insertTuckPanels(box()).find((p) => p.id === 'side-right-flap')!.polygon).toHaveLength(4);
    });

    it('keeps width/height/crease formulas at every 0.1 mm custom step', () => {
        // Custom corrugated 0.8-15 in 0.1 steps at the preset size:
        // overall L + 8H - 10t by 2W + 3H, crease 4L + 12W - 24t
        // (3596 at E1.5, as read 2026-12-31).
        for (let i = 8; i <= 150; i++) {
            const t = i / 10;
            const params = box({ thickness: t, measuredEditorStock: 'corrugated-custom' });
            const size = generateDieline(params).overallSize;
            expect(size.width, `t=${t}`).toBeCloseTo(718 - 10 * t, 5);
            expect(size.height, `t=${t}`).toBeCloseTo(560, 5);
            const crease = insertTuckPanels(params).reduce((sum, p) =>
                sum + (p.hinge ? Math.hypot(p.hinge.b.x - p.hinge.a.x, p.hinge.b.y - p.hinge.a.y) : 0), 0);
            expect(crease, `t=${t}`).toBeCloseTo(4 * 302 + 12 * 202 - 24 * t, 5);
        }
    });

    it('moves the sheet with L, W, H and t together', () => {
        const sheet = generateDieline(box({ length: 400, width: 300, depth: 80, thickness: 2 }));
        expect(sheet.overallSize).toEqual({ width: 1020, height: 840 });
        expect(sheet.panels).toHaveLength(17);
        expect(sheet.creasePaths).toHaveLength(16);
    });

    it('splits lid and base at the partial scores at changed sizes too', () => {
        const panels = insertTuckPanels(box({ length: 400, width: 300, depth: 80, thickness: 2 }));
        expect(panels.find((p) => p.id === 'lid')!.polygon).toHaveLength(8);
        expect(panels.find((p) => p.id === 'base')!.polygon).toHaveLength(6);
    });

    it('honours a bleed the customer set, and keeps the preset', () => {
        const params = box({ thickness: 15, measuredEditorStock: 'corrugated-custom', flapSizes: { bleed: 7 } });
        expect(generateDieline(params).bleed).toBe(7);
        expect(resolveFlaps(params).bleed).toBe(7);
        expect(validateParams(params)).toEqual([]);
    });
});

describe('310190 custom and edited thickness at the preset', () => {
    it.each([
        ['corrugated-custom', 12], ['corrugated-custom', 15],
        ['corrugated-custom', 14.5], ['corrugated-bc', 7], ['white-custom', 0.65],
        ['white-custom', 0.2], ['white-custom', 0.34], ['white-custom', 0.8],
        ['corrugated-custom', 0.8], ['corrugated-custom', 0.9], ['corrugated-bb', 6], ['corrugated-bc', 6.5], 
    ])('%s at %s mm validates and stays Manufacture', (stock, t) => {
        const params = box({ thickness: t, measuredEditorStock: stock });
        expect(validateParams(params)).toEqual([]);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect(generateDieline(params).dxfBleed).toBe(true);
    });

    it('empty options do not drop the preset', () => {
        const params = box({ thickness: 15, measuredEditorStock: 'corrugated-custom', options: {} });
        expect(validateParams(params)).toEqual([]);
        expect(boxStock(params, 'corrugated-bc')).toBe('on');
        expect(boxStock(params, 'corrugated-ab')).toBe('greyed');
        // Changed size keeps custom top 15 and AB+ greyed (menu).
        expect(boxMaxThickness(box({ length: 400 }))).toBe(15);
        expect(boxStock(box({ length: 400 }), 'corrugated-ab')).toBe('greyed');
        expect(boxStock(box({ length: 400 }), 'art-custom')).toBe('greyed');
    });

    it('custom corrugated runs 0.8 to 15 mm at the preset', () => {
        expect(boxMaxThickness(box())).toBe(15);
        expect(thicknessRange(box(), 'corrugated-custom')).toEqual({ min: 0.8, max: 15, fixed: false });
    });
});

describe('310190 material menu', () => {
    it('preset: N-BC + custom on, AB+ and art and kraft-120 greyed', () => {
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c',
            'corrugated-be', 'corrugated-a', 'corrugated-bb', 'corrugated-bc',
            'corrugated-custom', 'white-400g'])
            expect(boxStock(box(), slug), slug).toBe('on');
        for (const slug of ['corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb',
            'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa',
            'art-200g', 'art-350g', 'art-custom', 'kraft-120g'])
            expect(boxStock(box(), slug), slug).toBe('greyed');
    });

    it('the same preset in inches keeps the menu and the 15 mm custom top', () => {
        const inch = (n: number) => Number((n / 25.4).toFixed(4));
        const params = box({ unit: 'in', length: inch(302), width: inch(202), depth: inch(52), thickness: inch(1.5) });
        expect(boxStock(params, 'corrugated-bc')).toBe('on');
        expect(boxStock(params, 'corrugated-ab')).toBe('greyed');
        expect(boxStock(params, 'art-350g')).toBe('greyed');
        expect(generateDieline(params).safePath).toBe('');
        expect(generateDieline(params).bleed).toBe(5);
        expect(boxMaxThickness(params)).toBe(15);
        expect(thicknessRange(params, 'corrugated-custom')?.max).toBe(15);
        expect(catalogueCaliper(params, 'corrugated-custom')).toBe(1.5);
        expect(generateDieline(params).overallSize).toEqual({ width: 703, height: 560 });
    });

    it('custom corrugated range by size: 0.8-3 small, 0.8-15 large; greyed below Custom', () => {
        const small = box({ length: 100, width: 80, depth: 30 });
        expect(boxMaxThickness(small)).toBe(3);
        expect(thicknessRange(small, 'corrugated-custom')).toEqual({ min: 0.8, max: 3, fixed: false });
        expect(boxStock(small, 'corrugated-b')).toBe('on');
        expect(boxStock(small, 'corrugated-c')).toBe('greyed');
        expect(boxStock(small, 'art-157g')).toBe('none');
        const corr = pickerMaterialGroups(box()).find(g => g.group === 'Corrugated Board')!.items;
        const customAt = corr.findIndex(i => i.value === 'corrugated-custom');
        expect(corr.slice(0, customAt).every(i => !i.disabled)).toBe(true);
        expect(corr.slice(customAt + 1).every(i => i.disabled)).toBe(true);
        expect(pickerMaterialGroups(box()).flatMap(g => g.items).some(i => i.value === 'art-157g')).toBe(false);
    });

    it('off-preset triple wall is greyed, never hidden', () => {
        const params = box({ length: 400 });
        for (const slug of ['corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-aaa'])
            expect(boxStock(params, slug), slug).toBe('greyed');
        expect(boxStock(params, 'corrugated-bb')).toBe('on');
    });
});
