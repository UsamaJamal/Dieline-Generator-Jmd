import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { flapGroups, generateDieline, resolveFlaps } from './index';
import { svgPathToPolylines } from './svgPath';
import { boxStock } from '../three/boxStock';
import { materialFor } from '../three/materials';
import { dielineToDxf } from '../export/dxf';
import { parseDxfDieline } from './upload';
import { foldedBounds, foldShape } from '../three/foldShape';
import { styleOrientation } from '../three/foldTree';

const params: BoxParams = { style: 'inserts-dividers', unit: 'mm', construction: 'folding', length: 52, width: 52, depth: 150, thickness: 1.5 };
const rounded = (n: number) => Math.round(n * 100) / 100;
function edges(path: string) {
    const key = (a: Pt, b: Pt) => [a, b].map((p) => [rounded(p.x), rounded(p.y)].join(',')).sort().join(' → ');
    return svgPathToPolylines(path).flatMap(({ pts: points, closed }) => [
        ...points.slice(1).map((p, i) => key(points[i], p)),
        ...(closed && points.length > 2 && key(points[0], points.at(-1)!) !== key(points[0], points[0]) ? [key(points[0], points.at(-1)!)] : []),
    ]);
}

describe('Inserts & Dividers 310260', () => {
    it('matches the reference DXF at 52 × 52 × 150 mm', () => {
        const d = generateDieline(params);
        expect(d.overallSize).toEqual({ width: 225, height: 150 });
        expect(edges(d.cutPath)).toHaveLength(10);
        expect(edges(d.cutPath)).toEqual(expect.arrayContaining(['45.5,15 → 94.5,15', '149.5,135 → 198.5,135', '18,0 → 225,0', '0,145.18 → 0,4.82']));
        expect(d.creasePaths.flatMap(edges)).toHaveLength(16);
        expect(d.creasePaths.flatMap(edges)).toEqual(expect.arrayContaining(['122,0 → 122,150', '70,135 → 70,15', '174,135 → 174,15']));
        expect(edges(d.bleedPath)).toHaveLength(6);
        expect(edges(d.bleedPath)).toContain('-5,0.99 → -5,149.01');
        expect(d.panels.filter((p) => !p.parentId)).toHaveLength(1);
    });

    it('changes geometry when sizes and flap controls change', () => {
        const p: BoxParams = { ...params, length: 65, width: 58, depth: 165, flapSizes: { glue: 20, lockTab: 21, lock: 19, lockOffset: 18, bleed: 0 } };
        const d = generateDieline(p);
        expect(d.overallSize).toEqual({ width: 265, height: 165 });
        expect(d.bleedPath).toBe('');
        expect(edges(d.cutPath)).toContain('104,18 → 64,18');
        expect(resolveFlaps(p).glue).toBe(20);
        expect(flapGroups(p).map((g) => g.label)).toEqual(['Glue flap', 'Locking tabs and slots', 'Bleed']);
    });

    it('closes both locking pairs inside, including with unequal tab lengths', () => {
        for (const p of [params, { ...params, flapSizes: { lockTab: 20, lock: 16 } }]) {
            const { panels } = generateDieline(p);
            const { min, max } = foldedBounds(panels, 1, styleOrientation(p.style));
            expect(max.x - min.x).toBeCloseTo(52, 3);
            expect(max.y - min.y).toBeCloseTo(150, 3);
            expect(max.z - min.z).toBeCloseTo(52, 3);
            const folded = foldShape(panels, 1);
            const f = resolveFlaps(p);
            for (const [x, tab, wall] of [[f.glue + p.length, 'wall-a-lock-right', 'wall-b'], [f.glue + 2 * p.length + p.width, 'wall-c-lock-right', 'wall-d']] as const) {
                const v = { x: x + f.lock, y: f.lockOffset };
                expect(folded.place(tab, v).point.distanceTo(folded.place(wall, v).point)).toBeCloseTo(0, 3);
            }
        }
    });

    it('keeps each locking strip attached to the second wall while the corner turns', () => {
        for (const p of [params, { ...params, flapSizes: { lockTab: 20, lock: 16 } }]) {
            const { panels } = generateDieline(p);
            const f = resolveFlaps(p);
            for (const t of [0, .1, .2, .4, .5, .66, .8, .9, 1]) {
                const folded = foldShape(panels, t);
                for (const [x, tab, wall] of [[f.glue + p.length, 'wall-a-lock-right', 'wall-b'], [f.glue + 2 * p.length + p.width, 'wall-c-lock-right', 'wall-d']] as const) {
                    for (const y of [f.lockOffset, p.depth - f.lockOffset]) {
                        const v = { x: x + f.lock, y };
                        expect(folded.place(tab, v).point.distanceTo(folded.place(wall, v).point)).toBeCloseTo(0, 3);
                    }
                }
            }
        }
    });

    it('writes bleed separately in exported DXF, without importing it as cut', () => {
        const dxf = dielineToDxf(generateDieline(params));
        expect(dxf.match(/\n8\nBLEED\n/g)).toHaveLength(6);
        const imported = parseDxfDieline(dxf, 'divider.dxf');
        expect(imported.lines.filter((x) => x.tag === 'cut')).toHaveLength(10);
        expect(imported.lines.filter((x) => x.tag === 'fold')).toHaveLength(16);
    });

    it('offers the four board families, including E-flute', () => {
        expect(materialFor(params, 'white')).toBe('corrugated-e');
        for (const slug of ['white-350g', 'kraft-250g', 'art-200g', 'corrugated-e']) expect(boxStock(params, slug)).toBe('on');
    });
});
