import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '../../types/design';
import { buildAssembly, ROLL_LID_STEPS } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { foldClashes, clashesAt, summariseClashes } from '../three/foldCollisions';
import { extractPart, generateDieline, validateParams } from './index';
import { LOCK_TRAY_STAGES } from './styles/lock-lid-base';

/** Box with lid against Pacdora's dieline 160024 (11.8898 × 11.8898 × 9.8819 in, 1.5 mm E-flute), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'lock-lid-base', length: 302, width: 302, depth: 251, thickness: 1.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

type Line = [number, number, number, number];
/** Its creases (mm from the sheet's top left corner): the base's, then the lid's. */
const CREASES: Line[] = [
    [251, 251, 553, 251], [553, 251, 553, 553], [553, 553, 251, 553], [251, 553, 251, 251], [249.5, 0, 249.5, 251], [554.5, 0, 554.5, 251], [249.5, 553, 249.5, 804], [554.5, 553, 554.5, 804],
    [903, 247.25, 1211, 247.25], [1211, 247.25, 1211, 556.75], [1211, 556.75, 903, 556.75], [903, 556.75, 903, 247.25], [901.5, 163.25, 901.5, 247.25], [1212.5, 163.25, 1212.5, 247.25], [901.5, 556.75, 901.5, 640.75], [1212.5, 556.75, 1212.5, 640.75],
];
/** Points of its cut lines: the base's back left flap, tab and slit, its corners, then the lid's. */
const CUT: [number, number][] = [
    [0, 251], [199, 251], [199, 150.5], [190, 150.5], [174, 134.5], [174, 106.5], [180, 100.5], [199, 0], [605, 0], [804, 251], [804, 553], [0, 553],
    [99, 326.5], [99, 307.5], [108, 298.5], [152, 298.5], [705, 477.5], [696, 505.5], [652, 505.5],
    [819, 247.25], [850.5, 219.25], [841.5, 219.25], [824.5, 202.25], [824.5, 197.25], [830.5, 191.25], [850.5, 163.25], [1263.5, 163.25], [1295, 556.75],
    [845.5, 324.25], [845.5, 304.25], [854.5, 295.25], [876.5, 295.25],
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
const sheets = new Map<string, ReturnType<typeof generateDieline>>();
const at = (params: BoxParams, p: number) => {
    const key = JSON.stringify(params);
    if (!sheets.has(key)) sheets.set(key, generateDieline(params));
    const pieces = buildAssembly('lock-lid-base', sheets.get(key)!, p, params.thickness!);
    return ['base', 'lid'].map((key) => pieces.find((q) => q.key === key)!);
};

describe('box with lid vs Pacdora 160024', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(result.overallSize.width).toBeCloseTo(1295, 2);
        expect(result.overallSize.height).toBeCloseTo(804, 2);
        expect(result.sizes?.inner).toEqual({ length: 300, width: 300, depth: 250 });
        expect(result.sizes?.knife).toEqual({ length: 302, width: 302, depth: 251 });
        expect(result.sizes?.outer).toEqual({ length: 306, width: 303, depth: 251.5 });
    });

    it('cuts along its lines, and its slits are open at the corner only', () => {
        const drawn = lines(result.cutPath);
        for (const [x, y] of CUT) expect(reach({ x, y }, drawn), `${x}, ${y}`).toBeLessThan(0.09);
        // Between the ends of a slit the board is whole.
        for (const p of [{ x: 125.5, y: 312.5 }, { x: 678.5, y: 491.5 }, { x: 861, y: 309.75 }]) expect(reach(p, drawn)).toBeGreaterThan(8);
    });

    it('creases where it does, and nowhere else', () => {
        const drawn = result.creasePaths.flatMap(lines);
        const length = (l: Pt[]) => l.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - l[i].x, b.y - l[i].y), 0);
        for (const [x1, y1, x2, y2] of CREASES)
            for (const u of [0, 0.25, 0.5, 0.75, 1]) expect(reach({ x: x1 + (x2 - x1) * u, y: y1 + (y2 - y1) * u }, drawn), `${x1}, ${y1} → ${x2}, ${y2}`).toBeLessThan(0.01);
        expect(drawn.reduce((s, l) => s + length(l), 0)).toBeCloseTo(3783, 1);
    });

    it.each(['outside', 'inside'] as const)('marks the size asked for on its %s', (side) => {
        expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([302, 302, 251]);
    });

    it('folds as on Pacdora: side walls and end flaps, the long walls, the tabs; then puts the lid on', () => {
        const { side, long, flap, shut, tab } = LOCK_TRAY_STAGES;
        expect(flap).toEqual(side);
        expect(long[0]).toBeGreaterThanOrEqual(side[1]);
        expect(shut[0]).toBeGreaterThanOrEqual(long[1]);
        expect(tab[1]).toBeGreaterThan(shut[1]);
        for (let p = 0; p <= 1.0001; p += 0.05) {
            const [b, l] = at(box(), p);
            expect(l.fold).toBe(b.fold);
            if (p > ROLL_LID_STEPS.over[0] + 1e-6) expect(b.fold).toBe(1);
        }
    });

    it('takes the lid over the base, not through it', () => {
        for (const params of [box(), box({ length: 150, width: 300, depth: 90 })]) {
            for (let p: number = ROLL_LID_STEPS.over[0]; p <= ROLL_LID_STEPS.over[1]; p += 0.01) {
                const [b, l] = at(params, p).map(pieceWorldBounds);
                expect(l.clone().expandByScalar(-0.5).intersectsBox(b), p.toFixed(3)).toBe(false);
            }
        }
    });

    it.each([0.35, 1.5, 3])('leaves no gap between the closed lid and the base: %s mm board', (thickness) => {
        for (const patch of [{}, { length: 200, width: 150, depth: 100 }]) {
            const [base, lid] = at(box({ thickness, ...patch }), 1);
            const [b, l] = [base, lid].map(pieceWorldBounds);
            // Faces: the base's board is outside its fold planes (and stretched with it), the lid's inside is on its own.
            (['x', 'z'] as const).forEach((axis) => {
                const board = thickness * base.scale![axis === 'x' ? 0 : 2];
                expect(b.min[axis] - board).toBeCloseTo(l.min[axis], 2);
                expect(b.max[axis] + board).toBeCloseTo(l.max[axis], 2);
                expect(base.scale![axis === 'x' ? 0 : 2]).toBeLessThan(1.1);
            });
            expect(l.max.y - b.max.y).toBeCloseTo(0.05, 2);
            expect(at(box({ thickness, ...patch }), ROLL_LID_STEPS.close[0])[0].scale).toEqual([1, 1, 1]);
        }
    });

    it.each([
        [302, 302, 251, 1.5], [200, 150, 100, 0.5], [150, 200, 100, 3], [100, 60, 30, 0.35], [300, 150, 90, 0.5], [80, 80, 40, 1.5], [400, 300, 300, 3],
    ])('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        const params = box({ length, width, depth, thickness });
        expect(validateParams(params)).toEqual([]);
        for (const part of ['lid', 'base']) {
            const { panels } = extractPart(generateDieline(params), part);
            expect(summariseClashes(foldClashes(panels, 0.01)), part).toEqual([]);
            expect(summariseClashes(clashesAt(panels, 1)), part).toEqual([]);
        }
    });
});
