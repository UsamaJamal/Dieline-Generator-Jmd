import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '../../types/design';
import { clashesAt, foldClashes, rubbing, summariseClashes } from '../three/foldCollisions';
import { foldShape, foldedBounds } from '../three/foldShape';
import { generateDieline, validateParams } from './index';
import { FLIP_TOP_STAGES } from './styles/flip-top-easy';

/** Easy flip top box against Pacdora's dieline 152210 (3.9606 × 5.9291 × 3.9803 in, 0.5 mm white board), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'flip-top-easy', length: 100.6, width: 150.6, depth: 101.1, thickness: 0.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

type Line = [number, number, number, number];
/** The creases on the left half of its sheet (mm from the top left corner); the right half mirrors it. */
const CREASES: Line[] = [
    [12, 99.1, 12, 250.7], [61.8, 99.6, 61.8, 250.2], [112.1, 99.6, 112.1, 250.2], [213.2, 100.3, 213.2, 249.5], [213.6, 100.1, 313.4, 100.1], [213.6, 249.7, 313.4, 249.7],
    [112.6, 49.3, 112.6, 98.535], [112.6, 251.265, 112.6, 300.5], [112.1, 99.6, 212.474, 99.6], [112.1, 250.2, 212.474, 250.2],
];
/** Points of its cut lines on the same half. */
const CUT: [number, number][] = [
    [112.688, 99.226], [112.6, 98.535], [109.1, 96.1], [21.7, 96.1], [18.5, 92.9], [18.5, 62.05], [21.7, 58.85], [37.3, 62.05], [38.3, 71.45], [39.3, 53], [42.5, 49.8], [110.6, 49.8], [112.6, 49.3], [185, 49.3], [210.2, 74.5], [210.2, 96.1], [212.781, 100.072],
    [213.7, 12.5], [226.2, 0], [300.8, 0], [0, 101.1], [2, 99.1], [12, 99.1], [12.5, 100.1], [59.8, 100.1], [61.8, 99.6],
    [109.1, 253.7], [42.5, 253.7], [39.3, 256.9], [38.3, 275.35], [37.3, 265.95], [34.1, 262.75], [18.5, 296.8], [110.6, 300], [185, 300.5], [210.2, 275.3], [226.2, 349.8],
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
const SIZES: [number, number, number, number][] = [
    [100.6, 150.6, 101.1, 0.5], [100, 100, 100, 0.5], [150, 100, 120, 0.3], [60, 90, 60, 0.35], [200, 300, 150, 1.5], [80, 200, 150, 0.5],
];

describe('easy flip top box vs Pacdora 152210', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(result.overallSize.width).toBeCloseTo(527, 2);
        expect(result.overallSize.height).toBeCloseTo(349.8, 2);
        expect(result.sizes?.inner).toEqual({ length: 100, width: 150, depth: 100 });
        expect(result.sizes?.knife).toEqual({ length: 100.6, width: 150.6, depth: 101.1 });
        expect(result.sizes?.outer).toEqual({ length: 101, width: 151, depth: 101.5 });
    });

    it('cuts and creases along its lines', () => {
        const cut = lines(result.cutPath);
        for (const [x, y] of CUT) for (const at of [x, 527 - x]) expect(reach({ x: at, y }, cut), `${at}, ${y}`).toBeLessThan(0.06);
        const creases = result.creasePaths.flatMap(lines);
        for (const [x1, y1, x2, y2] of CREASES)
            for (const u of [0, 0.5, 1]) for (const mirror of [false, true]) {
                const x = x1 + (x2 - x1) * u;
                expect(reach({ x: mirror ? 527 - x : x, y: y1 + (y2 - y1) * u }, creases), `${x1}, ${y1} → ${x2}, ${y2}`).toBeLessThan(0.01);
            }
        expect(creases.reduce((sum, l) => sum + l.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - l[i].x, b.y - l[i].y), 0), 0)).toBeCloseTo(2002.04, 0);
    });

    it.each(['outside', 'inside'] as const)('marks the size asked for on its %s', (side) => {
        expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([100.6, 150.6, 101.1]);
    });

    it('folds each side with its half of the top on the table, then swings both up, as on Pacdora', () => {
        const { end, side, flap, hookBack, hookFront, top, inner } = FLIP_TOP_STAGES;
        [end, flap, hookBack, hookFront, top, inner, side].reduce((before, stage) => {
            expect(stage[0]).toBeGreaterThanOrEqual(before[1]);
            return stage;
        });
        // Shut, the halves meet in the middle over the hooks, and the strips hang beside the side walls.
        const shape = foldShape(result.panels, 1);
        const span = (id: string) => {
            const points = result.panels.find((p) => p.id === id)!.polygon.map((q) => shape.place(id, q).point);
            return { x: [Math.min(...points.map((p) => Math.abs(p.x - points[0].x))), Math.max(...points.map((p) => Math.abs(p.x - points[0].x)))], y: [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))] };
        };
        for (const name of ['left', 'right']) {
            expect(span(`top-${name}`).y.map(Math.round)).toEqual([101, 101]);
            expect(span(`top-${name}`).x[1]).toBeCloseTo(50.3, 2);
            expect(span(`hook-${name}-back`).y[1]).toBeCloseTo(100.6, 2);
            expect(span(`strip-${name}`).y[0]).toBeCloseTo(101.1 - 12, 1);
            expect(span(`strip-${name}`).x[1]).toBeLessThan(0.01);
        }
    });

    it.each(SIZES)('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        const params = box({ length, width, depth, thickness });
        const { panels } = generateDieline(params);
        expect(validateParams(params)).toEqual([]);
        const options = rubbing(params);
        expect(summariseClashes(foldClashes(panels, 0.01, options))).toEqual([]);
        expect(summariseClashes(clashesAt(panels, 1, { planeTol: options.planeTol }))).toEqual([]);
    });

    it.each([...SIZES, [200, 200, 60, 0.5], [300, 150, 40, 0.5], [150, 200, 80, 1]] as [number, number, number, number][])('keeps its top panels above the floor: %s × %s × %s mm, %s board', (length, width, depth, thickness) => {
        const { panels } = generateDieline(box({ length, width, depth, thickness }));
        for (let p = 0; p <= 1.0001; p += 0.01) expect(foldedBounds(panels, p).min.y, p.toFixed(2)).toBeGreaterThan(-0.01);
    });
});

