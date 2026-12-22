import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { generateDieline, withBoard } from './index';
import { newBoxParams } from './flaps';
import { freshEditorProductSource } from './mailer150010Proof';

/** Flip top gift box against Pacdora's dieline 15001103 (11.9685 × 11.9685 × 3.9764 in, 1.5 mm E-flute), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'flip-top-gift', length: 304, width: 304, depth: 101, thickness: 1.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

/** Its creases, as [x1, y1, x2, y2] on the sheet (mm, from the top left corner). */
const CREASES: [number, number, number, number][] = [
    // Base and side walls, the rims of the double side walls.
    ...([[99.5, 208.5, 162.5, 208.5], [218.5, 208.5, 284.5, 208.5], [340.5, 208.5, 403.5, 208.5], [99.5, 512.5, 162.5, 512.5], [218.5, 512.5, 284.5, 512.5], [340.5, 512.5, 403.5, 512.5]] as [number, number, number, number][]),
    ...([[99.5, 107.5, 403.5, 107.5], [101, 102.5, 402, 102.5], [99.5, 613.5, 403.5, 613.5], [101, 618.5, 402, 618.5]] as [number, number, number, number][]),
    // Front wall, back wall, their corner flaps.
    ...([[99.5, 209.5, 99.5, 511.5], [0, 211, 98, 211], [0, 510, 98, 510], [403.5, 208.5, 403.5, 512.5], [405, 210, 503.5, 210], [405, 511, 503.5, 511]] as [number, number, number, number][]),
    // The lid, its side flaps and its front flap with two more.
    ...([[504.5, 213.5, 504.5, 507.5], [504.5, 213.5, 810, 213.5], [504.5, 507.5, 810, 507.5], [810, 213.5, 810, 507.5], [811, 210, 908.5, 210], [811, 511, 908.5, 511]] as [number, number, number, number][]),
];

/** Points of the upper half of its cut outline, from the front wall round to the lid's front flap; the lower half mirrors it. */
const CUT: [number, number][] = [
    // Corner flaps, the gap beside them, the double side wall with its two lock tabs.
    ...([[0, 360], [0, 89], [96.5, 89], [96.5, 209.5], [98, 211], [99.5, 209.5], [99.5, 107.5], [101, 102.5], [101, 3.75], [162, 0], [219, 0], [250, 3.75], [284, 0], [341, 0], [402, 3.75], [402, 102.5], [403.5, 107.5], [403.5, 208.5], [405, 210], [406.5, 208.5], [406.5, 88], [503.5, 88], [503.5, 212.5], [504.5, 213.5]] as [number, number][]),
    // The lid's side flap.
    ...([[505.92, 212.49], [536.35, 124.12], [541.82, 116.79], [550.53, 114], [762.23, 114], [770.84, 116.71], [776.33, 123.87], [808.59, 212.51]] as [number, number][]),
    // The front flap and its side flap.
    ...([[811, 212.5], [811, 145], [817.44, 129.44], [833, 123], [886.39, 148.48], [908.5, 210], [911, 212.5], [911, 360]] as [number, number][]),
];

const toLine = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
const toEdge = (p: Pt, polygon: Pt[]) => Math.min(...polygon.map((a, i) => toLine(p, a, polygon[(i + 1) % polygon.length])));

