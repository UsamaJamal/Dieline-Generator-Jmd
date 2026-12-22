import { Quaternion } from 'three';
import { describe, expect, it } from 'vitest';
import demo from '@/fixtures/dielines/hex-lid-base-161080-demo.json';
import type { BoxParams, Pt } from '../../types/design';
import { buildAssembly, HEX_LID_STEPS } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldedBounds } from '../three/foldShape';
import { extractPart, generateDieline, sizeText } from './index';
import { HEX_TRAY_STAGES } from './styles/hex-lid-base';

/** Hexagon box with lid against Pacdora's dieline 161080 (2.4252 × 1.7953 in, 0.5 mm white paperboard), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'hex-lid-base', length: 61.6, width: 61.6, depth: 45.6, thickness: 0.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

/** The file starts a quarter mm left of 0. */
const X0 = 0.25;

type Line = [number, number, number, number];
/** Its creases (mm), the lid's then the base's; those of its left half mirror them. */
const CREASES: Line[] = [
    ...([[114.583, 92.7, 179.07, 92.7], [179.07, 92.7, 211.313, 148.547], [211.313, 148.547, 179.07, 204.394], [114.583, 204.394, 179.07, 204.394]] as Line[]),
    ...([[114.583, 12, 179.07, 12], [114.583, 52.1, 179.07, 52.1], [179.07, 52.6, 179.07, 92.7], [214.231, 72.4, 246.474, 128.247], [249.208, 52.783, 280.952, 107.764]] as Line[]),
    ...([[211.313, 148.547, 246.041, 168.597], [214.231, 224.694, 246.474, 168.847], [179.07, 204.394, 213.798, 224.444], [248.958, 244.744, 281.202, 188.897]] as Line[]),
    ...([[114.583, 244.994, 179.07, 244.994], [115.083, 285.094, 178.57, 285.094]] as Line[]),
    ...([[116.027, 419.794, 177.627, 419.794], [177.627, 419.794, 208.427, 473.141], [208.427, 473.141, 177.627, 526.489], [116.027, 526.489, 177.627, 526.489]] as Line[]),
    ...([[116.027, 329.094, 177.627, 329.094], [116.027, 374.194, 177.627, 374.194], [177.627, 374.694, 177.627, 419.794], [217.117, 396.994, 247.917, 450.341], [256.425, 374.877, 286.725, 427.358]] as Line[]),
    ...([[208.427, 473.141, 247.484, 495.691], [217.117, 549.289, 247.917, 495.941], [177.627, 526.489, 216.684, 549.039], [256.175, 571.839, 286.975, 518.491]] as Line[]),
    ...([[116.027, 572.089, 177.627, 572.089], [116.527, 617.189, 177.127, 617.189]] as Line[]),
];
const MIDDLE = 146.8267;

