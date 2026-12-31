import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams } from '@/types/design';
import { generateDieline, hasOverallSize } from './index';

const box = (length: number, width: number, depth: number, thickness = 0.5) => ({
    style: 'gift-drawer-insert', giftTrayDrawer128091: true, construction: 'folding', unit: 'mm', length, width, depth, thickness, measuredEditorStock: 'white-350g',
}) as BoxParams;

/** Pacdora 128091 in its editor, Manufacture dimensions: what outsideArrowData and sizeArrowData name, read by script on 2026-12-31. */
describe('128091 on the sheet', () => {
    // [L, W, H, board, tray width and height, sleeve width and height]
    it.each([
        [120, 60, 160, 0.5, 308.5, 375.5, 161, 381.5], [120, 60, 160, 0.2, 309.4, 375.5, 160.4, 381.5], [200, 60, 160, 0.5, 328.5, 538.5, 161, 544.5],
        [120, 90, 160, 0.5, 368.5, 435.5, 161, 441.5], [120, 60, 250, 0.5, 398.5, 375.5, 251, 381.5], [60, 40, 50, 0.5, 154.5, 212.5, 51, 218.5],
        [120, 60, 160, 1.5, 308.5, 375.5, 161, 382.5], [200, 100, 160, 3, 408.5, 618.5, 161, 627.5],
    ])('names the overall sizes of both pieces at %s x %s x %s on %s mm', (length, width, depth, t, ...sizes) => {
        const params = box(length, width, depth, t);
        expect(hasOverallSize(params)).toBe(true);
        const specs = buildOverallDimensionSpecs(generateDieline(params));
        expect(specs.map((s) => s.orientation)).toEqual(['horizontal', 'vertical', 'horizontal', 'vertical']);
        specs.forEach((s, i) => expect(s.valueMm).toBeCloseTo(sizes[i], 1));
    });

    it.each(['outside', 'inside'] as const)('marks the three sizes on the tray (%s)', (side) => {
        const params = box(120, 60, 160);
        const specs = pickBasicDimensions(generateDieline(params), side, params);
        expect(specs.map((s) => [s.orientation, Math.round(s.valueMm * 100) / 100])).toEqual([['horizontal', 160], ['vertical', 120], ['vertical', 60]]);
    });

    it('leaves 128150, of the same style, without', () => expect(hasOverallSize({ style: 'gift-drawer-insert' })).toBe(false));
});
