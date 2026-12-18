import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '../../types/design';
import { buildAssembly, DRAWER_STEPS } from '../three/assembly';
import { foldClashes, clashesAt, summariseClashes } from '../three/foldCollisions';
import { foldedBounds } from '../three/foldShape';
import { coincidentPanels } from '../three/layers';
import { generateDieline, validateParams } from './index';
import { flapFields, flapGroups } from './flaps';

/** Gift sleeve box against Pacdora's dieline 128022 (7.8976 × 4.3543 × 2.0079 in, 0.5 mm white board), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'gift-sleeve', length: 200.6, width: 110.6, depth: 51, thickness: 0.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());
const tray = (p: BoxParams) => generateDieline(p).panels.filter((q) => q.part === 'drawer');

type Line = [number, number, number, number];
/** Its creases on the tray's left top quarter and left foot, and on the sleeve (mm from the sheet's top left corner). */
const CREASES: Line[] = [
    ...([[126.5, 125.5, 327.1, 125.5], [126.5, 125.5, 126.5, 236.1], [75.5, 125.5, 75.5, 236.1], [65.5, 136, 65.5, 225.6], [15, 136.5, 15, 225.1]] as Line[]),
    ...([[127, 75, 326.6, 75], [136, 65, 317.6, 65], [136, 15.5, 136, 65], [136.5, 15, 317.1, 15], [127, 75, 127, 125.5], [77.379, 75.879, 101.75, 100.25]] as Line[]),
    ...([[136, 296.6, 317.6, 296.6], [136.5, 346.6, 317.1, 346.6], [77.379, 285.721, 101.75, 261.35]] as Line[]),
    ...([[473.6, 124.5, 676.7, 124.5], [473.6, 237.1, 676.7, 237.1], [473.6, 290.1, 676.7, 290.1], [473.6, 402.7, 676.7, 402.7]] as Line[]),
];
/** Points of its cut lines: the back left gusset and hooked ear, the front left ear, the left wall, the sleeve. */
const CUT: [number, number][] = [
    ...([[127, 125.5], [101.75, 100.25], [76.5, 100], [77.379, 75.879], [79.5, 75], [127, 70], [134.5, 64.5], [79.4, 64.5], [75.4, 60.5], [75.4, 25], [78.4, 22], [87.4, 22], [90.4, 25], [90.4, 39.5], [91.354, 39.71], [102, 15.5], [141.96, 0], [311.64, 0]] as [number, number][]),
    ...([[102, 297.1], [91.354, 321.31], [90.4, 321.1], [90.4, 306.6], [78.4, 303.6], [75.4, 342.1], [79.4, 346.1], [141.96, 361.6]] as [number, number][]),
    ...([[65.5, 136], [0, 151.5], [0, 210.1], [15, 225.1], [453.6, 151.5]] as [number, number][]),
    ...([[473.6, 72], [676.7, 72], [676.7, 402.7], [672.413, 418.7], [477.887, 418.7]] as [number, number][]),
];

const toLine = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
const lines = (d: string): Pt[][] =>
    d.split('M').filter((s) => s.trim()).map((s) => {
        const n = s.match(/-?[\d.]+/g)!.map(Number);
        const points = Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
        return s.includes('Z') ? [...points, points[0]] : points;
    });
const reach = (p: Pt, drawn: Pt[][]) => Math.min(...drawn.flatMap((l) => l.slice(1).map((b, i) => toLine(p, l[i], b))));

describe('gift sleeve box vs Pacdora 128022', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(result.overallSize.width).toBeCloseTo(676.7, 2);
        expect(result.overallSize.height).toBeCloseTo(418.7, 2);
        expect(result.sizes?.inner).toEqual({ length: 180, width: 90, depth: 50.4 });
        expect(result.sizes?.knife).toEqual({ length: 200.6, width: 110.6, depth: 51 });
        expect(result.sizes?.outer).toEqual({ length: 203.5, width: 113, depth: 53.4 });
    });

    it('cuts along its lines', () => {
        const drawn = lines(result.cutPath);
        for (const [x, y] of CUT) expect(reach({ x, y }, drawn), `${x}, ${y}`).toBeLessThan(0.05);
    });

    it('creases where it does', () => {
        const drawn = result.creasePaths.flatMap(lines);
        for (const [x1, y1, x2, y2] of CREASES)
            for (const u of [0, 0.25, 0.5, 0.75, 1]) expect(reach({ x: x1 + (x2 - x1) * u, y: y1 + (y2 - y1) * u }, drawn), `${x1}, ${y1} → ${x2}, ${y2}`).toBeLessThan(0.01);
        const total = drawn.reduce((sum, l) => sum + l.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - l[i].x, b.y - l[i].y), 0), 0);
        expect(total).toBeCloseTo(3873.86, 0);
    });

    it.each(['outside', 'inside'] as const)('marks the size asked for on its %s', (side) => {
        expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([200.6, 110.6, 51]);
    });

    it('offers its flap sizes', () => {
        expect(flapGroups(box()).map((g) => g.key)).toEqual(['wing', 'outerLength', 'glue', 'tab', 'endFlap', 'shoulder', 'foldOffset', 'bleed']);
        const f = flapFields(box());
        expect([f.wing, f.outerLength, f.glue, f.tab, f.endFlap, f.shoulder, f.foldOffset, f.bleed].map((v) => v.value)).toEqual([34, 203.1, 16, 15, 15, 10, 0.5, 3]);
        // A wider rim takes its room from the inside.
        expect(generateDieline(box({ flapSizes: { shoulder: 15 } })).sizes?.inner).toEqual({ length: 170, width: 80, depth: 50.4 });
    });

    it('folds its tray and its sleeve first, then slides the sleeve over the tray', () => {
        const at = (p: number) => Object.fromEntries(buildAssembly('gift-sleeve', result, p, 0.5).map((piece) => [piece.key, piece]));
        const ready = at(DRAWER_STEPS.slide[0]);
        expect([ready.drawer.fold, ready.sleeve.fold]).toEqual([1, 1]);
        const span = (piece: ReturnType<typeof at>[string]) => foldedBounds(piece.result.panels, 1).translate({ x: piece.position[0], y: piece.position[1], z: piece.position[2] } as never);
        expect(span(ready.sleeve).min.x).toBeGreaterThan(span(ready.drawer).max.x);
        const [sleeve, inside] = [span(at(1).sleeve), span(at(1).drawer)];
        for (const axis of ['x', 'y', 'z'] as const) {
            expect(inside.min[axis], axis).toBeGreaterThan(sleeve.min[axis]);
            expect(inside.max[axis], axis).toBeLessThan(sleeve.max[axis]);
        }
    });

    it.each([
        [200.6, 110.6, 51, 0.5], [200.6, 110.6, 51, 0.3], [200.6, 110.6, 51, 1.2], [150, 150, 40, 0.5], [120, 80, 40, 0.4], [300, 200, 80, 1], [100, 60, 25, 0.5], [110, 200, 50, 0.5],
    ])('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 30_000 }, (length, width, depth, thickness) => {
        const params = box({ length, width, depth, thickness });
        expect(validateParams(params)).toEqual([]);
        expect(summariseClashes(foldClashes(tray(params), 0.01))).toEqual([]);
        expect(summariseClashes(clashesAt(generateDieline(params).panels, 1))).toEqual([]);
        // Shut, only flaps that the view sets in layers share a plane.
        expect(coincidentPanels(tray(params), 1).every(([a, b]) => /^(gusset|wall|ear)-/.test(a) && /^(gusset|wall|ear)-/.test(b))).toBe(true);
    });
});
