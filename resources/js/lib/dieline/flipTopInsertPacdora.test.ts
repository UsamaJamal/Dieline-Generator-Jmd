import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { generateDieline } from './index';

/** Flip top box with a rectangular insert against Pacdora's dieline 150170 (313 × 202 × 62 mm, 1.5 mm E-flute), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'flip-top-insert', length: 313, width: 202, depth: 62, thickness: 1.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

type Line = [number, number, number, number];
const mirrored = (lines: Line[]): Line[] => lines.flatMap(([x1, y1, x2, y2]): Line[] => [[x1, y1, x2, y2], [574 - x1, y1, 574 - x2, y2]]);

/** Its creases, as [x1, y1, x2, y2] on the sheet (mm, from the top left corner). */
const CREASES: Line[] = [
    // Across: the lid's front flap, the lid, the back wall, the front wall, the insert and its back flap.
    ...([[135.5, 62, 438.5, 62], [135.5, 265.5, 438.5, 265.5], [130.5, 327.5, 443.5, 327.5], [131.5, 529.5, 442.5, 529.5], [139.5, 590, 434.5, 590], [139.5, 790.5, 434.5, 790.5]] as Line[]),
    ...mirrored([
        // Lid and wall flaps, the side wall (broken by the slots) and the rim of the double wall.
        ...([[132, 2.5, 132, 61], [135.5, 62, 135.5, 265.5], [132, 266.5, 132, 326], [133, 531, 133, 590]] as Line[]),
        ...([[130.5, 327.5, 130.5, 371], [130.5, 406, 130.5, 451], [130.5, 486, 130.5, 529.5], [68.5, 327.5, 68.5, 529.5], [63.5, 329, 63.5, 528]] as Line[]),
        // The insert's side flap, the door's two creases and those of its end strips.
        ...([[139.5, 591.5, 139.5, 790.5], [169, 630.25, 169, 750.25], [227, 630.25, 227, 750.25]] as Line[]),
        ...([[198.5, 615.25, 198.5, 630.25], [256.5, 615.25, 256.5, 630.25], [198.5, 750.25, 198.5, 765.25], [256.5, 750.25, 256.5, 765.25]] as Line[]),
    ]),
];

/** Points of the left half of its cut outline, from the lid's front flap down to the insert's back flap; the right half mirrors it. */
const CUT: [number, number][] = [
    ...([[134.5, 0], [132, 2.5], [80, 48], [93, 61], [84.87, 81.478], [75, 95.574], [75, 231.926], [84.87, 246.022], [51, 266.5], [51, 324.5]] as [number, number][]),
    ...([[63.5, 329], [3.75, 329], [3.75, 369], [0, 370.5], [0, 406.5], [3.75, 408], [0, 450.5], [0, 486.5], [3.75, 528], [68.5, 529.5]] as [number, number][]),
    ...([[52, 532.5], [52, 590], [88.894, 605.06], [80, 616.651], [139.5, 790.5]] as [number, number][]),
];

/** The cuts inside the insert. */
const DOORS: Line[] = [[287, 615.25, 287, 765.25], [277, 615.25, 297, 615.25], [277, 765.25, 297, 765.25], ...mirrored([[198.5, 615.25, 277, 615.25], [198.5, 765.25, 277, 765.25], [169, 630.25, 256.5, 630.25], [169, 750.25, 256.5, 750.25]])];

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
const toCut = (p: Pt) => Math.min(...cuts.map(([a, b]) => toLine(p, a, b)));

describe('flip top box with a rectangular insert vs Pacdora 150170', () => {
    it('has its sheet size and its inside and outside', () => {
        expect(result.overallSize.width).toBeCloseTo(574, 2);
        expect(result.overallSize.height).toBeCloseTo(850, 2);
        expect(result.sizes).toMatchObject({ inner: { length: 298, width: 200, depth: 60 }, knife: { length: 313, width: 202, depth: 62 }, outer: { length: 314, width: 204.5, depth: 63 } });
        expect(result.bleed).toBe(5);
    });

    it('cuts along its outline, the lid to the top of the sheet', () => {
        for (const [x, y] of CUT) for (const q of [{ x, y }, { x: 574 - x, y }]) expect(toCut(q), `${q.x}, ${q.y}`).toBeLessThan(0.1);
    });

    it('cuts its four slots', () => {
        const slots = result.panels.find((p) => p.id === 'base')!.holes!.map((h) => [Math.min(...h.map((q) => q.x)), Math.min(...h.map((q) => q.y)), Math.max(...h.map((q) => q.x)), Math.max(...h.map((q) => q.y))]);
        expect(slots.map((s) => s.map((v) => Math.round(v * 100) / 100)).sort((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual([[130.5, 368.5, 135.5, 408.5], [130.5, 448.5, 135.5, 488.5], [438.5, 368.5, 443.5, 408.5], [438.5, 448.5, 443.5, 488.5]]);
    });

    it('cuts the two doors and the thumb holes of the insert, each line once', () => {
        for (const [x1, y1, x2, y2] of DOORS) for (const u of [0.02, 0.3, 0.5, 0.7, 0.98]) expect(toCut({ x: x1 + (x2 - x1) * u, y: y1 + (y2 - y1) * u }), `${x1}, ${y1} – ${x2}, ${y2}`).toBeLessThan(0.01);
        expect(toCut({ x: 287, y: 605.25 })).toBeLessThan(0.1);
        expect(toCut({ x: 287, y: 775.25 })).toBeLessThan(0.1);
        // 5211.4 mm of cuts in the file.
        expect(cuts.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0)).toBeGreaterThan(5208);
        expect(cuts.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0)).toBeLessThan(5214);
    });

    it('creases where it does, and nowhere else', () => {
        const round = (lines: number[][]) => lines.map(([x1, y1, x2, y2]) => (x1 + y1 <= x2 + y2 ? [x1, y1, x2, y2] : [x2, y2, x1, y1]).map((v) => v.toFixed(1)).join(' ')).sort();
        expect(round(result.creasePaths.map((d) => d.match(/-?[\d.]+/g)!.map(Number)))).toEqual(round(CREASES));
    });

    it('holds its insert over the floor, with the ledges of its doors on the floor', () => {
        const at = (id: string) => {
            const { polygon } = result.panels.find((p) => p.id === id)!;
            const m = panelMatrices(buildFoldTree(result.panels), 1).get(id)!;
            const mean = (a: 'x' | 'y') => (Math.min(...polygon.map((q) => q[a])) + Math.max(...polygon.map((q) => q[a]))) / 2;
            return toWorld({ x: mean('x'), y: mean('y') }).applyMatrix4(m).applyQuaternion(styleOrientation('flip-top-insert'));
        };
        const floor = at('base');
        expect(at('front').z).toBeGreaterThan(floor.z + 50);
        expect(at('insert').y - floor.y).toBeCloseTo(60.5, 0);
        for (const side of ['left', 'right']) {
            expect(at(`ledge-${side}`).y - floor.y).toBeGreaterThan(1.5);
            expect(at(`ledge-${side}`).y - floor.y).toBeLessThan(5);
        }
        expect(at('lid').y).toBeGreaterThan(at('insert').y);
    });

    it.each([
        [313, 202, 62, 1.5], [313, 202, 62, 0.5], [313, 202, 62, 3], [200, 300, 60, 1.5], [400, 300, 100, 1.5], [150, 100, 30, 1.5], [200, 200, 100, 1.5], [313, 202, 62, 4], [313, 202, 62, 5], [300, 200, 200, 1.5], [200, 120, 80, 3],
    ])('shuts without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01))).toEqual([]);
    });
});
