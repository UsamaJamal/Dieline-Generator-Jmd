import { Quaternion } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildAssembly, ROLL_LID_STEPS } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldedBounds } from '../three/foldShape';
import { extractPart, generateDieline } from './index';
import { ROLL_TRAY_STAGES } from './styles/roll-lid-base';

/** Board game box with lid against Pacdora's dieline 160160 (14.2126 × 10.2756 × 2.0472 in, 1.5 mm E-flute), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'roll-lid-base', length: 361, width: 261, depth: 52, thickness: 1.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

type Line = [number, number, number, number];
type Spot = [number, number];
/** Every crease of its sheet (mm), the base's then the lid's. */
const CREASES: Line[] = [
    ...([[122.5, 135.5, 483.5, 135.5], [483.5, 396.5, 122.5, 396.5], [122.5, 83.5, 483.5, 83.5], [123.5, 77.5, 123.5, 28], [482.5, 28, 482.5, 77.5]] as Line[]),
    ...([[478.5, 28, 127.5, 28], [483.5, 448.5, 122.5, 448.5], [482.5, 454.5, 482.5, 504], [123.5, 504, 123.5, 454.5], [127.5, 504, 478.5, 504]] as Line[]),
    ...([[122.5, 135.5, 122.5, 396.5], [70.5, 396.5, 70.5, 135.5], [535.5, 135.5, 535.5, 396.5], [483.5, 396.5, 483.5, 135.5], [15, 140.5, 15, 391.5]] as Line[]),
    ...([[591, 391.5, 591, 140.5], [121.5, 136.5, 72, 136.5], [534, 136.5, 484.5, 136.5], [72, 395.5, 121.5, 395.5], [484.5, 395.5, 534, 395.5]] as Line[]),
    ...([[127.5, 78.5, 478.5, 78.5], [65.5, 391.5, 65.5, 140.5], [540.5, 140.5, 540.5, 391.5], [478.5, 453.5, 127.5, 453.5], [754.5, 128.5, 1129.5, 128.5]] as Line[]),
    ...([[1129.5, 403.5, 754.5, 403.5], [754.5, 73.5, 1129.5, 73.5], [755.5, 67.5, 755.5, 15], [1128.5, 15, 1128.5, 67.5], [1124.5, 15, 759.5, 15]] as Line[]),
    ...([[1129.5, 458.5, 754.5, 458.5], [1128.5, 464.5, 1128.5, 517], [755.5, 517, 755.5, 464.5], [759.5, 517, 1124.5, 517], [754.5, 128.5, 754.5, 403.5]] as Line[]),
    ...([[699.5, 403.5, 699.5, 128.5], [1184.5, 128.5, 1184.5, 403.5], [1129.5, 403.5, 1129.5, 128.5], [641, 133.5, 641, 398.5], [1243, 398.5, 1243, 133.5]] as Line[]),
    ...([[753.5, 129.5, 701, 129.5], [1183, 129.5, 1130.5, 129.5], [701, 402.5, 753.5, 402.5], [1130.5, 402.5, 1183, 402.5], [759.5, 68.5, 1124.5, 68.5]] as Line[]),
    ...([[694.5, 398.5, 694.5, 133.5], [1189.5, 133.5, 1189.5, 398.5], [1124.5, 463.5, 759.5, 463.5]] as Line[]),
];
/** Corners of the outline's top left quarter, the base's and the lid's: the others mirror them. */
const BASE: Spot[] = [
    ...([[15, 140.5], [65.5, 140.5], [70.5, 135.5], [72, 136.5], [72, 83.5], [119.5, 83.5], [119.5, 132.5], [120.547, 135.802]] as Spot[]),
    ...([[120.909, 136.307], [121.5, 136.5], [122.207, 136.207], [122.5, 135.5], [122.5, 83.5], [127.5, 78.5], [123.5, 77.5], [71.5, 77.5]] as Spot[]),
    ...([[71.5, 28], [127.5, 28], [142.5, 13], [0, 155.5]] as Spot[]),
];
const LID: Spot[] = [
    ...([[641, 133.5], [694.5, 133.5], [699.5, 128.5], [701, 129.5], [701, 73.5], [751.5, 73.5], [751.5, 125.5], [752.547, 128.802]] as Spot[]),
    ...([[752.909, 129.307], [753.5, 129.5], [754.207, 129.207], [754.5, 128.5], [754.5, 73.5], [759.5, 68.5], [755.5, 67.5], [703.5, 67.5]] as Spot[]),
    ...([[703.5, 15], [759.5, 15], [774.5, 0], [626, 148.5]] as Spot[]),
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

describe('board game box with lid vs Pacdora 160160', () => {
    it('has its sheet size, inside and outside size', () => {
        // 49.5276 × 20.9449 in.
        expect(result.overallSize.width).toBeCloseTo(1258, 2);
        expect(result.overallSize.height).toBeCloseTo(532, 2);
        // Inside 13.7795 × 9.8425 × 1.9685 in, outside 14.8031 × 10.8661 × 2.2047 in.
        expect(result.sizes?.inner).toEqual({ length: 350, width: 250, depth: 50 });
        expect(result.sizes?.outer).toEqual({ length: 376, width: 276, depth: 56 });
    });

    it('cuts along its outline, every line once', () => {
        const ours = lines(result.cutPath);
        for (const [spots, middle] of [[BASE, 303], [LID, 942]] as const)
            for (const [x, y] of spots)
                for (const qx of [x, 2 * middle - x]) for (const qy of [y, 532 - y]) expect(off({ x: qx, y: qy }, ours), `${qx}, ${qy}`).toBeLessThan(0.03);
        // Its file: 6122.34 mm.
        expect(length(ours)).toBeCloseTo(6122.34, 0);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = CREASES.map(([x1, y1, x2, y2]) => [{ x: x1, y: y1 }, { x: x2, y: y2 }]);
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.02);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.02);
        // Its file: 10832 mm.
        expect(length(ours)).toBeCloseTo(10832, 0);
    });

    it.each([
        [361, 261, 52, 1.5],
        [361, 261, 52, 0.5],
        [361, 261, 52, 3],
        [200, 200, 100, 1.5],
        [100, 60, 30, 0.35],
        [300, 150, 90, 0.5],
    ])('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (l, w, d, thickness) => {
        const sheet = generateDieline(box({ length: l, width: w, depth: d, thickness }));
        for (const part of ['lid', 'base']) expect(summariseClashes(foldClashes(extractPart(sheet, part).panels, 0.01)), part).toEqual([]);
    });

    it('folds one step of a tray after another, then puts the lid on', () => {
        const { side, corner, end, long, longRoll, sideRoll } = ROLL_TRAY_STAGES;
        const order = [side, corner, end, long, longRoll, sideRoll];
        order.slice(1).forEach((stage, i) => expect(stage[0]).toBeGreaterThanOrEqual(order[i][1]));
        for (let p = 0; p <= 1.0001; p += 0.02) {
            const pieces = buildAssembly('roll-lid-base', result, p, 1.5);
            const [b, l] = ['base', 'lid'].map((key) => pieces.find((q) => q.key === key)!);
            expect(l.fold).toBe(b.fold);
            if (p > ROLL_LID_STEPS.over[0] + 1e-6) expect(b.fold).toBe(1);
        }
    });

    it('takes the lid over the base, not through it', () => {
        for (const sheet of [result, generateDieline(box({ depth: 130 })), generateDieline(box({ length: 150, width: 300 }))]) {
            for (let p: number = ROLL_LID_STEPS.over[0]; p <= ROLL_LID_STEPS.over[1]; p += 0.004) {
                const pieces = buildAssembly('roll-lid-base', sheet, p, 1.5);
                const [b, l] = ['base', 'lid'].map((key) => pieceWorldBounds(pieces.find((q) => q.key === key)!));
                expect(l.clone().expandByScalar(-0.5).intersectsBox(b), p.toFixed(3)).toBe(false);
                expect(l.min.y, p.toFixed(3)).toBeGreaterThan(-0.1);
            }
        }
    });

    it('folds each half into a tray, and the lid covers the whole base', () => {
        const [lid, base] = ['lid', 'base'].map((part) => foldedBounds(extractPart(result, part).panels, 1, new Quaternion()));
        expect(base.max.y - base.min.y).toBeCloseTo(52, 1);
        expect(lid.max.y - lid.min.y).toBeCloseTo(55, 1);
        expect(base.max.x - base.min.x).toBeCloseTo(361, 1);
        expect(base.max.z - base.min.z).toBeCloseTo(261, 1);
        const pieces = buildAssembly('roll-lid-base', result, 1, 1.5);
        const [b, l] = ['base', 'lid'].map((key) => pieceWorldBounds(pieces.find((q) => q.key === key)!));
        // Over the base's rim are its shoulder and the lid's fold-in flap; the lid ends level with the base's underside.
        expect(l.max.y - b.max.y).toBeCloseTo(3, 1);
        expect(l.min.y - b.min.y).toBeCloseTo(0, 1);
        for (const axis of ['x', 'z'] as const) expect((l.min[axis] + l.max[axis]) / 2).toBeCloseTo((b.min[axis] + b.max[axis]) / 2, 2);
    });

    it.each([0.35, 1.5, 3])('leaves no gap between the closed lid and the base, seen from below: %s mm board', (thickness) => {
        for (const patch of [{}, { length: 200, width: 200, depth: 100 }]) {
            const sheet = generateDieline(box({ thickness, ...patch }));
            const at = (p: number) => ['base', 'lid'].map((key) => buildAssembly('roll-lid-base', sheet, p, thickness).find((q) => q.key === key)!);
            const [b, l] = at(1).map(pieceWorldBounds);
            const shoulder = sheet.panels.find((q) => q.id === 'lid-shoulder-left')!.polygon.map((q) => q.x);
            const wide = Math.max(...shoulder) - Math.min(...shoulder);
            for (const axis of ['x', 'z'] as const) {
                expect(b.min[axis] - l.min[axis]).toBeCloseTo(wide, 2);
                expect(l.max[axis] - b.max[axis]).toBeCloseTo(wide, 2);
            }
            expect(l.min.y - b.min.y).toBeCloseTo(0, 2);
            // Until the lid comes down the base has its own size.
            expect(at(ROLL_LID_STEPS.close[0])[0].scale).toEqual([1, 1, 1]);
        }
    });
});
