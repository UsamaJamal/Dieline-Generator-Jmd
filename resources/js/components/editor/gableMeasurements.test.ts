import { describe, expect, it } from 'vitest';
import { generateDieline } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { gableDetails, gableMarks } from './gableMeasurements';
const params: BoxParams = { style: 'gable', length: 300, width: 150, depth: 180, thickness: 0.4, unit: 'mm', construction: 'folding' };
describe('gable reference details', () => {
    it('lists all values from the screenshots and the actual bleed', () => {
        const d = gableDetails(params);
        expect(d.map((g) => g.value)).toEqual([45, 30, 75, 25, 30, 3]);
        expect(d.slice(0, 4).map((g) => g.children?.map((v) => v.value))).toEqual([[15], [0, 30, 0, 8, 0, 0.5, 0.3], [13, 100, 38, 30, 0.25, 0.5, 12], [20, 3]]);
        expect(d[0].reference).toBe(true);
        expect(d[5].reference).toBe(false);
    });
    it('places a marker for each expanded group on both sides', () => {
        const result = generateDieline(params);
        for (const group of gableDetails(params).filter((g) => g.children)) {
            const outside = gableMarks(result, params, 'outside', group.key, [group.key]);
            const inside = gableMarks(result, params, 'inside', group.key, [group.key]);
            expect(outside).toHaveLength(group.children!.length + 1 - (group.key === 'gableSnap' ? 2 : 0));
            expect(outside.every((mark) => mark.to || mark.line)).toBe(true);
            const outsidePoint = outside[0].to ?? outside[0].line!.a;
            const insidePoint = inside[0].to ?? inside[0].line!.a;
            expect(insidePoint.x).toBeCloseTo(result.overallSize.width - outsidePoint.x);
        }
    });
    it('shows both snap-lock tongue dimensions as vertical 30 mm arrows', () => {
        const result = generateDieline(params);
        const marks = gableMarks(result, params, 'outside', 'gableSnap', ['gableSnap']);
        for (const key of ['gableSnap', 'gableK3']) {
            const line = marks.find((mark) => mark.key === key)?.line;
            expect(line).toBeDefined();
            expect(line!.a.x).toBeCloseTo(line!.b.x);
            expect(Math.abs(line!.a.y - line!.b.y)).toBeCloseTo(30);
        }
    });
    it('uses arrows for reference features that match the current 300 × 150 × 180 geometry', () => {
        const result = generateDieline(params);
        const handle = gableMarks(result, params, 'outside', 'gableHandle', ['gableHandle']);
        const mating = gableMarks(result, params, 'outside', 'gableMating', ['gableMating']);
        expect(handle.find((mark) => mark.key === 'gableHandle')?.line).toBeDefined();
        expect(handle.find((mark) => mark.key === 'gableSW')?.line).toBeDefined();
        const openingHeight = handle.find((mark) => mark.key === 'gableSD')?.line;
        expect(openingHeight).toBeDefined();
        expect(openingHeight!.a.x).toBeCloseTo(openingHeight!.b.x);
        expect(openingHeight!.b.y).toBeGreaterThan(openingHeight!.a.y);
        expect(mating.find((mark) => mark.key === 'gableHX')?.line).toBeDefined();
    });
    it('measures glue flap horizontally and marks the taper at its upper outside corner', () => {
        const windowParams: BoxParams = { ...params, options: { window: true, bottom: 'snap-lock' } };
        const result = generateDieline(windowParams);
        const marks = gableMarks(result, windowParams, 'outside', 'gableGlue', ['gableGlue']);
        const glue = marks.find((mark) => mark.key === 'gableGlue')!;
        const taper = marks.find((mark) => mark.key === 'gableGT')!;
        expect(glue.text).toBe('45');
        expect(glue.line!.a.y).toBeCloseTo(glue.line!.b.y);
        expect(Math.abs(glue.line!.b.x - glue.line!.a.x)).toBeCloseTo(45);
        expect(taper.text).toBe('15');
        expect(taper.line!.a.x).toBeCloseTo(taper.line!.b.x);
        expect(taper.line!.a.x).toBeCloseTo(glue.line!.a.x);
    });
});
