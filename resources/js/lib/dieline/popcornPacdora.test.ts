import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams, Panel, Pt } from '../../types/design';
import { foldedBounds } from '../three/foldShape';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { generateDieline } from './index';

/** Popcorn box against Pacdora's dieline 112910 (2.5197 × 2.5197 × 4.1732 in, 0.5 mm board). */
const PARAMS: BoxParams = { style: 'popcorn', length: 64, width: 64, depth: 106, thickness: 0.5, unit: 'mm', construction: 'folding' };
const result = generateDieline(PARAMS);
const by = (id: string, panels: Panel[] = result.panels) => panels.find((p) => p.id === id)!;

/** Pacdora's corners read from the .ai, in mm from the sheet's top left (y down). */
const PACDORA: Record<string, [number, number][]> = {
    front: [
        [91.37, 0],
        [168.37, 0],
        [161.87, 106],
        [97.87, 106],
    ],
    'side-left': [
        [14.947, 9.408],
        [91.37, 0],
        [97.87, 106],
        [34.35, 113.82],
    ],
    'side-right': [
        [168.37, 0],
        [244.793, 9.408],
        [225.391, 113.82],
        [161.87, 106],
    ],
    back: [
        [244.793, 9.408],
        [319.495, 28.083],
        [287.48, 129.342],
        [225.391, 113.82],
    ],
    glue: [
        [14.947, 9.408],
        [0, 16.546],
        [17.836, 112.528],
        [34.35, 113.82],
    ],
    'bottom-front': [
        [98.37, 106.5],
        [98.37, 154],
        [114.12, 154],
        [114.12, 138],
        [145.62, 138],
        [145.62, 154],
        [161.37, 154],
        [161.37, 106.5],
    ],
};

describe('popcorn box vs Pacdora 112910', () => {
    it('draws every wall, the glue flap and the notched flap on Pacdora’s lines', () => {
        expect(result.overallSize.width).toBeCloseTo(319.495, 1);
        for (const [id, corners] of Object.entries(PACDORA)) {
            const off = corners.map(([x, y]) => Math.min(...by(id).polygon.map((p) => Math.hypot(p.x - x, p.y - y))));
            expect(Math.max(...off), id).toBeLessThan(0.05);
        }
    });

    it('draws the side flaps and the tongue as Pacdora does', () => {
        // Their own frames: along the crease from its first end, and out from it.
        const local = (id: string, a: Pt, b: Pt) => {
            const l = Math.hypot(b.x - a.x, b.y - a.y);
            const [ux, uy] = [(b.x - a.x) / l, (b.y - a.y) / l];
            return by(id).polygon.map((p) => [(p.x - a.x) * ux + (p.y - a.y) * uy, -(p.x - a.x) * uy + (p.y - a.y) * ux]);
        };
        const near = (pts: number[][], want: [number, number][]) =>
            Math.max(...want.map(([x, y]) => Math.min(...pts.map((p) => Math.hypot(p[0] - x, p[1] - y)))));
        const { a, b } = by('bottom-right').hinge!;
        expect(
            near(local('bottom-right', a, b), [
                [0, 0],
                [32, 16.25],
                [32, 32.25],
                [64, 32.25],
                [64, 0],
            ]),
        ).toBeLessThan(0.05);
        expect(
            near(local('bottom-right-tab', a, b), [
                [32, 16.25],
                [26, 22.25],
                [26, 26.25],
                [32, 32.25],
            ]),
        ).toBeLessThan(0.05);
        const l = by('bottom-left').hinge!;
        expect(
            near(local('bottom-left', l.a, l.b), [
                [64, 0],
                [32, 16.25],
                [32, 32.25],
                [0, 32.25],
                [0, 0],
            ]),
        ).toBeLessThan(0.05);
        expect(
            near(local('bottom-left-tab', l.a, l.b), [
                [32, 16.25],
                [38, 22.25],
                [38, 26.25],
                [32, 32.25],
            ]),
        ).toBeLessThan(0.05);
        const back = by('bottom-back').hinge!;
        expect(
            near(local('bottom-back', back.a, back.b), [
                [0, 0],
                [16.5, 32],
                [47.5, 32],
                [64, 0],
            ]),
        ).toBeLessThan(0.05);
        expect(
            near(local('bottom-back-tab', back.a, back.b), [
                [16.5, 43],
                [21.5, 48],
                [42.5, 48],
                [47.5, 43],
            ]),
        ).toBeLessThan(0.05);
    });

    for (const size of [
        { length: 64, width: 64, depth: 106 },
        { length: 120, width: 80, depth: 180 },
        { length: 70, width: 110, depth: 90 },
        { length: 200, width: 60, depth: 60 },
    ]) {
        it(`folds into a closed tub on a level foot at ${size.length} × ${size.width} × ${size.depth}`, () => {
            const params = { ...PARAMS, ...size };
            const { panels } = generateDieline(params);
            const at = panelMatrices(buildFoldTree(panels), 1);
            const turn = styleOrientation('popcorn', by('front', panels).lean);
            const world = (id: string, p: Pt) => toWorld(p).applyMatrix4(at.get(id)!).applyQuaternion(turn);
            // The back's free edge meets the left side's, where the glue flap is.
            const back = by('back', panels).polygon;
            const left = by('side-left', panels).polygon;
            expect(world('back', back[2]).distanceTo(world('side-left', left[3]))).toBeLessThan(0.2);
            expect(world('back', back[1]).distanceTo(world('side-left', left[0]))).toBeLessThan(0.2);
            // Foot level, and every bottom flap flat in it.
            const foot = world('front', by('front', panels).polygon[2]).y;
            for (const p of panels.filter((x) => x.id.startsWith('bottom-'))) {
                for (const q of p.polygon) expect(Math.abs(world(p.id, q).y - foot), p.id).toBeLessThan(0.35);
            }
            // The foot is length × width; the tub is open and wider at the top.
            const front = by('front', panels).polygon;
            expect(world('front', front[3]).distanceTo(world('front', front[2]))).toBeCloseTo(size.length, 3);
            expect(foldedBounds(panels, 1, turn).getSize(new Vector3()).x).toBeGreaterThan(size.length + size.depth * 0.1);
        });
    }

    it('stacks the locked bottom: tongue, notched flap, sides, then the flap the tongue is on', () => {
        const order = (id: string) => by(id).stackLayer!;
        expect(order('bottom-back')).toBeLessThan(order('bottom-left'));
        expect(order('bottom-right')).toBeLessThan(order('bottom-front'));
        expect(order('bottom-back-tab')).toBeGreaterThan(order('bottom-front'));
    });
});