/**
 * Pacdora 152210 at other boards (Manufacture dimensions, 100.6 × 150.6 × 101.1 mm), read from its sheet on
 * 2026-12-20: sheet size, the upright creases that cross the middle of the sheet's left half, a side flap's hook
 * crease [x, y1, y2], and the levels of the side wall's crease and the base's end crease.
 */
const BOARDS: { t: number; size: [number, number]; mids: number[]; hook: [number, number, number]; levels: [number, number] }[] = [
    { t: 0.5, size: [527, 349.8], mids: [12, 61.8, 112.1, 213.2], hook: [112.6, 251.27, 300.5], levels: [99.6, 100.1] },
    { t: 0.8, size: [526.4, 348], mids: [12, 61.5, 111.8, 212.9], hook: [112.6, 250.76, 299.6], levels: [98.7, 99.5] },
    { t: 1, size: [526, 346.8], mids: [12, 61.3, 111.6, 212.7], hook: [112.6, 250.56, 299], levels: [98.1, 99.1] },
    { t: 1.1, size: [530.2, 341.8], mids: [12, 61.2, 63.4, 113.7, 214.8], hook: [114.8, 248.19, 296.5], levels: [95.6, 96.7] },
    { t: 1.2, size: [530.4, 340.8], mids: [12, 61.1, 63.5, 113.8, 214.9], hook: [115, 247.96, 296], levels: [95.1, 96.3] },
    { t: 1.5, size: [531, 337.8], mids: [12, 60.8, 63.8, 114.1, 215.2], hook: [115.6, 246.99, 294.5], levels: [93.6, 95.1] },
    { t: 1.6, size: [531.2, 338], mids: [12, 60.7, 63.9, 114.2, 215.3], hook: [115.2, 247.82, 294.6], levels: [93.7, 94.7] },
    { t: 1.8, size: [531.6, 336.4], mids: [12, 60.5, 64.1, 114.4, 215.5], hook: [115.4, 247.55, 293.8], levels: [92.9, 93.9] },
    { t: 2, size: [532, 334.8], mids: [12, 60.3, 64.3, 114.6, 215.7], hook: [115.6, 247.28, 293], levels: [92.1, 93.1] },
    { t: 2.5, size: [533, 329.8], mids: [12, 59.8, 64.8, 115.1, 216.2], hook: [116.6, 245.25, 290.5], levels: [89.6, 91.1] },
    { t: 3, size: [534, 324.8], mids: [12, 59.3, 65.3, 115.6, 216.7], hook: [117.6, 242.94, 288], levels: [87.1, 89.1] },
];
/** Points of Pacdora's cut line on the left half of the sheet, at three of those boards. */
const BOARD_CUTS: Record<string, [number, number][]> = {
    '1.5': [
        [115.6, 90.81], [111.1, 89.1], [24.7, 89.1], [21.5, 85.9], [21.5, 56.05], [24.7, 52.85], [37.1, 52.85], [40.3, 56.05], [40.3, 64.45], [42.3, 64.45], [42.3, 48], [45.5, 44.8], [113.35, 44.8], [115.6, 43.3],
        [187, 43.3], [212.2, 68.5], [212.2, 89.1], [213.5, 93.6], [213.76, 94.51], [216.7, 94.1], [216.7, 11.9], [228.6, 0], [58.55, 95.1], [13.5, 95.1], [12, 92.8], [2, 92.8], [0, 94.8],
    ],
    '2': [
        [115.6, 87.52], [110.6, 87.1], [24.7, 87.1], [21.5, 83.9], [21.5, 53.55], [24.7, 50.35], [37.1, 50.35], [40.3, 53.55], [40.3, 61.75], [42.7, 61.75], [42.7, 46], [45.9, 42.8], [112.6, 42.8], [115.6, 41.8],
        [186.5, 41.8], [211.7, 67], [211.7, 87.1], [214.4, 92.1], [214.82, 92.88], [216.7, 92.4], [216.7, 11.6], [228.3, 0], [57.3, 93.1], [13, 93.1], [12, 91.1], [2, 91.1], [0, 93.1],
    ],
    '3': [
        [117.6, 81.86], [111.6, 81.1], [26.7, 81.1], [23.5, 77.9], [23.5, 48.55], [26.7, 45.35], [39.1, 45.35], [42.3, 48.55], [42.3, 56.15], [45.9, 56.15], [45.9, 42], [49.1, 38.8], [113.1, 38.8], [117.6, 36.8],
        [187.5, 36.8], [212.7, 62], [212.7, 81.1], [214.42, 87.1], [214.78, 88.35], [218.7, 87.8], [218.7, 11.1], [229.8, 0], [54.8, 89.1], [14, 89.1], [12, 85.6], [2, 85.6], [0, 87.6],
    ],
};

