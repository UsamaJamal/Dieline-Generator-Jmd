import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams, Panel } from '../../types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { extractPart, generateDieline } from './index';

/**
 * Folding drawer box against Pacdora's food drawer box 250 × 179 × 44 mm (0.5 mm board): the
 * drawer is the requested size with double walls, the sleeve 2 mm bigger every way.
 */
const PARAMS: BoxParams = { style: 'drawer', length: 250, width: 179, depth: 44, thickness: 0.5, unit: 'mm', construction: 'folding' };
const result = generateDieline(PARAMS);
const r1 = (v: number) => Math.round(v * 10) / 10;
const panel = (id: string) => result.panels.find((p) => p.id === id)!;
const box = (ps: Panel[]) => {
    const pts = ps.flatMap((p) => p.polygon);
    const xs = pts.map((q) => q.x);
    const ys = pts.map((q) => q.y);
    return { x: r1(Math.min(...xs)), y: r1(Math.min(...ys)), w: r1(Math.max(...xs) - Math.min(...xs)), h: r1(Math.max(...ys) - Math.min(...ys)) };
};
const part = (name: string) => result.panels.filter((p) => p.part === name);

describe('drawer box: dieline like the reference', () => {
    it('lays drawer and sleeve side by side on one sheet', () => {
        expect(result.combinedSheet).toBe(true);
        expect(result.parts).toEqual(['sleeve', 'drawer']);
        expect(box(part('drawer'))).toEqual({ x: 0, y: 0, w: 455, h: 384 });
        expect(box(part('sleeve'))).toEqual({ x: 475, y: 88.5, w: 252, h: 466.5 });
        expect(box([panel('drawer-base')])).toEqual({ x: 102.5, y: 102.5, w: 250, h: 179 });
    });

    it('double walls: wall 44, inner wall 43.5, lock strip 15', () => {
        expect(box([panel('drawer-back')]).h).toBe(44);
        expect(box([panel('drawer-back-inner')])).toEqual({ x: 102.8, y: 15, w: 249.4, h: 43.5 });
        expect(box([panel('drawer-back-lock')])).toEqual({ x: 104.1, y: 0, w: 246.8, h: 15 });
        expect(box([panel('drawer-left-inner')])).toEqual({ x: 15, y: 102.8, w: 43.5, h: 178.4 });
        expect(box([panel('drawer-left-lock')])).toEqual({ x: 0, y: 104.6, w: 15, h: 174.8 });
    });

    it('sleeve: glue 13, top 181, side 46, bottom 181, side 45.5', () => {
        const heights = ['sleeve-glue', 'sleeve-top', 'sleeve-side-right', 'sleeve-bottom', 'sleeve-side-left'].map((id) => box([panel(id)]).h);
        expect(heights).toEqual([13, 181, 46, 181, 45.5]);
        const glue = box([panel('sleeve-glue')]);
        const sleeve = box(part('sleeve'));
        expect(glue.y + glue.h).toBeCloseTo(sleeve.y + sleeve.h);
        expect(panel('sleeve-glue').hinge!.a.y).toBeCloseTo(glue.y);
    });

    it('corner gussets reach 29 mm, their diagonal cut half way and creased beyond', () => {
        expect(box([panel('drawer-corner-back-left')])).toEqual({ x: 73.5, y: 59, w: 29, h: 43.5 });
        const crease = panel('drawer-corner-back-left').creases![0];
        expect([crease.a, crease.b].map((q) => [r1(q.x), r1(q.y)])).toEqual([
            [87.7, 87.7],
            [73.5, 73.5],
        ]);
    });

    it('lock strip folds are creased 25 mm (long) and 17.9 mm (short) at the ends, perforated between', () => {
        const back = panel('drawer-back-lock');
        expect(r1(back.perforations![0].a.x - back.hinge!.a.x)).toBe(25);
        const left = panel('drawer-left-lock');
        expect(r1(Math.abs(left.perforations![0].a.y - left.hinge!.a.y))).toBe(17.9);
        // Dashes of 2.5 mm on the perforated stretch, and no crease drawn there.
        const dashes = [...result.cutPath.matchAll(/M([\d.]+) 15 L([\d.]+) 15/g)].map((m) => Number(m[2]) - Number(m[1]));
        expect(dashes.length).toBeGreaterThan(30);
        for (const d of dashes) expect(r1(Math.abs(d))).toBe(2.5);
        expect(result.creasePaths.filter((c) => /^M[\d.]+ 15 L[\d.]+ 15$/.test(c))).toEqual(['M104.1 15 L129.1 15', 'M325.9 15 L350.9 15']);
    });

    it('the window option cuts the sleeve top', () => {
        const withWindow = generateDieline({ ...PARAMS, options: { window: true } });
        expect(withWindow.panels.find((p) => p.id === 'sleeve-top')?.holes).toHaveLength(1);
    });
});