/** Corners of the right half of its cut outline and the ends of its slits, the lid's then the base's. */
const CUT: [number, number][] = [
    ...([[172.142, 0], [179.07, 12], [206.07, 52.6], [206.07, 77.112], [216.213, 71.833], [249.208, 52.783], [263.065, 52.783], [287.88, 95.764], [280.952, 107.764], [247.956, 126.814], [238.313, 132.959]] as [number, number][]),
    ...([[259.541, 145.214], [281.202, 188.897], [288.13, 200.897], [262.815, 244.744], [248.958, 244.744], [200.298, 247.827], [179.07, 235.571], [178.57, 246.994], [178.57, 285.094], [171.642, 297.094]] as [number, number][]),
    ...([[170.699, 317.094], [177.627, 329.094], [203.627, 374.694], [203.627, 404.783], [219.1, 396.427], [256.425, 374.877], [270.282, 374.877], [293.653, 415.358], [286.725, 427.358], [249.4, 448.908], [234.427, 458.13]] as [number, number][]),
    ...([[260.484, 473.175], [286.975, 518.491], [293.903, 530.491], [270.032, 571.839], [256.175, 571.839], [203.684, 571.555], [177.627, 556.511], [177.127, 574.089], [177.127, 617.189], [170.199, 629.189]] as [number, number][]),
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
const mirrored = (x: number) => 2 * MIDDLE - x;

describe('hexagon box with lid vs Pacdora 161080', () => {
    it('matches the unfolded edges of all 50 demo faces at 0.5 mm', () => {
        const panels = new Map(result.panels.map((p) => [p.id, p]));
        expect(panels.size).toBe(50);
        const checkEdges = (id: string, points: Pt[], target: Pt[]) => {
            const outline = [[...target, target[0]]];
            points.forEach((a, i) => {
                const b = points[(i + 1) % points.length];
                expect(off(a, outline), id).toBeLessThan(0.001);
                expect(off({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, outline), id).toBeLessThan(0.001);
            });
        };
        for (const [id, corners] of Object.entries(demo)) {
            const panel = panels.get(id)!;
            const reference = corners.map(([x, y]) => ({ x, y }));
            expect(panel.holes ?? [], id).toHaveLength(0);
            // Some walls split straight edges at slits. Check both ways with 0.001 mm sheet rounding.
            checkEdges(id, reference, panel.polygon);
            checkEdges(id, panel.polygon, reference);
        }
    });

    it('has its sheet size, inside and outside size', () => {
        // 11.5612 × 24.7712 in (its width counts half a millimetre less, from the narrower walls).
        expect(result.overallSize.width).toBeCloseTo(294.153, 2);
        expect(result.overallSize.height).toBeCloseTo(629.189, 2);
        // Inside 2.3622 × 1.7717 in, outside 2.4409 × 1.811 in.
        expect(result.sizes?.inner).toMatchObject({ length: 60, depth: 45 });
        expect(result.sizes?.outer).toMatchObject({ length: 62, depth: 46 });
        expect(sizeText(box())).toBe('61.6 × 45.6 mm');
    });

    it('cuts along its outline, every line once', () => {
        const ours = lines(result.cutPath);
        for (const [x, y] of CUT) for (const q of [x, mirrored(x)]) expect(off({ x: q + X0, y }, ours), `${q}, ${y}`).toBeLessThan(0.02);
        // Its file: 3108.74 mm.
        expect(length(ours)).toBeCloseTo(3108.74, 0);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = CREASES.flatMap(([x1, y1, x2, y2]) => [
            [{ x: x1 + X0, y: y1 }, { x: x2 + X0, y: y2 }],
            [{ x: mirrored(x1) + X0, y: y1 }, { x: mirrored(x2) + X0, y: y2 }],
        ]);
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.02);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.02);
        // Its file: 2836.36 mm, the base's back crease drawn twice.
        expect(length(ours)).toBeCloseTo(2836.36 - 61.6, 0);
    });

    it.each([
        [61.6, 45.6, 0.5],
        [61.6, 45.6, 0.2],
        [61.6, 45.6, 0.9],
        [120, 40, 0.5],
        [60, 100, 0.5],
        [30, 25, 0.3],
    ])('folds without its panels going through each other: %s × %s mm, %s board', { timeout: 60_000 }, (side, height, thickness) => {
        const sheet = generateDieline(box({ length: side, width: side, depth: height, thickness }));
        // The six inner walls go down together, as in Pacdora's 3D, and cross over the middle on the way.
        const crossing = (c: { a: string; b: string; progress: number }) => c.progress > HEX_TRAY_STAGES.inner[0] && c.progress < 1 && [c.a, c.b].every((id) => /inner|tab/.test(id));
        for (const part of ['lid', 'base']) expect(summariseClashes(foldClashes(extractPart(sheet, part).panels, 0.01).filter((c) => !crossing(c))), part).toEqual([]);
    });

    it('folds one step after another: the lid, then the base, then the lid goes on', () => {
        const at = (p: number) => Object.fromEntries(buildAssembly('hex-lid-base', result, p, 0.5).map((piece) => [piece.key, piece]));
        for (let p = 0; p <= 1.0001; p += 0.01) {
            const { lid, base } = at(p);
            if (base.fold > 0) expect(lid.fold, `${p}`).toBe(1);
            if (p > HEX_LID_STEPS.over[0] + 1e-6) expect(base.fold, `${p}`).toBe(1);
            // The base stays where it is.
            expect(base.position).toEqual(at(0).base.position);
        }
        const { flapped, corner, plain, tab, inner } = HEX_TRAY_STAGES;
        const order = [flapped, corner, plain, tab, inner];
        order.slice(1).forEach((stage, i) => expect(stage[0]).toBeGreaterThanOrEqual(order[i][1]));
    });

    it('takes the lid over the base, not through it', () => {
        const tall = generateDieline(box({ depth: 110 }));
        const flat = generateDieline(box({ length: 120, width: 120, depth: 30 }));
        for (const sheet of [result, tall, flat]) {
            for (let p: number = HEX_LID_STEPS.stand[0]; p <= HEX_LID_STEPS.over[1]; p += 0.004) {
                const pieces = buildAssembly('hex-lid-base', sheet, p, 0.5);
                const [b, l] = ['base', 'lid'].map((key) => pieceWorldBounds(pieces.find((q) => q.key === key)!));
                expect(l.clone().expandByScalar(-0.5).intersectsBox(b), `${p.toFixed(3)}`).toBe(false);
                expect(l.min.y, `${p.toFixed(3)} ${sheet.overallSize.width}`).toBeGreaterThan(-0.6);
            }
        }
    });

    it('folds each half into a tray with its flaps on the floor, and the lid goes over the base', () => {
        const none = new Quaternion();
        const [lid, base] = ['lid', 'base'].map((part) => foldedBounds(extractPart(result, part).panels, 1, none));
        expect(base.max.y - base.min.y).toBeCloseTo(45.6, 1);
        expect(lid.max.y - lid.min.y).toBeCloseTo(40.6, 1);
        // 2.5 mm more on each side, across the flats.
        expect((lid.max.z - lid.min.z - (base.max.z - base.min.z)) / 2).toBeCloseTo(2.5, 1);

        const [shutBase, shutLid] = ['base', 'lid'].map((key) => buildAssembly('hex-lid-base', result, 1, 0.5).find((p) => p.key === key)!);
        const place = (piece: typeof shutLid) => foldedBounds(piece.result.panels, piece.fold, piece.orientation).translate({ x: piece.position[0], y: piece.position[1], z: piece.position[2] } as never);
        const [b, l] = [place(shutBase), place(shutLid)];
        expect(l.max.y).toBeGreaterThan(b.max.y);
        expect(l.min.y - b.min.y).toBeCloseTo(5, 0);
        expect((l.min.x + l.max.x) / 2).toBeCloseTo((b.min.x + b.max.x) / 2, 2);
    });
});
