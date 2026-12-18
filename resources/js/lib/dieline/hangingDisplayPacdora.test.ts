import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { generateDieline, sizeText, validateParams } from './index';

/** Pacdora's hanging display box 102660 in the size of its file: 4.7244 × 1.5748 × 7.0866 in, 0.5 mm board. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'hanging-display', length: 120, width: 40, depth: 180, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
const result = generateDieline(box());
const { width, height } = result.overallSize;

/** Every point of its cut lines (the ends of lines and curves), in mm on the sheet. */
const CUT = [
    [233.75, 40], [239.75, 40], [242.75, 43], [257.1, 46.31], [261.75, 52.16], [261.75, 75], [237.25, 76], [233.88, 78.31], [233.63, 79.04], [234.25, 79.5],
    [274.25, 79.5], [274.25, 80], [280.5, 80], [288.5, 88], [288.5, 191], [280.5, 199], [274.25, 199], [274.25, 199.5], [234.25, 199.5], [233.66, 199.87],
    [233.75, 200.57], [233.88, 200.69], [237.25, 203], [261.75, 204], [261.75, 227.04], [257.1, 232.89], [242.75, 236.2], [239.75, 239.2], [233.75, 239.2],
    [233.75, 359.5], [229.46, 375.5], [59.04, 375.5], [54.75, 359.5], [54.75, 239.5], [54.75, 239.2], [48.75, 239.2], [45.75, 236.2], [31.4, 232.89],
    [26.75, 227.04], [26.75, 204], [51.25, 203], [54.62, 200.69], [54.75, 200.57], [54.84, 199.87], [54.25, 199.5], [14.25, 199.5], [14.25, 199], [8, 199],
    [0, 191], [0, 88], [8, 80], [14.25, 80], [14.25, 79.5], [54.25, 79.5], [54.84, 79.13], [54.75, 78.43], [54.62, 78.31], [51.25, 76], [26.75, 75],
    [26.75, 52.16], [31.4, 46.31], [45.75, 43], [48.75, 40], [54.75, 40], [119.25, 40], [119.25, 39.5], [119.25, 5], [124.25, 0], [164.25, 0], [169.25, 5],
    [169.25, 39.5], [169.25, 40],
    // The end walls' locks.
    [274.25, 87], [273.75, 87.5], [273, 87.5], [274.25, 192], [273.75, 191.5], [273, 191.5], [14.25, 87], [14.75, 87.5], [15.5, 87.5], [14.25, 192], [14.75, 191.5], [15.5, 191.5],
    // The hang hole.
    [160.75, 12], [164.25, 15.5], [160.75, 19], [127.75, 19], [124.25, 15.5], [127.75, 12], [138.25, 12], [144.25, 6], [150.25, 12],
];
const CREASES = [
    [273.5, 87.5, 273.5, 191.5],
    [15, 191.5, 15, 87.5],
    [54.75, 78.43, 54.75, 40],
    [119.25, 39.5, 169.25, 39.5],
    [233.75, 40, 233.75, 78.43],
    [233.75, 200.57, 233.75, 239.2],
    [233.75, 239.5, 54.75, 239.5],
    [54.75, 239.2, 54.75, 200.57],
    [234.25, 79.5, 234.25, 199.5],
    [234.25, 199.5, 54.25, 199.5],
    [54.25, 199.5, 54.25, 79.5],
    [54.25, 79.5, 234.25, 79.5],
    [233.75, 359.5, 54.75, 359.5],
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

describe('hanging display box vs Pacdora 102660', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(width).toBeCloseTo(288.5, 2);
        expect(height).toBeCloseTo(375.5, 2);
        // Pacdora: 4.7008 × 1.5512 × 7.0236 in inside, 4.7402 × 1.5906 × 7.1024 in outside.
        expect(result.sizes?.inner).toMatchObject({ length: 119.4, width: 39.4, depth: 178.4 });
        expect(result.sizes?.outer).toMatchObject({ length: 120.4, width: 40.4, depth: 180.4 });
        expect(sizeText(box())).toBe('120 × 40 × 180 mm');
    });

    it('cuts along its lines', () => {
        const ours = [...lines(result.cutPath)];
        for (const [x, y] of CUT) expect(off({ x, y }, ours), `${x}, ${y}`).toBeLessThan(0.12);
        // And nowhere else: as long as its cuts (1617.82 mm).
        expect(Math.abs(length(ours) - 1617.82)).toBeLessThan(1);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = CREASES.map(([x1, y1, x2, y2]) => [{ x: x1, y: y1 }, { x: x2, y: y2 }]);
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        expect(length(ours)).toBeCloseTo(length(theirs), 1);
    });

    it.each([
        [120, 40, 180, 0.5],
        [120, 40, 180, 0.3],
        [120, 40, 180, 1],
        [80, 30, 120, 0.5],
        [200, 60, 250, 0.5],
        [100, 25, 100, 0.4],
    ])('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(validateParams(box({ length, width, depth, thickness }))).toEqual([]);
        expect(summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01))).toEqual([]);
    });
});
