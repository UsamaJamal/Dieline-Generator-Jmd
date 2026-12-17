import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { generateDieline, sizeText, validateParams } from './index';
import { CAKE_BAG_STAGES } from './styles/cake-bag';

/** Pacdora's cake paper bag 18022001 in the size of its file: 6.2992 × 3.9606 × 3.9606 in, 0.5 mm board. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'cake-bag', length: 160, width: 100.6, depth: 100.6, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
const result = generateDieline(box());

/** Creases of its file's top left quarter, and the ends of its cuts there. */
const CREASES = [
    [100.6, 153.474, 260.6, 153.474],
    [100.6, 40, 147.6, 40],
    [100.6, 154.474, 100.6, 253.074],
    [100.6, 154.474, 0, 203.774],
    [100.6, 154.474, 0, 154.474],
    [100.6, 154.474, 0, 105.174],
];
const CUT = [[106.6, 0], [100.6, 6], [140.6, 27], [147.6, 20], [140.6, 33], [100.6, 139.997], [100.6, 154.474], [8.849, 95.033], [0, 105.174], [0, 203.774]];
const { width, height } = result.overallSize;
/** A point of that quarter and its mirror images in the other three. */
const four = (x: number, y: number): Pt[] => [{ x, y }, { x: width - x, y }, { x, y: height - y }, { x: width - x, y: height - y }];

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

describe('cake paper bag vs Pacdora 18022001', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(width).toBeCloseTo(361.2, 2);
        expect(height).toBeCloseTo(407.548, 2);
        expect(result.sizes?.inner).toMatchObject({ length: 159.4, width: 100, depth: 100 });
        expect(result.sizes?.outer).toMatchObject({ length: 160.4, width: 101, depth: 101 });
        expect(sizeText(box())).toBe('160 × 100.6 × 100.6 mm');
    });

    it('cuts along its outline, every line once', () => {
        const ours = lines(result.cutPath);
        for (const [x, y] of CUT) for (const q of four(x, y)) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.05);
        // Its file: 2218.39 mm, the cut between each wall and the glue strip beside it drawn twice.
        expect(length(ours)).toBeCloseTo(2218.39 - 4 * 14.477, 0);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = CREASES.flatMap(([x1, y1, x2, y2]) => four(x1, y1).map((a, i) => [a, four(x2, y2)[i]]));
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        expect(length(ours)).toBeCloseTo(2003.84, 1);
    });

    it.each([
        [160, 100.6, 100.6, 0.5],
        [160, 100.6, 100.6, 0.2],
        [160, 60, 150, 0.5],
        [200, 140, 72, 0.5],
        [300, 200, 60, 0.8],
        [300, 100, 300, 0.5],
        [60, 40, 40, 0.3],
    ])('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(validateParams(box({ length, width, depth, thickness }))).toEqual([]);
        expect(summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01))).toEqual([]);
    });

    it('refuses a bag whose side folds would meet inside', () => {
        expect(validateParams(box({ length: 80, width: 200, depth: 200 }))).toHaveLength(1);
        expect(validateParams(box({ length: 200, width: 200, depth: 200 }))).toEqual([]);
    });

    it('folds in the order of its 3D: sides, gussets, then the back wall ahead of the front one', () => {
        expect(CAKE_BAG_STAGES.gusset[0]).toBeGreaterThanOrEqual(CAKE_BAG_STAGES.side[1]);
        expect(CAKE_BAG_STAGES.back[0]).toBeGreaterThanOrEqual(CAKE_BAG_STAGES.gusset[1]);
        expect(CAKE_BAG_STAGES.front[0]).toBeGreaterThan(CAKE_BAG_STAGES.back[0]);
    });

    it.each([0.2, 0.5, 0.9])('closes into a tent with its handles face to face and its glue strips on the walls, %s board', (t) => {
        const sheet = generateDieline(box({ thickness: t }));
        const shape = foldShape(sheet.panels, 1);
        const at = (id: string) => sheet.panels.find((p) => p.id === id)!.polygon.map((q) => shape.place(id, q).point);
        const floor = at('base');
        const [x0, x1] = [Math.min(...floor.map((q) => q.x)), Math.max(...floor.map((q) => q.x))];
        const middle = (Math.min(...floor.map((q) => q.z)) + Math.max(...floor.map((q) => q.z))) / 2;
        // Two boards between the handles' outsides.
        for (const id of ['back-handle', 'front-handle']) for (const q of at(id)) expect(Math.abs(q.z - middle)).toBeCloseTo(t, 2);
        for (const panel of sheet.panels) {
            for (const q of at(panel.id)) {
                // Nothing sticks out of the floor's outline or under it.
                expect(q.x, panel.id).toBeGreaterThan(x0 - 0.01);
                expect(q.x, panel.id).toBeLessThan(x1 + 0.01);
                expect(q.y, panel.id).toBeGreaterThan(-0.01);
            }
        }
        // Each strip lies along its wall's inside, within two boards and a half of it.
        const wall = shape.place('back', sheet.panels.find((p) => p.id === 'back')!.polygon[0]);
        for (const id of ['glue-left-back', 'glue-right-back']) {
            for (const q of at(id)) {
                const gap = q.clone().sub(wall.point).dot(wall.normal);
                expect(Math.abs(gap), id).toBeLessThan(2.5 * t);
            }
        }
    });
});
