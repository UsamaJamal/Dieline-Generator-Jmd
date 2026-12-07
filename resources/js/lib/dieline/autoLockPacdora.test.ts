import { describe, expect, it } from 'vitest';
import type { BoxParams, Panel, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, type FoldNode, nodeFoldAngleDeg, panelMatrices, toWorld } from '../three/foldTree';
import { generateDieline } from './index';
import { AUTO_LOCK_TIMES } from './styles/tuck';

/**
 * Reference: Pacdora "auto lock bottom box" dieline, 4.748 × 2.3858 × 6.3622 in
 * (120.6 × 60.6 × 161.6 mm), as the user exported it (auto_lock_bottom_box_4.748×2.3858×6.3622_in.svg).
 * The product `auto-lock-bottom-box` (reverse tuck + `{ bottom: 'auto-lock' }`) must keep this
 * sheet. The points below are read off that file (its cut outline starts at (0, 0) like ours).
 */
const params: BoxParams = {
    style: 'reverse-tuck',
    length: 120.6,
    width: 60.6,
    depth: 161.6,
    thickness: 0.4,
    unit: 'mm',
    construction: 'folding',
    options: { bottom: 'auto-lock' },
};
const result = generateDieline(params);
const get = (id: string): Panel => {
    const p = result.panels.find((q) => q.id === id);
    expect(p, id).toBeDefined();
    return p!;
};
/** Every reference point must be a corner of one of the panels (within 0.1 mm). */
const expectCorners = (id: string | string[], refs: [number, number][]) => {
    const poly = (Array.isArray(id) ? id : [id]).flatMap((i) => get(i).polygon);
    for (const [x, y] of refs) {
        const best = Math.min(...poly.map((q) => Math.hypot(q.x - x, q.y - y)));
        expect(best, `${id} (${x}, ${y})`).toBeLessThan(0.1);
    }
};
const near = (a: Pt, x: number, y: number) => Math.hypot(a.x - x, a.y - y) < 0.1;

describe('auto lock bottom box matches the Pacdora dieline', () => {
    it('has the same sheet size', () => {
        expect(result.overallSize.width).toBeCloseTo(377.9, 1);
        expect(result.overallSize.height).toBeCloseTo(285.25, 1);
    });

    it('walls: back raised 0.5 mm for the lid, last side wall 0.5 mm narrower', () => {
        expectCorners('back', [
            [16, 74.85],
            [136.6, 74.85],
            [136.6, 236.95],
            [16, 236.95],
        ]);
        expectCorners('side-1', [
            [136.6, 75.35],
            [197.2, 236.95],
        ]);
        expectCorners('front', [
            [197.2, 75.35],
            [317.8, 236.95],
        ]);
        expectCorners('side-2', [
            [317.8, 75.35],
            [377.9, 236.95],
        ]);
    });

    it('glue flap: 16 mm, 15° top, round foot', () => {
        expectCorners('glue', [
            [16, 75.35],
            [0, 79.64],
            [16, 236.75],
        ]);
        const left = get('glue').polygon.filter((q) => Math.abs(q.x) < 0.01);
        expect(Math.max(...left.map((q) => q.y))).toBeCloseTo(216.47, 0);
    });

    it('top: lid, tuck with 8 mm shoulders and r8 corners, shoulder nicks', () => {
        expect(near(get('top-lid').hinge!.a, 16, 74.85) && near(get('top-lid').hinge!.b, 136.6, 74.85)).toBe(true);
        expectCorners('top-lid', [
            [16, 14.25],
            [136.6, 14.25],
        ]);
        const tuck = get('top-tuck');
        expect(near(tuck.hinge!.a, 24, 15) && near(tuck.hinge!.b, 128.6, 15)).toBe(true);
        expectCorners('top-tuck', [
            [16.5, 14.25],
            [16.5, 8],
            [24.5, 0],
            [128.1, 0],
            [136.1, 8],
            [136.1, 14.25],
        ]);
        const nicks = get('top-lid').slits!;
        expect(nicks.some((s) => near(s.a, 24, 14.25) && near(s.b, 24, 15.5))).toBe(true);
        expect(nicks.some((s) => near(s.a, 128.6, 14.25) && near(s.b, 128.6, 15.5))).toBe(true);
    });

    it('top dust flaps: 38 mm, lid end upright, far end stepped with a 9 mm round', () => {
        expectCorners('top-dust-1', [
            [137.67, 75.35],
            [140.1, 71.85],
            [141.1, 37.35],
            [180.05, 37.35],
            [188.82, 44.33],
            [193.9, 66.35],
            [196.9, 69.35],
            [196.9, 75.35],
        ]);
        expectCorners('top-dust-2', [
            [318.1, 75.35],
            [318.1, 69.35],
            [321.1, 66.35],
            [326.18, 44.33],
            [334.95, 37.35],
            [373.4, 37.35],
            [374.4, 71.85],
            [377.9, 75.35],
        ]);
    });

    it('long bottom flaps: deep hooked half, W/2 middle, glue tab behind a 45° crease', () => {
        // Each long flap is three panels: the flap, its hooked deep half (a plain bend on the W/2
        // line, no crease) and its glue tab (on the 45° crease).
        for (const [id, dx] of [
            ['bottom-back', 0],
            ['bottom-front', 181.2],
        ] as const) {
            const at = (x: number, y: number): [number, number] => [x + dx, y];
            expectCorners(
                [id, `${id}-hook`, `${id}-glue-tab`],
                [
                    at(136.2, 236.95),
                    at(130.74, 242.41),
                    at(134.6, 246.26),
                    at(134.6, 281.25),
                    at(130.6, 285.25),
                    at(124.25, 285.25),
                    at(106.25, 267.25),
                    at(76.3, 267.25),
                    at(76.3, 269.59),
                    at(75.13, 272.42),
                    at(62.3, 285.25),
                    at(20.7, 285.25),
                    at(16.5, 237.25),
                    at(16.4, 236.95),
                ],
            );
            expect(get(`${id}-hook`).hingeKind).toBe('bend');
            const { a, b } = get(`${id}-glue-tab`).hinge!;
            expect(near(a, 130.92 + dx, 242.58) || near(a, 130.94 + dx, 242.61)).toBe(true);
            expect(Math.hypot(b.x - (106.25 + dx), b.y - 267.25)).toBeLessThan(0.1);
        }
    });

    it('side bottom flaps: W/2 deep, 20° edge then 45° edge', () => {
        expectCorners('bottom-side-1', [
            [137, 236.95],
            [148.03, 267.25],
            [166.9, 267.25],
            [196.8, 236.95],
        ]);
        expectCorners('bottom-side-2', [
            [318.2, 236.95],
            [329.23, 267.25],
            [348.1, 267.25],
            [377.9, 236.95],
        ]);
    });
});

