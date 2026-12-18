import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { doubleDoorManufactureAllowance, extractPart, flapFields, flapGroups, generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';

const params: BoxParams = {
    style: 'rigid-double-door-open', construction: 'rigid', length: 120, width: 100, depth: 40, unit: 'mm', thickness: 1.5,
    rigid: { boardThickness: 1.5, turnIn: 15, lidClearance: 1.4 },
};
const pathLength = (path: string) => svgPathToPolylines(path).reduce((length, { pts, closed }) => {
    let total = length;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (closed && pts.length > 1) total += Math.hypot(pts[0].x - pts.at(-1)!.x, pts[0].y - pts.at(-1)!.y);
    return total;
}, 0);

describe('362080 Double Door Open Luxury Box', () => {
    it('matches the seven supplied sheet sizes, fold lengths and short edge wrap', () => {
        const result = generateDieline(params);
        expect(result.parts).toEqual(['base-board', 'base', 'lid-board', 'lid', 'bottom-board', 'connect-left', 'connect-right']);
        expect(result.parts!.map((key) => {
            const { width, height } = extractPart(result, key).overallSize;
            return [width, height];
        })).toEqual([[206, 186], [240.7, 220.7], [216.2, 234.5], [381.3, 230.6], [124.4, 107.1], [60.4, 107.6], [60.4, 107.6]]);
        expect(result.creasePaths.reduce((length, path) => length + pathLength(path), 0)).toBeCloseTo(5796.5104, 1);
        expect(Math.abs(pathLength(result.cutPath) - 5884.7393)).toBeLessThan(5);
        expect(Math.abs(pathLength(result.bleedPath) - 3162.7969)).toBeLessThan(2);
        expect(result.panels.filter(({ id }) => id.includes('-magnet'))).toHaveLength(2);
    });

    it('shows the manufacture dimensions while storing the inside size', () => {
        const keys = ['length', 'width', 'depth'] as const;
        expect(keys.map((key) => params[key] + doubleDoorManufactureAllowance(params, key))).toEqual([123, 103, 41.5]);
        const imperial = { ...params, unit: 'in' as const, thickness: 1.5 / 25.4, rigid: { boardThickness: 1.5 / 25.4, turnIn: 15 / 25.4 } };
        expect(doubleDoorManufactureAllowance(imperial, 'length') * 25.4).toBeCloseTo(3, 4);
    });

    it('changes each independent wrap and preserves chipboard while editing details', () => {
        const edited = generateDieline({ ...params, flapSizes: { doorInnerTurnIn: 17.5, doorOuterTurnIn: 20, doorConnectionFlap: 20, bleed: 0 } });
        expect(extractPart(edited, 'base').overallSize).toEqual({ width: 245.7, height: 225.7 });
        expect(extractPart(edited, 'lid').overallSize).toEqual({ width: 391.3, height: 240.6 });
        expect(extractPart(edited, 'connect-left').overallSize.width).toBeCloseTo(65.4, 3);
        expect(extractPart(edited, 'connect-right').overallSize.width).toBeCloseTo(65.4, 3);
        expect(extractPart(edited, 'base-board').overallSize).toEqual({ width: 206, height: 186 });
        expect(svgPathToPolylines(edited.bleedPath)).toHaveLength(0);
        expect(svgPathToPolylines(extractPart(edited, 'lid').bleedPath)).toHaveLength(0);
        expect(flapGroups(params).flatMap((g) => [g.size, ...g.more.map((f) => f.key)])).toHaveLength(7);
        const fields = flapFields(params);
        expect([fields.doorInnerTurnIn.value, fields.doorOuterTurnIn.value, fields.doorConnectionFlap.value, fields.bleed.value]).toEqual([15, 15, 15, 3]);
    });

    it('opens and closes without relying on a nonexistent separate liner; 362081 is preserved', () => {
        const result = generateDieline(params);
        const oldParams: BoxParams = { ...params, style: 'rigid-double-door' };
        const old = generateDieline(oldParams);
        const finished = (progress: number) => buildAssembly(params.style, result, progress, 1.5);
        const opened = finished(0), closed = finished(1);
        expect(closed.map(({ key }) => key)).toEqual(['base', 'lid', 'connect-left', 'connect-right']);
        expect(opened.find(({ key }) => key === 'base')?.position).toEqual(closed.find(({ key }) => key === 'base')?.position);
        const size = (p: ReturnType<typeof finished>) => {
            const lid = p.find(({ key }) => key === 'lid')!;
            const b = foldedBounds(lid.result.panels, 1, lid.orientation);
            return b.max.x - b.min.x;
        };
        expect(size(opened)).toBeGreaterThan(size(closed));
        expect(old.parts).toContain('liner');
        expect(buildAssembly(oldParams.style, old, 1, 1.5).map(({ key }) => key)).toContain('liner');
    });
});
