import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { generateDieline } from './index';

/** Flip top gift box against Pacdora's dieline 15001103 (11.9685 × 11.9685 × 3.9764 in, 1.5 mm E-flute), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'flip-top-gift', length: 304, width: 304, depth: 101, thickness: 1.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

/** Its creases, as [x1, y1, x2, y2] on the sheet (mm, from the top left corner). */
const CREASES: [number, number, number, number][] = [
    // Base and side walls, the rims of the double side walls.
    ...([[99.5, 208.5, 162.5, 208.5], [218.5, 208.5, 284.5, 208.5], [340.5, 208.5, 403.5, 208.5], [99.5, 512.5, 162.5, 512.5], [218.5, 512.5, 284.5, 512.5], [340.5, 512.5, 403.5, 512.5]] as [number, number, number, number][]),
    ...([[99.5, 107.5, 403.5, 107.5], [101, 102.5, 402, 102.5], [99.5, 613.5, 403.5, 613.5], [101, 618.5, 402, 618.5]] as [number, number, number, number][]),
    // Front wall, back wall, their corner flaps.
    ...([[99.5, 209.5, 99.5, 511.5], [0, 211, 98, 211], [0, 510, 98, 510], [403.5, 208.5, 403.5, 512.5], [405, 210, 503.5, 210], [405, 511, 503.5, 511]] as [number, number, number, number][]),
    // The lid, its side flaps and its front flap with two more.
    ...([[504.5, 213.5, 504.5, 507.5], [504.5, 213.5, 810, 213.5], [504.5, 507.5, 810, 507.5], [810, 213.5, 810, 507.5], [811, 210, 908.5, 210], [811, 511, 908.5, 511]] as [number, number, number, number][]),
];

/** Points of the upper half of its cut outline, from the front wall round to the lid's front flap; the lower half mirrors it. */
const CUT: [number, number][] = [
    // Corner flaps, the gap beside them, the double side wall with its two lock tabs.
    ...([[0, 360], [0, 89], [96.5, 89], [96.5, 209.5], [98, 211], [99.5, 209.5], [99.5, 107.5], [101, 102.5], [101, 3.75], [162, 0], [219, 0], [250, 3.75], [284, 0], [341, 0], [402, 3.75], [402, 102.5], [403.5, 107.5], [403.5, 208.5], [405, 210], [406.5, 208.5], [406.5, 88], [503.5, 88], [503.5, 212.5], [504.5, 213.5]] as [number, number][]),
    // The lid's side flap.
    ...([[505.92, 212.49], [536.35, 124.12], [541.82, 116.79], [550.53, 114], [762.23, 114], [770.84, 116.71], [776.33, 123.87], [808.59, 212.51]] as [number, number][]),
    // The front flap and its side flap.
    ...([[811, 212.5], [811, 145], [817.44, 129.44], [833, 123], [886.39, 148.48], [908.5, 210], [911, 212.5], [911, 360]] as [number, number][]),
];

const toLine = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
const toEdge = (p: Pt, polygon: Pt[]) => Math.min(...polygon.map((a, i) => toLine(p, a, polygon[(i + 1) % polygon.length])));

describe('flip top gift box vs Pacdora 15001103', () => {
    it('has its sheet size, inside and outside size', () => {
        // 28.3858 × 35.8661 in; inside 11.378 × 11.8898 × 3.8976, outside 12.0079 × 12.0669 × 4.0157 in.
        expect(result.overallSize.width).toBeCloseTo(911, 2);
        expect(result.overallSize.height).toBeCloseTo(721, 2);
        expect(result.sizes?.inner).toEqual({ length: 289, width: 302, depth: 99 });
        expect(result.sizes?.outer).toEqual({ length: 305, width: 306.5, depth: 102 });
    });

    it('cuts along its outline, the lid to the right', () => {
        for (const [x, y] of CUT)
            for (const q of [{ x, y }, { x, y: 721 - y }]) expect(Math.min(...result.panels.map((p) => toEdge(q, p.polygon))), `${q.x}, ${q.y}`).toBeLessThan(0.05);
    });

    it('cuts its four slots', () => {
        const slots = result.panels.find((p) => p.id === 'base')!.holes!.map((h) => [Math.min(...h.map((q) => q.x)), Math.min(...h.map((q) => q.y)), Math.max(...h.map((q) => q.x)), Math.max(...h.map((q) => q.y))]);
        expect(slots.map((s) => s.map((v) => Math.round(v * 100) / 100)).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual([[160, 208.5, 221, 213.5], [282, 208.5, 343, 213.5], [160, 507.5, 221, 512.5], [282, 507.5, 343, 512.5]]);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.map((d) => d.match(/-?[\d.]+/g)!.map(Number)).map(([x1, y1, x2, y2]) => (x1 + y1 <= x2 + y2 ? [x1, y1, x2, y2] : [x2, y2, x1, y1]));
        const sorted = (lines: number[][]) => lines.map((l) => l.map((v) => v.toFixed(1)).join(' ')).sort();
        expect(sorted(ours)).toEqual(sorted(CREASES));
    });

    it('keeps its size in every board; only the allowances follow the thickness', { timeout: 30_000 }, () => {
        for (const thickness of [0.35, 0.5, 0.9, 1.5, 3]) {
            const { sizes, panels } = generateDieline(box({ thickness }));
            expect(sizes?.knife).toEqual({ length: 304, width: 304, depth: 101 });
            const front = panels.find((p) => p.id === 'front')!.polygon;
            expect(Math.max(...front.map((q) => q.x)) - Math.min(...front.map((q) => q.x))).toBeCloseTo(101 - thickness, 2);
        }
    });

    it('stands with its front to the viewer and the lid opening at the back', () => {
        const at = (id: string, fold: number) => {
            const { polygon } = result.panels.find((p) => p.id === id)!;
            const m = panelMatrices(buildFoldTree(result.panels), fold).get(id)!;
            const mean = (a: 'x' | 'y') => polygon.reduce((s, q) => s + q[a], 0) / polygon.length;
            return toWorld({ x: mean('x'), y: mean('y') }).applyMatrix4(m).applyQuaternion(styleOrientation('flip-top-gift'));
        };
        expect(at('front', 1).z).toBeGreaterThan(at('base', 1).z + 100);
        expect(at('lid', 0).z).toBeLessThan(at('base', 0).z - 100);
        expect(at('lid', 1).y).toBeGreaterThan(at('base', 1).y + 90);
    });

    it.each([0.35, 0.9, 1.5, 3])('shuts without its panels going through each other in %s mm board', { timeout: 30_000 }, (thickness) => {
        expect(summariseClashes(foldClashes(generateDieline(box({ thickness })).panels, 0.01))).toEqual([]);
    });
});