describe('easy flip top box follows the board thickness as Pacdora 152210 does', () => {
    it.each(BOARDS)('has Pacdora’s sheet and creases in $t mm board', ({ t, size, mids, hook, levels }) => {
        const made = generateDieline(box({ thickness: t }));
        expect(made.overallSize.width).toBeCloseTo(size[0], 1);
        expect(made.overallSize.height).toBeCloseTo(size[1], 1);
        const creases = made.creasePaths.flatMap(lines);
        for (const x of mids) for (const at of [x, size[0] - x]) expect(reach({ x: at, y: size[1] / 2 }, creases), `crease at x ${at}`).toBeLessThan(0.02);
        // No other upright crease crosses the middle of the sheet: the double crease is there only over 1 mm.
        const across = creases.filter((l) => l.length === 2 && Math.abs(l[0].x - l[1].x) < 1e-6 && Math.min(l[0].y, l[1].y) < size[1] / 2 && Math.max(l[0].y, l[1].y) > size[1] / 2);
        expect(across).toHaveLength(2 * mids.length);
        const [x, y1, y2] = hook;
        for (const y of [y1, (y1 + y2) / 2, y2]) expect(reach({ x, y }, creases), `hook crease ${x}, ${y}`).toBeLessThan(0.03);
        const wall = mids[mids.length - 2];
        expect(reach({ x: (wall + mids[mids.length - 1]) / 2, y: levels[0] }, creases), 'side wall crease').toBeLessThan(0.02);
        expect(reach({ x: size[0] / 2, y: levels[1] }, creases), 'base end crease').toBeLessThan(0.02);
    });

    it.each(Object.entries(BOARD_CUTS))('cuts along Pacdora’s line in %s mm board', (t, points) => {
        const made = generateDieline(box({ thickness: Number(t) }));
        const cut = lines(made.cutPath);
        for (const [x, y] of points) for (const at of [x, made.overallSize.width - x]) expect(reach({ x: at, y }, cut), `${at}, ${y}`).toBeLessThan(0.08);
    });

    it('redraws the cut for each board', () => {
        const cuts = BOARDS.map(({ t }) => generateDieline(box({ thickness: t })).cutPath);
        expect(new Set(cuts).size).toBe(BOARDS.length);
    });
});

