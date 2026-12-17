import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { generateDieline } from './index';

/** Open square mailer box against Pacdora's dieline 15001001 (5.9055 × 5.9055 × 1.9685 in, 1.5 mm E-flute), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'square-mailer', length: 150, width: 150, depth: 50, thickness: 1.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

/** Its creases, as [x1, y1, x2, y2] on the sheet (mm, from the top left corner). */
const CREASES: [number, number, number, number][] = [
    // Base and side walls (broken by the slots), the rims of the double side walls.
    ...([[106.5, 48.5, 106.5, 81], [106.5, 106, 106.5, 141], [106.5, 166, 106.5, 198.5], [256.5, 48.5, 256.5, 81], [256.5, 106, 256.5, 141], [256.5, 166, 256.5, 198.5]] as [number, number, number, number][]),
    ...([[56.5, 48.5, 56.5, 198.5], [51.5, 50, 51.5, 197], [306.5, 48.5, 306.5, 198.5], [311.5, 50, 311.5, 197]] as [number, number, number, number][]),
    // Front wall, back wall, their corner flaps.
    ...([[107.5, 48.5, 255.5, 48.5], [109, 0, 109, 47], [254, 0, 254, 47], [106.5, 198.5, 256.5, 198.5], [108, 200, 108, 247.5], [255, 200, 255, 247.5]] as [number, number, number, number][]),
    // The lid, its side flaps and its front flap with two more.
    ...([[111.5, 248.5, 251.5, 248.5], [111.5, 248.5, 111.5, 400], [251.5, 248.5, 251.5, 400], [111.5, 400, 251.5, 400], [108, 401, 108, 447.5], [255, 401, 255, 447.5]] as [number, number, number, number][]),
];

/** Points of the left half of its cut outline, from the front wall down to the lid's front flap; the right half mirrors it. */
const CUT: [number, number][] = [
    // Corner flaps, the gap beside them, the double side wall with its two lock tabs.
    ...([[109, 0], [49, 0], [49, 45.5], [107.5, 45.5], [56.5, 48.5], [51.5, 50], [3.75, 50], [3.75, 79], [0, 80.5], [0, 106.5], [3.75, 108], [3.75, 139], [0, 140.5], [0, 166.5], [3.75, 168], [3.75, 197], [51.5, 197], [56.5, 198.5], [106.5, 201.5], [48, 201.5], [48, 247.5], [110.5, 247.5]] as [number, number][]),
    // The lid's side flap.
    ...([[110.488, 249.918], [73.116, 262.786], [63, 276.969], [63, 370.794], [72.87, 384.889], [110.513, 398.59]] as [number, number][]),
    // The front flap and its side flap.
    ...([[110.5, 401], [78, 401], [70.222, 404.222], [108, 447.5], [110.5, 450]] as [number, number][]),
];

const toLine = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
const toEdge = (p: Pt, polygon: Pt[]) => Math.min(...polygon.map((a, i) => toLine(p, a, polygon[(i + 1) % polygon.length])));

describe('open square mailer box vs Pacdora 15001001', () => {
    it('has its sheet size, sized from crease to crease', () => {
        expect(result.overallSize.width).toBeCloseTo(363, 2);
        expect(result.overallSize.height).toBeCloseTo(450, 2);
        expect(result.sizes?.knife).toEqual({ length: 150, width: 150, depth: 50 });
    });

    it('cuts along its outline, the lid to the foot of the sheet', () => {
        for (const [x, y] of CUT)
            for (const q of [{ x, y }, { x: 363 - x, y }]) expect(Math.min(...result.panels.map((p) => toEdge(q, p.polygon))), `${q.x}, ${q.y}`).toBeLessThan(0.1);
    });

    it('cuts its four slots', () => {
        const slots = result.panels.find((p) => p.id === 'base')!.holes!.map((h) => [Math.min(...h.map((q) => q.x)), Math.min(...h.map((q) => q.y)), Math.max(...h.map((q) => q.x)), Math.max(...h.map((q) => q.y))]);
        expect(slots.map((s) => s.map((v) => Math.round(v * 100) / 100)).sort((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual([[106.5, 78.5, 111.5, 108.5], [106.5, 138.5, 111.5, 168.5], [251.5, 78.5, 256.5, 108.5], [251.5, 138.5, 256.5, 168.5]]);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.map((d) => d.match(/-?[\d.]+/g)!.map(Number)).map(([x1, y1, x2, y2]) => (x1 + y1 <= x2 + y2 ? [x1, y1, x2, y2] : [x2, y2, x1, y1]));
        const sorted = (lines: number[][]) => lines.map((l) => l.map((v) => v.toFixed(1)).join(' ')).sort();
        expect(sorted(ours)).toEqual(sorted(CREASES));
    });

    it('stands with its front to the viewer and the lid opening at the back', () => {
        const at = (id: string, fold: number) => {
            const { polygon } = result.panels.find((p) => p.id === id)!;
            const m = panelMatrices(buildFoldTree(result.panels), fold).get(id)!;
            const mean = (a: 'x' | 'y') => polygon.reduce((s, q) => s + q[a], 0) / polygon.length;
            return toWorld({ x: mean('x'), y: mean('y') }).applyMatrix4(m).applyQuaternion(styleOrientation('square-mailer'));
        };
        expect(at('front', 1).z).toBeGreaterThan(at('base', 1).z + 50);
        expect(at('lid', 0).z).toBeLessThan(at('base', 0).z - 50);
        expect(at('lid', 1).y).toBeGreaterThan(at('base', 1).y + 45);
    });

    it.each([
        [150, 150, 50, 1.5], [150, 150, 50, 0.35], [150, 150, 50, 3], [300, 200, 60, 1.5], [200, 300, 100, 1.5], [100, 100, 30, 1.5], [400, 400, 120, 3],
    ])('shuts without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 30_000 }, (length, width, depth, thickness) => {
        expect(summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01))).toEqual([]);
    });
});
