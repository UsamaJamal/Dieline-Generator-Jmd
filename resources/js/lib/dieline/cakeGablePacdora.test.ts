import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { generateDieline } from './index';

/** Cake box with a window against Pacdora's dieline 11229001 (220 × 110 × 120 mm, 0.5 mm board), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'cake-gable', length: 220, width: 110, depth: 120, thickness: 0.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

/** Where its cuts start, end and turn (mm, from the top left corner of the sheet): outline, grips, slots and window. */
const CUT: [number, number][] = [
    ...([[25, 118.55], [47.24, 55.04], [47.24, 22.04], [58.24, 11.04], [69.24, 22.04], [69.43, 22.25], [69.69, 22.14], [85.04, 0.21], [85.46, 0], [184.55, 0]] as [number, number][]),
    ...([[184.96, 0.21], [200.31, 22.14], [200.58, 22.25], [200.77, 22.04], [211.77, 11.04], [222.77, 22.04], [222.77, 55.04], [244.57, 118.3], [245, 118.55], [245.46, 118.24]] as [number, number][]),
    ...([[283.48, 30.29], [300, 19.43], [316.52, 30.29], [354.54, 118.24], [355, 118.55], [377.24, 55.04], [377.24, 22.04], [388.24, 11.04], [399.24, 22.04], [399.43, 22.25]] as [number, number][]),
    ...([[399.69, 22.14], [415.05, 0.21], [415.46, 0], [514.54, 0], [514.96, 0.21], [530.31, 22.14], [530.58, 22.25], [530.77, 22.04], [541.77, 11.04], [552.77, 22.04]] as [number, number][]),
    ...([[552.77, 55.04], [574.57, 118.3], [575, 118.55], [575.46, 118.24], [613.48, 30.29], [630, 19.43], [646.52, 30.29], [684.5, 118.55], [684.5, 238.55], [630, 293.55]] as [number, number][]),
    ...([[630, 309.55], [624, 315.55], [575.5, 315.55], [575.5, 238.85], [575.4, 238.55], [575, 238.35], [574.6, 238.55], [519.75, 293.55], [519.75, 309.55], [513.75, 315.55]] as [number, number][]),
    ...([[416.25, 315.55], [410.25, 309.55], [410.25, 293.55], [355.4, 238.55], [355, 238.35], [354.6, 238.55], [354.5, 238.85], [354.5, 315.55], [306, 315.55], [300, 309.55]] as [number, number][]),
    ...([[300, 293.55], [245.4, 238.55], [245, 238.35], [244.6, 238.55], [244.5, 238.85], [244.5, 315.55], [196, 315.55], [190, 309.55], [190, 293.55], [80, 293.55]] as [number, number][]),
    ...([[80, 309.55], [74, 315.55], [25.5, 315.55], [25.5, 238.85], [25.4, 238.55], [25, 238.35], [0, 231.65], [0, 125.24], [98.5, 55.04], [98.5, 36.04]] as [number, number][]),
    ...([[107.5, 27.04], [162.5, 27.04], [171.5, 36.04], [171.5, 55.04], [428.5, 55.04], [428.5, 36.04], [437.5, 27.04], [492.5, 27.04], [501.5, 36.04], [501.5, 55.04]] as [number, number][]),
    ...([[298.5, 78.28], [298.5, 40.93], [300, 39.43], [301.5, 40.93], [301.5, 78.28], [300, 79.78], [628.5, 78.28], [628.5, 40.93], [630, 39.43], [631.5, 40.93]] as [number, number][]),
    ...([[631.5, 78.28], [630, 79.78], [385, 138.54], [545, 138.54], [553, 146.54], [553, 210.55], [545, 218.55], [385, 218.55], [377, 210.55], [377, 146.54]] as [number, number][]),
];