describe('drawer box: folded', () => {
    const tray = extractPart(result, 'drawer').panels;
    const matrices = panelMatrices(buildFoldTree(tray), 1);
    const world = (p: Panel) => p.polygon.map((q) => toWorld(q).applyMatrix4(matrices.get(p.id)!));
    const bounds = (ps: Panel[]) => new Box3().setFromPoints(ps.flatMap(world));
    const all = bounds(tray);
    const at = (id: string) => tray.find((p) => p.id === id)!;

    it('folds to the floor size, the wall height tall', () => {
        const size = all.getSize(new Vector3());
        expect(size.x).toBeCloseTo(250, 1);
        expect(size.z).toBeCloseTo(179, 1);
        expect(size.y).toBeCloseTo(44, 1);
    });

    it('a corner’s two gussets fold onto the same triangle, inside the long wall', () => {
        const a = bounds([at('drawer-corner-back-left')]);
        const b = bounds([at('drawer-corner-left-back')]);
        for (const k of ['x', 'y', 'z'] as const) {
            expect(a.min[k]).toBeCloseTo(b.min[k], 1);
            expect(a.max[k]).toBeCloseTo(b.max[k], 1);
        }
        const wall = bounds([at('drawer-back')]);
        expect(a.min.z).toBeCloseTo(wall.min.z, 1);
        expect(a.max.z).toBeCloseTo(wall.max.z, 1);
    });

    it('the two halves of a gusset stay joined along their diagonal while the walls come up (no X)', () => {
        const tree = buildFoldTree(tray);
        for (const corner of [
            ['drawer-corner-back-left', 'drawer-corner-left-back'],
            ['drawer-corner-front-right', 'drawer-corner-right-front'],
        ]) {
            const [a, b] = corner.map(at);
            const crease = a.creases![0];
            for (const progress of [0.05, 0.12, 0.2, 0.28, 0.33, 0.38, 0.5]) {
                const m = panelMatrices(tree, progress);
                for (const q of [crease.a, crease.b]) {
                    const viaA = toWorld(q).applyMatrix4(m.get(a.id)!);
                    const viaB = toWorld(q).applyMatrix4(m.get(b.id)!);
                    expect(viaA.distanceTo(viaB), `${a.id} at ${progress}`).toBeLessThan(0.05);
                }
            }
        }
    });

    it('inner walls hang inside their walls and the lock strips lie on the floor', () => {
        for (const side of ['back', 'front', 'left', 'right']) {
            const inner = bounds([at(`drawer-${side}-inner`)]);
            const wall = bounds([at(`drawer-${side}`)]);
            expect(inner.max.y).toBeCloseTo(wall.max.y, 1);
            const lock = bounds([at(`drawer-${side}-lock`)]);
            expect(lock.max.y - lock.min.y, side).toBeLessThan(0.01);
            expect(lock.min.y, side).toBeCloseTo(0.5, 1);
        }
    });
});

describe('drawer box: 3D like the reference video', () => {
    const pieces = (p: number) => buildAssembly('drawer', result, p, 0.5);

    it('folds the drawer first, with the sleeve folding beside it', () => {
        const [tray, sleeve] = pieces(0.3);
        expect(tray.key).toBe('drawer');
        expect(sleeve.key).toBe('sleeve');
        expect(tray.fold).toBeGreaterThan(0);
        expect(pieceWorldBounds(sleeve).min.x).toBeGreaterThan(pieceWorldBounds(tray).max.x);
    });

    it('nothing pokes through the floor while the drawer folds (lock strips slide along it)', () => {
        for (const params of [PARAMS, { ...PARAMS, length: 150, width: 100, depth: 50 }]) {
            const r = generateDieline(params);
            for (let p = 0; p <= 1.0001; p += 0.01) {
                const tray = buildAssembly('drawer', r, p, 0.5)[0];
                const m = panelMatrices(buildFoldTree(tray.result.panels), tray.fold);
                const floor = tray.position[1];
                for (const panel of tray.result.panels) {
                    for (const q of panel.polygon) {
                        const y = toWorld(q).applyMatrix4(m.get(panel.id)!).y + tray.position[1];
                        expect(y, `${panel.id} at ${p.toFixed(2)}`).toBeGreaterThan(floor - 0.01);
                    }
                }
            }
        }
    });

    it('then slides the sleeve on along the length until it covers the drawer', () => {
        const [, half] = pieces(0.84);
        const [tray, sleeve] = pieces(1);
        expect(tray.fold).toBe(1);
        expect(sleeve.fold).toBe(1);
        expect(half.position[2]).toBe(sleeve.position[2]);
        expect(half.position[0]).toBeGreaterThan(sleeve.position[0]);
        const t = pieceWorldBounds(tray);
        const s = pieceWorldBounds(sleeve);
        expect(t.min.x).toBeGreaterThan(s.min.x);
        expect(t.max.x).toBeLessThan(s.max.x);
        expect(t.min.z).toBeGreaterThan(s.min.z);
        expect(t.max.z).toBeLessThan(s.max.z);
        expect(t.max.y).toBeLessThan(s.max.y);
    });
});
