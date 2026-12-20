import { describe, expect, it } from 'vitest';
import { bounds, generateDieline } from './index';
import { arcDetails } from '@/components/editor/arcOverlapMeasurements';
import type { BoxParams } from '@/types/design';

const params: BoxParams = { style:'reverse-tuck', length:163.5, width:62, depth:208, thickness:1.5, unit:'mm', construction:'folding', options:{arcOverlap:true}, flapSizes:{glue:5,bleed:5} };
describe('Arc overlap supplied DXF', () => {
    it('uses the 34 cut lines, 30 circular arcs and 12 fold lines from the reference', () => {
        const result = generateDieline(params);
        expect(result.cutPath.match(/M/g)).toHaveLength(64);
        expect(result.cutPath.match(/ A/g)).toHaveLength(30);
        expect(result.creasePaths).toHaveLength(12);
        expect(result.bleed).toBe(5);
        expect(arcDetails(params).find((item) => item.key === 'bleed')?.value).toBe(5);
    });
    it('keeps parametric geometry for other sizes', () => {
        const result = generateDieline({ ...params, length:170 });
        expect(result.cutPath.match(/ A/g) ?? []).toHaveLength(0);
    });
    // Pacdora 109020 (163.5 × 62 × 208 mm, manufacture size mode) redrawn at each caliper, read from
    // its dieline SVG: sheet extent, front and last side wall widths, glue flap width and the step
    // between neighbouring walls' creases. 1.5 mm is the captured reference (507 × 327 mm).
    it.each([
        [0.8, 508.4, 328, 162.7, 61.2, 59, 0.8],
        [1, 508, 328, 162.5, 61, 59, 1],
        [1.2, 507.6, 328, 162.3, 60.8, 59, 1.2],
        [1.4, 507.2, 328, 162.1, 60.6, 59, 1.4],
        [1.8, 505.4, 326.4, 161.7, 60.2, 58, 1],
        [2, 505, 326, 161.5, 60, 58, 1],
        [2.5, 503, 324, 161, 59.5, 57, 1.5],
        [3, 501, 322, 160.5, 59, 56, 2],
    ])('follows the board thickness as Pacdora does at %s mm', (thickness, width, height, front, side, glue, step) => {
        const result = generateDieline({ ...params, thickness });
        const box = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        const wide = (id: string) => box(id).maxX - box(id).minX;
        expect(result.overallSize.width).toBeCloseTo(width, 5);
        expect(result.overallSize.height).toBeCloseTo(height, 5);
        expect(wide('back')).toBeCloseTo(163.5, 5);
        expect(wide('side-1')).toBeCloseTo(62, 5);
        expect(wide('front')).toBeCloseTo(front, 5);
        expect(wide('side-2')).toBeCloseTo(side, 5);
        expect(wide('glue')).toBeCloseTo(glue, 5);
        expect(box('back').maxY - box('back').minY).toBeCloseTo(208, 5);
        expect(box('front').minY - box('back').minY).toBeCloseTo(step, 5);
        expect(box('side-1').minY - box('back').minY).toBeCloseTo(2 * step, 5);
        expect(result.cutPath).not.toBe(generateDieline(params).cutPath);
        expect(result.cutPath + result.creasePaths.join('')).not.toMatch(/NaN/);
    });
    it('gives each thickness its own outline', () => {
        const paths = [0.8, 1, 1.5, 2, 3].map((thickness) => generateDieline({ ...params, thickness }).cutPath);
        expect(new Set(paths).size).toBe(paths.length);
    });
});