/** Its creases, as [x1, y1, x2, y2]. */
const CREASES: [number, number, number, number][] = [
    // The walls' posts and the eaves, all in one line.
    ...([[25, 118.5, 25, 238.3], [245, 118.5, 245, 238.3], [355, 118.5, 355, 238.3], [575, 118.5, 575, 238.3]] as [number, number, number, number][]),
    ...([[25, 118.5, 684.5, 118.5]] as [number, number, number, number][]),
    // The foot, between the round corners, and the ridges beside the grips.
    ...([[25.4, 238.5, 244.6, 238.5], [245.4, 238.5, 354.6, 238.5], [355.4, 238.5, 574.6, 238.5], [575.4, 238.5, 684.5, 238.5]] as [number, number, number, number][]),
    ...([[47.2, 55, 98.5, 55], [171.5, 55, 222.8, 55], [377.2, 55, 428.5, 55], [501.5, 55, 552.8, 55]] as [number, number, number, number][]),
];

const toLine = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
/** The cut path as single straight cuts. */
const cuts = (() => {
    const out: [Pt, Pt][] = [];
    let from: Pt = { x: 0, y: 0 };
    let start = from;
    for (const [, c, rest] of result.cutPath.matchAll(/([MLZ])([^MLZ]*)/g)) {
        const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
        const to = c === 'Z' ? start : { x: n[0], y: n[1] };
        if (c === 'M') start = to;
        else out.push([from, to]);
        from = to;
    }
    return out;
})();

describe('cake box with a window vs Pacdora 11229001', () => {
    it('has its sheet size', () => {
        expect(result.overallSize.width).toBeCloseTo(684.5, 1);
        expect(Math.abs(result.overallSize.height - 315.545)).toBeLessThan(0.06);
        expect(result.bleed).toBe(3);
    });

    it('cuts where it does, and nowhere else', () => {
        const off = CUT.map(([x, y]) => ({ x, y, d: Math.min(...cuts.map(([a, b]) => toLine({ x, y }, a, b))) })).filter((q) => q.d > 0.12);
        expect(off).toEqual([]);
        const length = cuts.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        expect(Math.abs(length - 3827.2)).toBeLessThan(3);
    });

    it('creases where it does, and nowhere else', () => {
        const round = (lines: number[][]) => lines.map(([x1, y1, x2, y2]) => (x1 + y1 <= x2 + y2 ? [x1, y1, x2, y2] : [x2, y2, x1, y1]));
        const ours = round(result.creasePaths.map((d) => d.match(/-?[\d.]+/g)!.map(Number)));
        const theirs = round(CREASES);
        const missing = theirs.filter((a) => !ours.some((b) => a.every((v, i) => Math.abs(v - b[i]) < 0.15)));
        expect(missing).toEqual([]);
        expect(ours).toHaveLength(theirs.length);
    });

    it('stands with its handles together over the middle and its ends against them', () => {
        const at = (id: string, pick: (p: Pt[]) => Pt) => {
            const { polygon } = result.panels.find((p) => p.id === id)!;
            return toWorld(pick(polygon)).applyMatrix4(panelMatrices(buildFoldTree(result.panels), 1).get(id)!).applyQuaternion(styleOrientation('cake-gable'));
        };
        const top = (p: Pt[]) => p.reduce((a, b) => (b.y < a.y ? b : a));
        const [back, front, wall] = [at('back-handle', top), at('front-handle', top), at('front', (p) => p[0])];
        expect(Math.abs(back.z - front.z)).toBeLessThan(1.5);
        expect(back.y).toBeGreaterThan(wall.y + 80);
        const [one, two] = [at('end-1', top), at('end-2', top)];
        expect(Math.abs(one.x - two.x)).toBeLessThan(120);
        expect(one.y).toBeGreaterThan(wall.y + 70);
    });

    it.each([
        [220, 110, 120, 0.5], [220, 110, 120, 1.5], [220, 110, 120, 3], [220, 110, 120, 5], [300, 200, 150, 0.5], [150, 150, 100, 0.5], [120, 80, 60, 0.5], [400, 150, 200, 1.5], [110, 100, 200, 0.5],
    ])('shuts without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01))).toEqual([]);
    });
});
