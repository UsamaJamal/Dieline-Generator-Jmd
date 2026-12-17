import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { generateDieline, sizeText, validateParams } from './index';

/** Pacdora's cube folding box 101612 in the size of its file: 3.9606 × 3.9606 × 3.6063 in, 0.5 mm board. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'cube', length: 100.6, width: 100.6, depth: 91.6, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
const result = generateDieline(box());

/** Every crease of its file. */
const CREASES = [
    [117.1, 113.1, 216.7, 113.1],
    [217.2, 113.6, 217.2, 204.2],
    [117.107, 204.7, 216.693, 204.7],
    [116.6, 113.6, 116.6, 204.2],
    [117.1, 13, 117.1, 113.1],
    [154.4, 13, 179.4, 13],
    [216.7, 13, 216.7, 113.1],
    [317.8, 113.6, 317.8, 204.2],
    [217.2, 204.2, 317.8, 204.2],
    [16, 204.2, 116.6, 204.2],
    [16, 113.6, 16, 204.2],
    [317.8, 113.6, 354.65, 113.6],
    [381.55, 113.6, 417.9, 113.6],
    [318.376, 205.2, 417.9, 205.2],
];
/** Points of its cut line: its corners, the ends of its rounds, and points along them. */
const CUT = [
    ...[[116.9, 112.7], [114.1, 110.6], [46, 110.6], [26, 90.6], [52.683, 35.729], [117.1, 13], [281.117, 35.729], [307.8, 90.6], [287.8, 110.6]],
    ...[[153.471, 11.885], [153.267, 11.012], [155.166, 3.07], [156.578, 0.86], [159.056, 0], [174.744, 0], [154.4, 13.5], [179.4, 13.5]],
    ...[[318.3, 113.1], [318.3, 103.6], [321.229, 96.529], [328.3, 93.6], [407.9, 93.6], [414.971, 96.529], [417.9, 103.6]],
    ...[[354.55, 114.1], [354.85, 112.6], [360.1, 112.6], [364.1, 119.528], [372.1, 119.528], [376.1, 112.6], [381.35, 112.6], [381.65, 114.1]],
    ...[[417.4, 208.2], [417.4, 302.2], [414.4, 305.2], [321.8, 305.2], [318.8, 302.2], [318.8, 208.2], [318.295, 204.63], [317.666, 204.218], [317.35, 204.483]],
    ...[[315.8, 207.7], [315.8, 234.2], [312.8, 237.2], [222.2, 237.2], [219.2, 234.2], [219.2, 207.7], [216.707, 204.619], [216.2, 207.7]],
    ...[[211.475, 297.857], [208.479, 300.7], [125.321, 300.7], [122.325, 297.857], [117.6, 207.7], [114.6, 207.7], [111.6, 237.2], [21, 237.2], [18, 207.7]],
    ...[[16, 204.2], [0, 199.913], [0, 117.887], [16, 113.6]],
];

const lines = (d: string): Pt[][] =>
    d
        .split('M')
        .filter((s) => s.trim())
        .map((s) => {
            const n = s.match(/-?[\d.]+/g)!.map(Number);
            const pts = Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
            return s.includes('Z') ? [...pts, pts[0]] : pts;
        });
const length = (all: Pt[][]) => all.reduce((sum, l) => sum + l.slice(1).reduce((v, q, i) => v + Math.hypot(q.x - l[i].x, q.y - l[i].y), 0), 0);
const off = (p: Pt, all: Pt[][]) =>
    Math.min(
        ...all.flatMap((l) =>
            l.slice(1).map((b, i) => {
                const a = l[i];
                const [dx, dy] = [b.x - a.x, b.y - a.y];
                const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
                return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
            }),
        ),
    );
/** Where a panel's corners are, folded to `progress`. */
const folded = (params: BoxParams, progress: number) => {
    const { panels } = generateDieline(params);
    const shape = foldShape(panels, progress);
    return (id: string) => panels.find((p) => p.id === id)!.polygon.map((q) => shape.place(id, q).point);
};

describe('cube folding box vs Pacdora 101612', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(result.overallSize.width).toBeCloseTo(417.9, 2);
        expect(result.overallSize.height).toBeCloseTo(305.2, 2);
        expect(result.sizes?.inner).toMatchObject({ length: 100, width: 99, depth: 90 });
        expect(result.sizes?.outer).toMatchObject({ length: 101, width: 101, depth: 93 });
        expect(sizeText(box())).toBe('100.6 × 100.6 × 91.6 mm');
    });

    it('cuts along its outline', () => {
        const ours = lines(result.cutPath);
        for (const [x, y] of CUT) expect(off({ x, y }, ours), `${x}, ${y}`).toBeLessThan(0.05);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = CREASES.map(([x1, y1, x2, y2]) => [{ x: x1, y: y1 }, { x: x2, y: y2 }]);
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        expect(length(ours)).toBeCloseTo(length(theirs), 1);
    });

    it.each([
        [100.6, 100.6, 91.6, 0.5],
        [100.6, 100.6, 91.6, 0.2],
        [200, 100, 60, 0.5],
        [60, 120, 90, 0.5],
        [60, 60, 200, 0.5],
        [40, 40, 40, 0.3],
        [150, 80, 30, 0.5],
        [300, 300, 250, 0.5],
    ])('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(validateParams(box({ length, width, depth, thickness }))).toEqual([]);
        expect(summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01))).toEqual([]);
    });

    it('closes its bottom before the lid, as in its 3D', () => {
        const high = (progress: number, id: string) => Math.max(...folded(box(), progress)(id).map((q) => q.y));
        // It lies on its back: the lid is flat on the table until the rest is done.
        expect(high(0.85, 'lid')).toBeCloseTo(0, 1);
        expect(high(0.64, 'bottom-outer')).toBeCloseTo(100.6, 0);
        expect(high(1, 'lid')).toBeCloseTo(100.1, 1);
    });

    it('shuts its lid with the flaps inside the sides and the tongue behind the front', () => {
        const at = folded(box(), 1);
        const [front, ear, tongue, side] = ['front', 'ear-left', 'tongue', 'side-left'].map(at);
        const top = Math.max(...front.map((q) => q.y));
        expect(Math.max(...tongue.map((q) => q.y))).toBeLessThan(top);
        expect(Math.min(...tongue.map((q) => q.y))).toBeGreaterThan(top - 1.01);
        const middle = (Math.min(...front.map((q) => q.x)) + Math.max(...front.map((q) => q.x))) / 2;
        expect(Math.max(...ear.map((q) => Math.abs(q.x - middle)))).toBeLessThan(Math.max(...side.map((q) => Math.abs(q.x - middle))));
    });
});
