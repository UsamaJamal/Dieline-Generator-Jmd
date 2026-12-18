import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { generateDieline, sizeText, validateParams } from './index';

/** Pacdora's hook box with a window 102622 in the size of its file: 4.0157 in a side, 0.5 mm board. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'hook-window', length: 102, width: 102, depth: 102, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
const result = generateDieline(box());
const { width, height } = result.overallSize;

/** Every point of its cut lines (the ends of lines and curves), in mm on the sheet. */
const CUT = [
    [16, 115.75], [16, 95.75], [36, 75.75], [16, 55.75], [16, 37.75], [18, 35.75], [21.53, 15.75], [112.47, 15.75], [116, 35.75], [118, 37.75], [118, 55.75], [98, 75.75], [118, 95.75], [118, 115.75], [119, 115.75], [119, 109.75], [122, 106.75], [129.42, 74.63], [141.84, 64.75], [216.5, 64.75], [216.5, 112.75], [219.58, 115.68], [219.75, 115.75], [220, 115.5], [220, 14.25], [220.5, 14.25], [220.5, 7.5], [228, 0], [314, 0], [321.5, 7.5], [321.5, 14.25], [322, 14.25], [322, 115.5], [322.25, 115.75], [322.42, 115.68], [325.5, 112.75], [325.5, 64.75], [400.66, 64.75], [413.08, 74.63], [420.5, 106.75], [423.5, 109.75], [423.5, 216.75], [423.5, 222.75], [420.5, 225.75], [413.08, 257.87], [400.66, 267.75], [325.5, 267.75], [325.5, 219.75], [322.42, 216.82], [322.25, 216.75], [322, 217], [322, 318.75], [321.5, 318.75], [321.5, 325.5], [314, 333], [228, 333], [220.5, 325.5], [220.5, 318.75], [220, 318.75], [220, 217], [219.75, 216.75], [219.58, 216.82], [216.5, 219.75], [216.5, 267.75], [141.34, 267.75], [128.92, 257.87], [121.5, 225.75], [118.5, 222.75], [118.5, 216.75], [16, 216.75], [0, 212.46], [0, 120.04],
    // The tucks' locks.
    [227.5, 14.25], [228, 14.75], [228, 15.5], [314.5, 14.25], [314, 14.75], [314, 15.5], [314.5, 318.75], [314, 318.25], [314, 317.5], [227.5, 318.75], [228, 318.25], [228, 317.5],
    // The window and the hang tab's holes.
    [245.5, 147.13], [251.88, 140.75], [290.13, 140.75], [296.5, 147.13], [296.5, 185.38], [290.13, 191.75], [251.88, 191.75], [245.5, 185.38],
    [52, 92.25], [54.5, 89.75], [63, 89.75], [67, 85.75], [71, 89.75], [79.5, 89.75], [82, 92.25], [79.5, 94.75], [54.5, 94.75],
    [52, 59.25], [54.5, 61.75], [63, 61.75], [67, 65.75], [71, 61.75], [79.5, 61.75], [82, 59.25], [79.5, 56.75], [54.5, 56.75],
];
const CREASES = [
    [16, 115.75, 16, 216.75],
    [322.25, 216.75, 423.5, 216.75],
    [228, 318, 314, 318],
    [118.5, 115.75, 219.75, 115.75],
    [322.25, 115.75, 423.5, 115.75],
    [228, 15, 314, 15],
    [220, 115.25, 322, 115.25],
    [16, 115.75, 118, 115.75],
    [18, 35.75, 116, 35.75],
    [36, 75.75, 98, 75.75],
    [118, 115.75, 118, 216.75],
    [220, 115.5, 220, 217],
    [322, 115.5, 322, 217],
    [118.5, 216.75, 219.75, 216.75],
    [220, 217.25, 322, 217.25],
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

describe('square hanging toy box with window vs Pacdora 102622', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(width).toBeCloseTo(423.5, 2);
        expect(height).toBeCloseTo(333, 2);
        // Pacdora: 3.9921 × 3.9921 × 3.9528 in inside, 4.0315 in a side outside.
        expect(result.sizes?.inner).toMatchObject({ length: 101.4, width: 101.4, depth: 100.4 });
        expect(result.sizes?.outer).toMatchObject({ length: 102.4, width: 102.4, depth: 102.4 });
        expect(sizeText(box())).toBe('102 × 102 × 102 mm');
    });

    it('cuts along its lines', () => {
        const ours = [...lines(result.cutPath)];
        for (const [x, y] of CUT) expect(off({ x, y }, ours), `${x}, ${y}`).toBeLessThan(0.12);
        // And nowhere else: as long as its cuts (2453.91 mm), less the half mm where Pacdora cuts along the left top dust
        // flap's crease and a few tenths its curves lose to straight pieces.
        expect(Math.abs(length(ours) - 2453.91)).toBeLessThan(1.5);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = CREASES.map(([x1, y1, x2, y2]) => [{ x: x1, y: y1 }, { x: x2, y: y2 }]);
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        expect(length(ours)).toBeCloseTo(length(theirs), 1);
    });

    it.each([
        [102, 102, 102, 0.5],
        [102, 102, 102, 0.3],
        [102, 102, 102, 1],
        [80, 50, 120, 0.5],
        [150, 60, 100, 0.5],
        [60, 60, 200, 0.4],
    ])('folds with nothing through anything but its tucks brushing past the dust flaps: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(validateParams(box({ length, width, depth, thickness }))).toEqual([]);
        // As on every tuck carton: the tucks' corners push past the dust flaps' feet on their way in, and are clear of them shut.
        const clashes = summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01));
        expect(clashes.filter((c) => !/^dust-(top|bottom)-(left|right) × \1-tuck \((pierce|tunnel)\) @ 0\.(6[0-4]|9[5-9])–0\.(6[0-4]|9[5-9]) /.test(c))).toEqual([]);
    });
});