describe('152210 named Manufacture stock', () => {
    // Caliper, sheet W/H, hook x, side and base fold y, side foot x/y, tuck strip y.
    it.each([
        [.27,527.46,351.72,112.33,100.56,100.56,210.68,97.31,100.26],
        [.35,527.3,350.7,112.6,100.05,100.4,210.5,96.7,99.65],
        [.42,527.16,350.28,112.6,99.84,100.26,210.38,96.44,99.44],
        [.5,527,349.8,112.6,99.6,100.1,210.2,96.1,99.1],
        [.55,526.9,349.5,112.6,99.45,100,210.15,95.9,98.85],
        [.26,527.48,351.76,112.34,100.58,100.58,210.69,97.33,100.28],
        [.33,527.34,351.48,112.27,100.44,100.44,210.52,97.09,100.14],
        [.46,527.08,350.04,112.6,99.72,100.18,210.29,96.27,99.22],
        [.2,527.6,352,112.4,100.7,100.7,210.8,97.5,100.5],
        [.32,527.36,351.52,112.28,100.46,100.46,210.58,97.16,100.16],
        [1,526,346.8,112.6,98.1,99.1,209.7,94.1,97.1],
        [1.2,530.4,340.8,115,95.1,96.3,211.9,90.9,94.5],
        [1.5,531,337.8,115.6,93.6,95.1,212.2,89.1,92.8],
        [3,534,324.8,117.6,87.1,89.1,212.7,81.1,85.6],
    ])('places hook and end flap for %s mm', (thickness,w,h,x,y,base,footX,footY,strip) => {
        const d = generateDieline(box({thickness, flapSizes:{standard:true}}));
        const score = (id:string) => d.panels.find(p=>p.id===id)!.hinge!.a;
        expect(d.overallSize.width).toBeCloseTo(w);
        expect(d.overallSize.height).toBeCloseTo(h);
        expect(score('hook-left-back').x).toBeCloseTo(x);
        expect(score('top-left').y).toBeCloseTo(y);
        expect(score('end-back').y).toBeCloseTo(base);
        expect(score('strip-left').y).toBeCloseTo(strip);
        expect(reach({x:footX,y:footY},lines(d.cutPath))).toBeLessThan(.01);
        expect(d.bleed).toBe(thickness>=1?5:3);
        expect(d.bleedPath+d.cutPath).not.toMatch(/NaN|Infinity/);
        expect(foldedBounds(d.panels,1).max.y).toBeCloseTo(101.1,1);
    });
});
