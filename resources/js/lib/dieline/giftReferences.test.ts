import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';
import { bounds } from './geometry';
import { interpolateReference } from './styles/reference-paths';

const box = (style: BoxParams['style'], length: number, width: number, depth: number): BoxParams => ({ style, length, width, depth, thickness: style === 'rigid-drawer' ? 2 : .5, unit: 'mm', construction: style === 'rigid-drawer' ? 'rigid' : 'folding' });

describe('gift box reference styles', () => {
    it('extends reference coordinates in the correct direction beyond reversed axes', () => {
        expect(interpolateReference(12, [0, 10], [10, 0])).toBe(-2);
        expect(interpolateReference(-2, [0, 10], [10, 0])).toBe(12);
    });
    it.each([
        ['rigid-drawer', 210, 210, 60], ['barbie-gift', 120, 60, 180],
        ['tray-handles', 91, 61, 41], ['fefco-0409', 305, 202, 62],
        ['house-gift', 140, 125, 105], ['rigid-lid-base', 230, 220, 60],
    ] as const)('generates %s with finite reference paths and panels', (style, l, w, d) => {
        const result = generateDieline(box(style, l, w, d));
        expect(result.panels.length).toBeGreaterThan(3);
        expect(result.cutPath).toBeTruthy();
        expect(result.cutPath).not.toMatch(/NaN|Infinity/);
        expect(result.bleedPath).not.toMatch(/NaN|Infinity/);
        expect(result.creasePaths.length).toBeGreaterThan(0);
    });
    it('keeps the Barbie window on the front panel', () => {
        const result = generateDieline(box('barbie-gift',120,60,180));
        const hole = result.panels.find((p) => p.id === 'front')!.holes![0];
        const b = bounds([hole]);
        expect(b.width).toBeCloseTo(90,0);
        expect(b.height).toBeCloseTo(140,0);
    });
    it('uses the requested house wall dimensions', () => {
        const result = generateDieline(box('house-gift',140,125,105));
        const back = bounds([result.panels.find((p) => p.id === 'back')!.polygon]);
        const side = bounds([result.panels.find((p) => p.id === 'side-1')!.polygon]);
        expect(back.width).toBeCloseTo(140, 2);
        expect(side.width).toBeCloseTo(125, 2);
        expect(back.height).toBeCloseTo(105, 2);
        expect(result.panels.filter((p) => p.holes?.length).length).toBeGreaterThan(0);
    });
    it('provides four sheets for the perfume box', () => {
        const result = generateDieline(box('rigid-lid-base',230,220,60));
        expect(result.parts).toEqual(['base-board','base','lid-board','lid']);
    });
});