describe('auto lock bottom box folds like the real carton', () => {
    const nodes = new Map<string, FoldNode>();
    const roots = buildFoldTree(result.panels);
    const walk = (n: FoldNode) => {
        nodes.set(n.panel.id, n);
        n.children.forEach(walk);
    };
    roots.forEach(walk);
    const stage = (id: string) => nodes.get(id)!.stage;

    const angle = (id: string, t: number) => nodeFoldAngleDeg(nodes.get(id)!, t);

    const { glue: GLUE, flatten: FLATTEN, open: OPEN } = AUTO_LOCK_TIMES;
    const longs = ['bottom-front', 'bottom-back'] as const;
    const sides = ['bottom-side-1', 'bottom-side-2'] as const;
    const tabs = ['bottom-front-glue-tab', 'bottom-back-glue-tab'] as const;

    it('assembles like the real carton: front flap in, back flap in, glue tabs folded, side flaps in', () => {
        expect(AUTO_LOCK_TIMES.tube).toBeLessThanOrEqual(GLUE.front[0]);
        expect(GLUE.front[1]).toBeLessThanOrEqual(GLUE.back[0]);
        expect(GLUE.back[1]).toBeLessThanOrEqual(GLUE.tabs[0]);
        expect(GLUE.tabs[1]).toBeLessThanOrEqual(GLUE.sides[0]);
        expect(GLUE.sides[1]).toBeLessThanOrEqual(FLATTEN[0]);
        expect(OPEN[1]).toBeLessThanOrEqual(stage('top-dust-1')[0]);
        // Nothing moves on the bottom while the tube forms.
        for (const id of [...longs, ...sides, ...tabs]) expect(angle(id, AUTO_LOCK_TIMES.tube), id).toBeCloseTo(0, 5);
        // The front flap goes right in (flat against its wall) and stays; then the back one.
        expect(angle('bottom-front', GLUE.front[1])).toBeCloseTo(180, 5);
        expect(angle('bottom-back', GLUE.front[1])).toBeCloseTo(0, 5);
        expect(angle('bottom-front', GLUE.back[1])).toBeCloseTo(180, 5);
        expect(angle('bottom-back', GLUE.back[1])).toBeCloseTo(180, 5);
        // Then the glue tabs fold back on their 45° creases, then the side flaps go right in.
        for (const id of tabs) {
            expect(angle(id, GLUE.tabs[0]), id).toBeCloseTo(0, 5);
            expect(Math.abs(angle(id, GLUE.tabs[1])), id).toBeCloseTo(180, 5);
        }
        for (const id of sides) {
            expect(angle(id, GLUE.sides[0]), id).toBeCloseTo(0, 5);
            expect(angle(id, GLUE.sides[1]), id).toBeCloseTo(180, 5);
        }
        // Each flap only ever goes in while gluing: no swinging back out.
        for (const id of [...longs, ...sides]) {
            let prev = 0;
            for (let t = 0; t <= FLATTEN[0]; t += 0.005) {
                const cur = angle(id, t);
                expect(cur, `${id} at ${t.toFixed(3)}`).toBeGreaterThanOrEqual(prev - 1e-6);
                prev = cur;
            }
        }
    });

    it('stacks the closed bottom: side flaps inside the long flaps, the front one inside the back one', () => {
        const layer = (id: string) => get(id).stackLayer!;
        for (const side of sides) for (const long of longs) expect(layer(side), `${side} over ${long}`).toBeGreaterThan(layer(long));
        expect(layer('bottom-front')).toBeGreaterThan(layer('bottom-back'));
        for (const id of longs) {
            expect(layer(`${id}-hook`)).toBe(layer(id));
            expect(layer(`${id}-glue-tab`)).toBe(layer(id));
        }
    });

    it('folds flat with the whole bottom inside, then the bottom comes down and locks as the tube opens', () => {
        const flat = (FLATTEN[1] + OPEN[0]) / 2;
        // Flat: two corners folded shut, two opened out; every bottom flap folded in.
        expect(Math.abs(angle('back', flat))).toBeCloseTo(180, 5);
        expect(Math.abs(angle('side-2', flat))).toBeCloseTo(180, 5);
        expect(angle('side-1', flat)).toBeCloseTo(0, 5);
        expect(angle('glue', flat)).toBeCloseTo(0, 5);
        for (const id of [...longs, ...sides]) expect(angle(id, flat), id).toBeCloseTo(180, 5);
        for (const id of tabs) expect(Math.abs(angle(id, flat)), id).toBeCloseTo(180, 5);
        for (const id of longs) expect(angle(`${id}-hook`, flat), id).toBeCloseTo(0, 5);
        // Opening: every flap comes down from inside, the side flaps never ahead of the long flaps.
        const prev = new Map<string, number>();
        for (let t = FLATTEN[1]; t <= OPEN[1] + 1e-9; t += 0.005) {
            for (const id of [...longs, ...sides]) {
                const cur = angle(id, t);
                expect(cur, `${id} at ${t.toFixed(3)}`).toBeLessThanOrEqual((prev.get(id) ?? 180) + 1e-6);
                expect(cur, `${id} at ${t.toFixed(3)}`).toBeGreaterThanOrEqual(90 - 1e-9);
                prev.set(id, cur);
            }
            for (const side of sides)
                for (const long of longs) expect(angle(side, t), `${side} at ${t.toFixed(3)}`).toBeGreaterThanOrEqual(angle(long, t) - 1e-6);
        }
        // Open again: square tube, bottom shut.
        for (const id of ['back', 'side-1', 'side-2', 'glue']) expect(Math.abs(angle(id, OPEN[1])), id).toBeCloseTo(90, 5);
        for (const id of [...longs, ...sides]) expect(angle(id, OPEN[1]), id).toBeCloseTo(90, 5);
    });

    it('no panel passes through a bottom flap while the carton is glued, flattened and opened', () => {
        const bottom = summariseClashes(foldClashes(result.panels, 0.01)).filter((line) => line.includes('bottom-'));
        expect(bottom).toEqual([]);
    });

    it('closes flat: every bottom flap at exactly 90°, all in the bottom plane', () => {
        const ids = ['bottom-back', 'bottom-front', 'bottom-side-1', 'bottom-side-2'];
        for (const id of ids) expect(nodeFoldAngleDeg(nodes.get(id)!, 1), id).toBe(90);
        ids.push('bottom-back-hook', 'bottom-front-hook', 'bottom-back-glue-tab', 'bottom-front-glue-tab');
        const m = panelMatrices(roots, 1);
        const heights = ids.flatMap((id) => get(id).polygon.map((q) => toWorld(q).applyMatrix4(m.get(id)!)));
        // Folded lying on the back: the bottom plane is one plane across all four flaps.
        const spread = (k: 'x' | 'y' | 'z') => Math.max(...heights.map((v) => v[k])) - Math.min(...heights.map((v) => v[k]));
        expect(Math.min(spread('x'), spread('y'), spread('z'))).toBeLessThan(0.01);
    });

    it('each glue tab lands on the side flap it is glued to', () => {
        const m = panelMatrices(roots, 1);
        const folded = (id: string, q: Pt) => toWorld(q).applyMatrix4(m.get(id)!);
        // A point inside each tab (between the 45° crease and the tab's side) and the side flap's area.
        for (const [flapId, sideId, dx] of [
            ['bottom-back', 'bottom-side-1', 0],
            ['bottom-front', 'bottom-side-2', 181.2],
        ] as const) {
            const inTab = folded(`${flapId}-glue-tab`, { x: 130 + dx, y: 265 });
            const side = get(sideId).polygon.map((q) => folded(sideId, q));
            const xs = side.map((v) => v.x);
            const ys = side.map((v) => v.y);
            const zs = side.map((v) => v.z);
            const within = (v: number, arr: number[]) => v >= Math.min(...arr) - 0.01 && v <= Math.max(...arr) + 0.01;
            expect(within(inTab.x, xs) && within(inTab.y, ys) && within(inTab.z, zs), `${flapId} tab on ${sideId}`).toBe(true);
        }
    });
});
