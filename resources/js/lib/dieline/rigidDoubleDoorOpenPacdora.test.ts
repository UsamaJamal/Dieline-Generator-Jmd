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

    // Read off Pacdora 362080's sheets at 123 × 103 × 41.5 mm manufacture size, typing each board thickness
    // (docs/pacdora-reverse-engineering/double-door-open-luxury-362080.md). [tray wrap, door board, door wrap, bottom board, connection paper], then the hinge strip.
    const measured: [number, number[][], number][] = [
        [0.5, [[238.7, 218.7], [212.2, 230.5], [371.9, 224.6], [124.4, 105.1], [58.7, 105.6]], 0.8],
        [1, [[239.7, 219.7], [214.2, 232.5], [376.7, 227.6], [124.4, 106.1], [59.6, 106.6]], 1.7],
        [1.2, [[240.1, 220.1], [215, 233.3], [378.5, 228.8], [124.4, 106.5], [59.9, 107]], 2],
        [1.5, [[240.7, 220.7], [216.2, 234.5], [381.3, 230.6], [124.4, 107.1], [60.4, 107.6]], 2.5],
        [1.8, [[241.3, 221.3], [217.4, 235.7], [384.3, 232.4], [124.4, 107.7], [61, 108.2]], 3.1],
        [1.9, [[241.5, 221.5], [217.8, 236.1], [385.1, 233], [124.4, 107.9], [61.1, 108.4]], 3.2],
        [2, [[242.5, 222.5], [218.2, 236.5], [386.1, 233.6], [124.4, 108.1], [61.3, 108.6]], 3.4],
        [2.2, [[242.9, 222.9], [219, 237.3], [387.9, 234.8], [124.4, 108.5], [61.6, 109]], 3.7],
        [2.5, [[243.5, 223.5], [220.2, 238.5], [390.7, 236.6], [124.4, 109.1], [62.1, 109.6]], 4.2],
        [2.9, [[244.3, 224.3], [221.8, 240.1], [394.5, 239], [124.4, 109.9], [62.8, 110.4]], 4.9],
        [3, [[245, 225], [222.2, 240.5], [395.5, 239.6], [124.4, 110.1], [63, 110.6]], 5.1],
    ];
    /** The same manufacture size at another board: our inputs are the inside size. */
    const atBoard = (t: number): BoxParams => ({ ...params, length: 123 - 2 * t, width: 103 - 2 * t, depth: 41.5 - t, thickness: t, rigid: { ...params.rigid!, boardThickness: t } });

    it.each(measured)('rebuilds every sheet with %s mm board, matching Pacdora 362080', (t, sheets, strip) => {
        const result = generateDieline(atBoard(t));
        const size = (key: string) => {
            const pts = result.panels.filter((panel) => panel.part === key).flatMap((panel) => panel.polygon);
            const span = (v: number[]) => Math.round((Math.max(...v) - Math.min(...v)) * 100) / 100;
            return { width: span(pts.map(({ x }) => x)), height: span(pts.map(({ y }) => y)) };
        };
        // The tray's board is the manufacture size itself, whatever the board.
        expect(size('base-board'), `tray board at ${t} mm`).toEqual({ width: 206, height: 186 });
        ['base', 'lid-board', 'lid', 'bottom-board', 'connect-left'].forEach((key, k) => {
            expect(size(key).width, `${key} width at ${t} mm`).toBeCloseTo(sheets[k][0], 1);
            expect(size(key).height, `${key} height at ${t} mm`).toBeCloseTo(sheets[k][1], 1);
        });
        expect(size('connect-right')).toEqual(size('connect-left'));
        const hinge = result.panels.find(({ id }) => id === 'lid-strip-right')!.polygon.map(({ x }) => x);
        expect(Math.max(...hinge) - Math.min(...hinge), `hinge strip at ${t} mm`).toBeCloseTo(strip, 2);
    }, 60_000);

    it('changes the dieline with the board', () => {
        expect(generateDieline(atBoard(3)).cutPath).not.toEqual(generateDieline(atBoard(1.5)).cutPath);
    }, 60_000);

    it('opens the tray wrap\'s short-wall linings with the board, as Pacdora does', () => {
        // Inset of the lining from the wall's end: 0.5 mm to 1.5 mm board, then board − 1, at most 1.5 mm.
        for (const [t, inset] of [[0.5, 0.5], [1.5, 0.5], [1.8, 0.8], [2, 1], [2.2, 1.2], [2.5, 1.5], [3, 1.5]]) {
            const result = generateDieline(atBoard(t));
            const ys = (id: string) => result.panels.find((panel) => panel.id === id)!.polygon.map(({ y }) => y);
            expect(Math.min(...ys('base-lining-left')) - Math.min(...ys('base-bottom')), `at ${t} mm`).toBeCloseTo(inset, 2);
        }
    }, 60_000);
});
