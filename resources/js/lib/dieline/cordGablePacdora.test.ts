import { describe, expect, it } from 'vitest';
import type { BoxParams, Panel, Pt } from '../../types/design';
import { clashesAt, summariseClashes } from '../three/foldCollisions';
import { generateDieline } from './index';

/** Roofing cord buckle bottom box against Pacdora's dieline 112047 (2.7559 × 1.9685 × 2.3622 in, 0.5 mm board). */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'cord-gable', length: 70, width: 50, depth: 60, thickness: 0.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

/** Pacdora's cut outline read from the .ai, in mm from the sheet's top left (y down), without its 0.3 mm root rounds. */
const CUT: [number, number][] = [
    ...([[13, 53.5], [13, 0], [83, 0], [83, 30.069], [88.474, 23.5], [108, 23.5], [127.526, 23.5], [133, 30.069], [133, 0], [203, 0]] as [number, number][]),
    ...([[203, 30.069], [208.474, 23.5], [228, 23.5], [247.026, 23.5], [252.5, 30.069], [252.5, 113.5], [228, 136.5], [229.33, 141.465]] as [number, number][]),
    ...([[228.64, 144.935], [225.467, 146.5], [203.5, 146.5], [179.75, 138.5], [179.75, 148.5], [178.578, 151.328], [175.75, 152.5], [160.25, 152.5]] as [number, number][]),
    ...([[157.422, 151.328], [156.25, 148.5], [156.25, 138.5], [132.5, 146.5], [110.533, 146.5], [107.36, 144.935], [106.67, 141.465], [108, 136.5]] as [number, number][]),
    ...([[82.5, 152.5], [64, 152.5], [61.172, 151.328], [60, 148.5], [60, 138.5], [36, 138.5], [36, 148.5], [34.828, 151.328], [32, 152.5]] as [number, number][]),
    ...([[13.5, 152.5], [13, 113.3], [0, 109.817], [0, 57.483], [13, 54]] as [number, number][]),
];
/** Its creases. */
const FOLDS: [number, number, number, number][] = [
    ...([[13, 53.5, 83, 53.5], [13, 113.5, 83, 113.5], [13, 54, 13, 113.3], [83, 53.5, 133, 53.5], [83, 113.5, 133, 113.5], [83, 53.5, 83, 113.5]] as [number, number, number, number][]),
    ...([[133, 53.5, 203, 53.5], [203, 53.5, 203, 113.5], [133, 113.5, 203, 113.5], [133, 53.5, 133, 113.5], [203, 53.5, 252.5, 53.5], [203, 113.5, 252.5, 113.5]] as [number, number, number, number][]),
    ...([[13, 13.5, 83, 13.5], [133, 13.5, 203, 13.5], [83, 53.5, 108, 23.5], [108, 23.5, 133, 53.5], [203, 53.5, 228, 23.5], [228, 23.5, 252.5, 53.5]] as [number, number, number, number][]),
];

const toEdge = (p: Pt, polygon: Pt[]) =>
    Math.min(
        ...polygon.map((a, i) => {
            const b = polygon[(i + 1) % polygon.length];
            const [dx, dy] = [b.x - a.x, b.y - a.y];
            const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
        }),
    );

describe('roofing cord buckle bottom box vs Pacdora 112047', () => {
    it('has its sheet size, outline and creases', () => {
        expect(result.overallSize.width).toBeCloseTo(252.5, 2);
        expect(result.overallSize.height).toBeCloseTo(152.5, 2);
        for (const [x, y] of CUT) expect(Math.min(...result.panels.map((p) => toEdge({ x, y }, p.polygon))), `${x}, ${y}`).toBeLessThan(0.12);
        const lines = result.panels.filter((p) => p.hinge && p.hingeKind !== 'bend').map((p) => p.hinge!);
        expect(lines).toHaveLength(FOLDS.length);
        const off = (p: Pt, x: number, y: number) => Math.hypot(p.x - x, p.y - y);
        for (const [x0, y0, x1, y1] of FOLDS) {
            const nearest = Math.min(...lines.map(({ a, b }) => Math.min(off(a, x0, y0) + off(b, x1, y1), off(b, x0, y0) + off(a, x1, y1))));
            expect(nearest, `${x0}, ${y0} – ${x1}, ${y1}`).toBeLessThan(0.6);
        }
    });

    it('has two cord holes in each band, where Pacdora has them', () => {
        const centre = (hole: Pt[]) => [hole.reduce((s, q) => s + q.x, 0) / hole.length, hole.reduce((s, q) => s + q.y, 0) / hole.length];
        const holes = result.panels.flatMap((p) => p.holes ?? []);
        const at = holes.map(centre).sort((a, b) => a[0] - b[0]);
        [[34, 6.75], [62, 6.75], [154, 6.75], [182, 6.75]].forEach(([x, y], i) => {
            expect(at[i][0]).toBeCloseTo(x, 1);
            expect(at[i][1]).toBeCloseTo(y, 1);
        });
        for (const h of holes) expect(Math.max(...h.map((q) => q.x)) - Math.min(...h.map((q) => q.x))).toBeCloseTo(4, 1);
    });

    it('follows the board: the same sheet in any paperboard, wider gaps in flute', () => {
        const by = (p: BoxParams, id: string) => generateDieline(p).panels.find((q) => q.id === id) as Panel;
        for (const thickness of [0.26, 0.32, 0.42, 0.5]) expect(generateDieline(box({ thickness })).cutPath).toBe(result.cutPath);
        const flute = generateDieline(box({ thickness: 1.5 }));
        // The last wall gives up a board for the glue joint; the height does not change.
        expect(flute.overallSize.width).toBeCloseTo(251.5, 1);
        expect(flute.overallSize.height).toBeCloseTo(152.5, 1);
        const width = (q: Panel) => Math.max(...q.polygon.map((v) => v.x)) - Math.min(...q.polygon.map((v) => v.x));
        expect(width(by(box({ thickness: 1.5 }), 'side-2'))).toBeCloseTo(48.5, 1);
    });

    it.each([0.27, 0.5, 0.8, 1.5])('shuts without its panels going through each other in %s mm board', (thickness) => {
        const { panels } = generateDieline(box({ thickness }));
        for (let i = 0; i <= 40; i++) expect(summariseClashes(clashesAt(panels, i / 40)), `${i / 40}`).toEqual([]);
    });
});
