import { describe, expect, it } from 'vitest';
import { generateDieline } from './index';
import type { BoxParams } from '@/types/design';

const params: BoxParams = { style:'reverse-tuck', length:160, width:160, depth:160, thickness:.5, unit:'mm', construction:'folding', options:{bottom:'snap-lock',partyFavor:true}, flapSizes:{glue:25,bleed:3} };
describe('Party Favor supplied DXF', () => {
    it('uses its cut, circular arc, fold and connected bleed geometry at the reference size', () => {
        const result=generateDieline(params);
        expect(result.cutPath.match(/M/g)).toHaveLength(95);
        expect(result.cutPath.match(/ A/g)).toHaveLength(47);
        expect(result.creasePaths).toHaveLength(18);
        expect(result.bleedPath.match(/ Q/g)).toHaveLength(54);
        expect(result.bleedPath).toContain(' Z');
    });
    it('keeps parametric paths when dimensions change', () => {
        const result=generateDieline({...params,length:165});
        expect(result.cutPath.match(/ A/g) ?? []).toHaveLength(0);
    });
    it('redraws thin paperboard and restores the captured outline when switched back', () => {
        const reference = generateDieline(params);
        const white = generateDieline({ ...params, thickness: .42 });
        const kraft = generateDieline({ ...params, thickness: .33 });
        expect(kraft.cutPath).not.toBe(white.cutPath);
        expect(white.cutPath).not.toBe(reference.cutPath);
        expect(generateDieline(params).cutPath).toBe(reference.cutPath);
    });

    // Live Pacdora 112030, 160 × 160 × 160 mm, Manufacture dimensions.
    // Store unrounded dimensions (the browser displays two decimal places).
    it.each([
        [.20, 664.5, 471.75], [.26, 664.5, 471.675], [.27, 664.5, 471.6625],
        [.32, 664.5, 471.6], [.33, 664.5, 471.5875], [.35, 664.5, 471.5625],
        [.42, 664.5, 471.475], [.46, 664.5, 471.425], [.50, 664.5, 471.375],
        [.55, 664.5, 471.3125], [.80, 664, 471], [1, 664, 470.75],
        [1.2, 664, 470.5], [1.5, 664, 470.125], [2.2, 664, 469.25], [3, 664, 468.25],
    ])('matches live dimensions and heart crease/slot at %s mm', (thickness, width, height) => {
        const result = generateDieline({ ...params, thickness });
        const heart = result.panels.find((p) => p.id === 'party-heart-0')!;
        expect(result.overallSize.width).toBeCloseTo(width, 5);
        expect(Math.abs(result.overallSize.height - height)).toBeLessThan(.001);
        expect(Math.max(...heart.polygon.map((p) => p.y)) - heart.creases![0].a.y).toBeCloseTo(80 - thickness / 2, 5);
        const opening = heart.holes![0];
        expect(Math.max(...opening.map((p) => p.x)) - Math.min(...opening.map((p) => p.x))).toBeCloseTo(Math.max(2, 2 * thickness + .5), 5);
        const last = result.panels.find((p) => p.id === 'side-2')!.polygon.map((p) => p.x);
        expect(Math.max(...last) - Math.min(...last)).toBeCloseTo(thickness >= .8 ? 159 : 159.5, 5);
        expect(result.cutPath).not.toMatch(/NaN/);
    });
});
