import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds } from './geometry';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora's "takeaway tray box with carry handle" (model 121082), 203 × 150 × 52 mm. */
const params: BoxParams = { style: 'carry-handle', length: 203, width: 150, depth: 52, thickness: 0.5, unit: 'mm', construction: 'folding' };

type Line = [number, number, number, number];
const CREASES: Line[] = [
    [125, 201.5, 328, 201.5],
    [328, 201.5, 328, 351.5],
    [125, 351.5, 328, 351.5],
    [125, 201.5, 125, 351.5],
    [126.5, 149.5, 126.5, 200],
    [126.5, 149.5, 326.5, 149.5],
    [326.5, 149.5, 326.5, 200],
    [326.5, 353, 326.5, 403.5],
    [126.5, 403.5, 326.5, 403.5],
    [126.5, 353, 126.5, 403.5],
    [126.5, 75, 192, 75],
    [261, 75, 326.5, 75],
    [261, 478, 326.5, 478],
    [126.5, 478, 192, 478],
    [192, 42, 261, 42],
    [73, 201.5, 73, 351.5],
    [380, 201.5, 380, 351.5],
];

/** Corners and curve ends of its cut lines: the left half of the outline, and the holes. */
const CUTS: [number, number][] = [
    [150.437, 0],
    [142.937, 25],
    [141.5, 26.069],
    [137.75, 19.574],
    [126.5, 26.069],
    [125, 151],
    [69.5, 151],
    [53.247, 175.333],
    [50.5, 174.5],
    [35.5, 151],
    [20.5, 190.5],
    [28.5, 198.5],
    [125, 198.5],
    [126.5, 200],
    [73, 201.5],
    [7.176, 246.585],
    [0, 260.198],
    [0, 292.802],
    [126.5, 353],
    [125, 354.5],
    [53.255, 379.321],
    [50.5, 378.5],
    [35.5, 354.5],
    [20.5, 394],
    [28.5, 402],
    [125, 402],
    [142.937, 528],
    [150.437, 553],
    [175.5, 58.5],
    [226.5, 58.5],
    [226.5, 75],
    [226.5, 478],
    [226.5, 511],
    [18.5, 274.5],
    [71, 278.5],
    [16.5, 276.5],
];

const distance = (x: number, y: number, lines: { x: number; y: number }[][]) =>
    Math.min(
        ...lines.flatMap((pts) =>
            pts.slice(1).map((b, i) => {
                const a = pts[i];
                const [dx, dy] = [b.x - a.x, b.y - a.y];
                const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
                return Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
            }),
        ),
    );

describe("tray box with carry handle, line for line Pacdora's", () => {
    const result = generateDieline(params);

    it('has its flat size, and the creases are the sizes asked for', () => {
        expect(result.overallSize).toEqual({ width: 453, height: 553 });
        const base = bounds([result.panels.find((p) => p.id === 'base')!.polygon]);
        expect([base.width, base.height]).toEqual([203, 150]);
    });

    it('creases where it does and nowhere else', () => {
        const key = (l: number[]) => {
            const [x1, y1, x2, y2] = l.map((v) => Math.round(v * 100) / 100);
            return x1 < x2 || (x1 === x2 && y1 < y2) ? `${x1},${y1} ${x2},${y2}` : `${x2},${y2} ${x1},${y1}`;
        };
        const ours = result.creasePaths.flatMap((d) => svgPathToPolylines(d)).map(({ pts }) => key([pts[0].x, pts[0].y, pts.at(-1)!.x, pts.at(-1)!.y]));
        expect(ours.sort()).toEqual(CREASES.map(key).sort());
    });

    it('cuts through every corner of its cut lines, both sides alike', () => {
        const cut = svgPathToPolylines(result.cutPath).map((l) => (l.closed ? [...l.pts, l.pts[0]] : l.pts));
        const off = CUTS.flatMap(([x, y]) => [
            [x, y],
            [453 - x, y],
        ]).filter(([x, y]) => distance(x, y, cut) > 0.05);
        expect(off).toEqual([]);
    });

    it('does not change with the board', () => {
        expect(generateDieline({ ...params, thickness: 1.5 }).cutPath).toBe(result.cutPath);
    });
});