describe('flip top gift box vs Pacdora 15001103', () => {
    it('calibrates only the measured White Paperboard 300g single-rim setup', () => {
        const params = box({ thickness: 0.42, flipTopGiftWhite300Profile: true });
        const white = generateDieline(params);
        expect(white.overallSize).toEqual({ width: 910.92, height: 710.5 });
        expect(white.panels.find(p => p.id === 'side-left-inner')).toMatchObject({ parentId: 'side-left', foldAngle: 180 });
        expect(white.panels.some(p => p.id === 'side-left-roll')).toBe(false);
        expect(generateDieline({ ...params, flipTopGiftWhite300Profile: undefined }).overallSize).toEqual({ width: 911, height: 715.74 });
        expect(generateDieline({ ...params, depth: 102 }).panels.some(p => p.id === 'side-left-roll')).toBe(true);
    });

    it('draws the measured 0.8 mm single-rim sheet without degenerate rim panels', () => {
        // Matches the ProductSeeder row, fresh route and ThicknessStepper's update path.
        const slug = 'flip-top-gift-box';
        const source = freshEditorProductSource(newBoxParams(box()), slug, slug);
        if (source.kind !== 'parametric') throw new Error('Expected seeded parametric product');
        const thin = generateDieline({ ...source.params, ...withBoard(source.params, 0.8) });
        expect(thin.overallSize).toEqual({ width: 910.8, height: 710 });
        for (const side of ['left', 'right']) {
            expect(thin.panels.some(p => p.id === `side-${side}-roll`)).toBe(false);
            expect(thin.panels.find(p => p.id === `side-${side}-inner`)).toMatchObject({ parentId: `side-${side}`, foldAngle: 180 });
        }
        expect(generateDieline(box({ thickness: 0.8, length: 305 })).panels.some(p => p.id === 'side-left-roll')).toBe(true);
    });

    it('has its sheet size, inside and outside size', () => {
        // 28.3858 × 35.8661 in; inside 11.378 × 11.8898 × 3.8976, outside 12.0079 × 12.0669 × 4.0157 in.
        expect(result.overallSize.width).toBeCloseTo(911, 2);
        expect(result.overallSize.height).toBeCloseTo(721, 2);
        expect(result.sizes?.inner).toEqual({ length: 289, width: 302, depth: 99 });
        expect(result.sizes?.outer).toEqual({ length: 305, width: 306.5, depth: 102 });
    });

    it('cuts along its outline, the lid to the right', () => {
        for (const [x, y] of CUT)
            for (const q of [{ x, y }, { x, y: 721 - y }]) expect(Math.min(...result.panels.map((p) => toEdge(q, p.polygon))), `${q.x}, ${q.y}`).toBeLessThan(0.05);
    });

    it('cuts its four slots', () => {
        const slots = result.panels.find((p) => p.id === 'base')!.holes!.map((h) => [Math.min(...h.map((q) => q.x)), Math.min(...h.map((q) => q.y)), Math.max(...h.map((q) => q.x)), Math.max(...h.map((q) => q.y))]);
        expect(slots.map((s) => s.map((v) => Math.round(v * 100) / 100)).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual([[160, 208.5, 221, 213.5], [282, 208.5, 343, 213.5], [160, 507.5, 221, 512.5], [282, 507.5, 343, 512.5]]);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.map((d) => d.match(/-?[\d.]+/g)!.map(Number)).map(([x1, y1, x2, y2]) => (x1 + y1 <= x2 + y2 ? [x1, y1, x2, y2] : [x2, y2, x1, y1]));
        const sorted = (lines: number[][]) => lines.map((l) => l.map((v) => v.toFixed(1)).join(' ')).sort();
        expect(sorted(ours)).toEqual(sorted(CREASES));
    });

    it('keeps its size in every board; only the allowances follow the thickness', { timeout: 30_000 }, () => {
        for (const thickness of [0.35, 0.5, 0.9, 1.5, 3]) {
            const { sizes, panels } = generateDieline(box({ thickness }));
            expect(sizes?.knife).toEqual({ length: 304, width: 304, depth: 101 });
            const front = panels.find((p) => p.id === 'front')!.polygon;
            expect(Math.max(...front.map((q) => q.x)) - Math.min(...front.map((q) => q.x))).toBeCloseTo(101 - thickness, 2);
        }
    });

    it('stands with its front to the viewer and the lid opening at the back', () => {
        const at = (id: string, fold: number) => {
            const { polygon } = result.panels.find((p) => p.id === id)!;
            const m = panelMatrices(buildFoldTree(result.panels), fold).get(id)!;
            const mean = (a: 'x' | 'y') => polygon.reduce((s, q) => s + q[a], 0) / polygon.length;
            return toWorld({ x: mean('x'), y: mean('y') }).applyMatrix4(m).applyQuaternion(styleOrientation('flip-top-gift'));
        };
        expect(at('front', 1).z).toBeGreaterThan(at('base', 1).z + 100);
        expect(at('lid', 0).z).toBeLessThan(at('base', 0).z - 100);
        expect(at('lid', 1).y).toBeGreaterThan(at('base', 1).y + 90);
    });

    it.each([0.35, 0.9, 1.5, 3])('shuts without its panels going through each other in %s mm board', { timeout: 30_000 }, (thickness) => {
        expect(summariseClashes(foldClashes(generateDieline(box({ thickness })).panels, 0.01))).toEqual([]);
    });
});

/**
 * Pacdora 15001103 at each board thickness (304 × 304 × 101 mm, Manufacture dimensions, "Custom corrugated board"
 * 0.8–7 mm; E-flute is the 1.5 mm row), read from its sheet on 2026-12-20: sheet size, then the x of its upright
 * creases and the y of its level ones, from the sheet's top left corner.
 */
const PACDORA_BOARDS: { t: number; size: [number, number]; V: number[]; H: number[] }[] = [
    { t: 1, size: [911, 717], V: [100, 404, 505, 810], H: [102.5, 105.5, 206.5, 207.5, 208, 209.5, 507.5, 509, 509.5, 510.5, 611.5, 614.5] },
    { t: 1.2, size: [911.2, 718], V: [100, 404, 505, 810.2], H: [102.5, 106, 207, 208.2, 209, 210.5, 507.5, 509, 509.8, 511, 612, 615.5] },
    { t: 1.4, size: [910.9, 719], V: [99.5, 403.5, 504.5, 809.9], H: [102.5, 106.5, 207.5, 208.9, 209.5, 211.5, 507.5, 509.5, 510.1, 511.5, 612.5, 616.5] },
    { t: 1.5, size: [911, 721], V: [99.5, 403.5, 504.5, 810], H: [102.5, 107.5, 208.5, 210, 211, 213.5, 507.5, 510, 511, 512.5, 613.5, 618.5] },
    { t: 1.8, size: [910.8, 722], V: [99, 403, 504, 809.8], H: [103, 108, 209, 210.8, 211.5, 214, 508, 510.5, 511.2, 513, 614, 619] },
    { t: 2, size: [911, 722], V: [99, 403, 504, 810], H: [103, 108, 209, 211, 212, 214, 508, 510, 511, 513, 614, 619] },
    { t: 2.2, size: [911.2, 725], V: [99, 403, 504, 810.2], H: [103, 109.5, 210.5, 212.7, 214, 217, 508, 511, 512.3, 514.5, 615.5, 622] },
    { t: 2.5, size: [911, 730], V: [98.5, 402.5, 503.5, 810], H: [103, 112, 213, 215.5, 217, 222, 508, 513, 514.5, 517, 618, 627] },
    { t: 3, size: [911, 730], V: [98, 402, 503, 810], H: [103, 112, 213, 216, 217.5, 222, 508, 512.5, 514, 517, 618, 627] },
    { t: 4, size: [911, 736], V: [97, 401, 502, 810], H: [103, 115, 216, 220, 222, 228, 508, 514, 516, 520, 621, 633] },
    { t: 5, size: [911, 742], V: [96, 400, 501, 810], H: [103, 118, 219, 224, 226.5, 234, 508, 515.5, 518, 523, 624, 639] },
];
/** Points of Pacdora's cut outline in 3 mm board (upper half; the lower mirrors it). */
const CUT_3MM: [number, number][] = [
    ...([[0, 95.5], [94, 95.5], [94, 213.5], [96, 217.5], [98, 112], [100, 103], [100, 6.5], [162, 0], [216, 0], [284, 0], [338, 0], [400, 6.5], [400, 103], [402, 112], [406, 94], [501, 94], [501, 220], [503, 222]] as [number, number][]),
    ...([[505.84, 219.98], [535.4, 134.12], [549.58, 124], [761.73, 124], [775.82, 133.87], [807.18, 220.03], [810, 222], [812, 220], [812, 152]] as [number, number][]),
];

describe('flip top gift box follows the board thickness as Pacdora 15001103 does', () => {
    const levels = (paths: string[]) => {
        const hundredth = (v: number) => Math.round(v * 100) / 100;
        const [V, H] = [new Set<number>(), new Set<number>()];
        for (const d of paths) {
            const [x1, y1, x2, y2] = d.match(/-?[\d.]+/g)!.map(Number);
            if (Math.abs(x1 - x2) < 1e-6) V.add(hundredth(x1));
            if (Math.abs(y1 - y2) < 1e-6) H.add(hundredth(y1));
        }
        return { V: [...V].sort((a, b) => a - b), H: [...H].sort((a, b) => a - b) };
    };

    it.each(PACDORA_BOARDS)('has Pacdora’s sheet size and crease positions in $t mm board', ({ t, size, V, H }) => {
        const made = generateDieline(box({ thickness: t }));
        expect(made.overallSize.width).toBeCloseTo(size[0], 1);
        expect(made.overallSize.height).toBeCloseTo(size[1], 1);
        const ours = levels(made.creasePaths);
        expect(ours.V).toHaveLength(V.length);
        expect(ours.H).toHaveLength(H.length);
        ours.V.forEach((x, i) => expect(x, `upright crease ${i}`).toBeCloseTo(V[i], 1));
        ours.H.forEach((y, i) => expect(y, `level crease ${i}`).toBeCloseTo(H[i], 1));
    });

    it('cuts along Pacdora’s outline and slots in 3 mm board', () => {
        const made = generateDieline(box({ thickness: 3 }));
        for (const [x, y] of CUT_3MM)
            for (const q of [{ x, y }, { x, y: 730 - y }]) expect(Math.min(...made.panels.map((p) => toEdge(q, p.polygon))), `${q.x}, ${q.y}`).toBeLessThan(0.06);
        // Slots as deep as the rim, with half-round ends: 158.5,213 → 219.5,222.
        const slots = made.panels.find((p) => p.id === 'base')!.holes!.map((h) => [Math.min(...h.map((q) => q.x)), Math.min(...h.map((q) => q.y)), Math.max(...h.map((q) => q.x)), Math.max(...h.map((q) => q.y))]);
        expect(slots.map((s) => s.map((v) => Math.round(v * 10) / 10)).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual([[158.5, 213, 219.5, 222], [280.5, 213, 341.5, 222], [158.5, 508, 219.5, 517], [280.5, 508, 341.5, 517]]);
    });

    it('redraws the cut for each board', () => {
        expect(new Set(PACDORA_BOARDS.map(({ t }) => generateDieline(box({ thickness: t })).cutPath)).size).toBe(PACDORA_BOARDS.length);
    });
});
