import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { generateDieline, sizeText, validateParams } from './index';

/** Pacdora's tuck top display box 15130001 in the size of its file: 4.0551 × 4.2126 × 2.874 in, 0.5 mm board. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'tuck-top-display', length: 103, width: 107, depth: 73, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
const result = generateDieline(box());
const { width, height } = result.overallSize;

/** Creases of the left half of its file (those across the middle whole), and the ends of its cuts there. */
const ACROSS = [
    [149.3, 72.5, 251.7, 72.5],
    [149.3, 179.3, 251.7, 179.3],
    [149.3, 252.8, 251.7, 252.8],
    [148.3, 360.3, 252.7, 360.3],
];
const LEFT = [
    [149.3, 1, 149.3, 72.5],
    [76, 72.3, 76, 179.5],
    [149.3, 179.3, 149.3, 252.8],
    [148, 252.8, 148, 360.5],
    [148.3, 360.3, 148.3, 411.8],
    [149, 72.3, 149, 104.9],
    [149, 146.9, 149, 179.5],
];
const CUT = [
    ...[[110.3, 72.3], [96.3, 58.3], [149.3, 1], [149.3, 0], [74.5, 72.8], [2.25, 72.8], [2.25, 104.9], [0, 105.4], [0, 146.4], [2.25, 146.9], [2.25, 179], [74.5, 179], [76, 179.5]],
    ...[[95.8, 179.5], [95.8, 252.8], [96.5, 252.8], [96.5, 360.5], [96.5, 411.8], [148, 360.5], [148.3, 360.3], [193, 411.8], [200.5, 404.3], [149, 72.3], [149.3, 72.5], [149.3, 179.3], [149, 179.5]],
    ...[[149, 104.9], [150.5, 105.4], [150.5, 146.4], [149, 146.9]],
    // Along the oval of the front's side flap.
    ...[[100.439, 36.342], [112.5653, 17.096], [128.304, 5.712]],
];
const mirror = (x: number, y: number): Pt[] => [{ x, y }, { x: width - x, y }];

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

describe('tuck top display box vs Pacdora 15130001', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(width).toBeCloseTo(401, 2);
        expect(height).toBeCloseTo(411.8, 2);
        expect(result.sizes?.inner).toMatchObject({ length: 99.4, width: 106.4, depth: 72.4 });
        expect(result.sizes?.outer).toMatchObject({ length: 105.4, width: 107.9, depth: 73.9 });
        expect(sizeText(box())).toBe('103 × 107 × 73 mm');
    });

    it('cuts along its outline', () => {
        const ours = lines(result.cutPath);
        for (const [x, y] of CUT) for (const q of mirror(x, y)) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.12);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = [...ACROSS.map(([x1, y1, x2, y2]) => [{ x: x1, y: y1 }, { x: x2, y: y2 }]), ...LEFT.flatMap(([x1, y1, x2, y2]) => mirror(x1, y1).map((a, i) => [a, mirror(x2, y2)[i]]))];
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        expect(length(ours)).toBeCloseTo(length(theirs), 1);
    });

    it.each([
        [103, 107, 73, 0.5],
        [103, 107, 73, 0.2],
        [103, 107, 73, 1.5],
        [300, 200, 100, 1.5],
        [200, 150, 60, 0.5],
        [60, 40, 40, 0.3],
        [80, 120, 160, 0.5],
        [60, 200, 60, 0.5],
        [100, 100, 200, 1],
    ])('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(validateParams(box({ length, width, depth, thickness }))).toEqual([]);
        expect(summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01))).toEqual([]);
    });

    it('opens its front before the lid shuts, as in its 3D', () => {
        const top = (progress: number, id: string) => Math.max(...folded(box(), progress)(id).map((q) => q.y));
        expect(top(0.7, 'front')).toBeCloseTo(72.5, 0);
        expect(top(0.82, 'front')).toBeLessThan(25);
        expect(top(0.92, 'front')).toBeCloseTo(72.5, 0);
        expect(top(0.92, 'lid')).toBeGreaterThan(120);
        expect(top(1, 'lid')).toBeCloseTo(73.5, 1);
    });

    it('shuts its lid over the outside, with the lock tabs in the slots', () => {
        const at = folded(box(), 1);
        const [base, lidSide, lidFront, inner, wing] = ['base', 'lid-side-left', 'lid-front', 'side-left-inner', 'lid-wing-left'].map(at);
        const reach = (pts: { x: number }[]) => Math.max(...pts.map((q) => Math.abs(q.x - (Math.min(...base.map((b) => b.x)) + Math.max(...base.map((b) => b.x))) / 2)));
        expect(reach(lidSide)).toBeCloseTo(52.5, 1);
        expect(reach(wing)).toBeLessThan(reach(lidSide));
        expect(reach(wing)).toBeGreaterThan(51.5);
        const front = Math.max(...base.map((q) => Math.abs(q.z - base[0].z)));
        expect(Math.max(...lidFront.map((q) => Math.abs(q.z - base[0].z)))).toBeGreaterThan(0);
        expect(front).toBeGreaterThan(100);
        // The inner wall stands on the base, only its tab through it.
        expect(Math.min(...inner.map((q) => q.y))).toBeCloseTo(-1.5, 1);
        expect(inner.filter((q) => q.y < -0.01)).toHaveLength(2);
        expect(reach(inner)).toBeCloseTo(50, 1);
    });
});
