import { Box3, Vector3, type Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams, Panel, Pt } from '../../types/design';
import { buildFoldTree, panelFoldProgress, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { pointInPolygon } from './geometry';
import { generateDieline } from './index';
import { BAG_STAGES } from './styles/bag';

/** Paper shopping bag against Pacdora's 220 × 80 × 280 mm (8.6614 × 3.1496 × 11.0236 in). */
const PARAMS: BoxParams = { style: 'shopping-bag', length: 220, width: 80, depth: 280, thickness: 0.3, unit: 'mm', construction: 'folding' };
const result = generateDieline(PARAMS);
const r1 = (v: number) => Math.round(v * 10) / 10;
const panel = (id: string) => result.panels.find((p) => p.id === id)!;
const box = (ps: Panel[]) => {
    const pts = ps.flatMap((p) => p.polygon);
    const xs = pts.map((q) => q.x);
    const ys = pts.map((q) => q.y);
    return { x: r1(Math.min(...xs)), y: r1(Math.min(...ys)), w: r1(Math.max(...xs) - Math.min(...xs)), h: r1(Math.max(...ys) - Math.min(...ys)) };
};

/** Pacdora's crease lines, in the .ai's coordinates (y up from the bottom flaps' edge). */
const PACDORA_CREASES =
    '599.7,340 599.7,380 599.7,60 599.7,340 599.7,340 619.7,340 599.7,0 599.7,60 599.7,60 619.7,60 219.7,380 219.7,340 0,340 219.7,340 219.7,340 219.7,60 0,60 219.7,60 0,60 60,0 219.7,60 219.7,0 159.7,0 219.7,60 299.7,380 299.7,340 219.7,340 299.7,340 299.7,340 299.7,60 219.7,60 299.7,60 299.7,60 299.7,0 519.7,380 519.7,340 299.7,340 519.7,340 519.7,340 519.7,60 299.7,60 519.7,60 519.7,60 459.7,0 299.7,60 359.7,0 519.7,60 519.7,0 519.7,340 599.7,340 519.7,60 599.7,60 599.7,60 619.7,40 219.7,60 259.7,100 259.7,380 259.7,0 259.7,100 299.7,60 259.7,100 559.7,100 559.7,380 559.7,0 519.7,60 559.7,100 559.7,100 599.7,60';
/** Ours have y down from the top of the sheet: the .ai's y = 380 − ours. */
const pacdora = (() => {
    const n = PACDORA_CREASES.split(/[ ,]/).map(Number);
    const segs: [Pt, Pt][] = [];
    for (let i = 0; i < n.length; i += 4)
        segs.push([
            { x: n[i], y: 380 - n[i + 1] },
            { x: n[i + 2], y: 380 - n[i + 3] },
        ]);
    return segs;
})();
const ours = result.creasePaths.map((d) => {
    const [x1, y1, x2, y2] = [...d.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]));
    return [
        { x: x1, y: y1 },
        { x: x2, y: y2 },
    ] as [Pt, Pt];
});
const onAny = (p: Pt, segs: [Pt, Pt][]) =>
    segs.some(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const cross = Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len;
        const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len;
        return cross < 0.06 && along > -0.06 && along < len + 0.06;
    });
const samplesOf = ([a, b]: [Pt, Pt]) => [0.02, 0.25, 0.5, 0.75, 0.98].map((k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }));

describe('shopping bag: dieline like the reference', () => {
    it('front 219.7, gusset 80, back 220, gusset 80, glue 20; hem 40, body 280, bottom 60', () => {
        expect(box(result.panels)).toEqual({ x: 0, y: 0, w: 619.7, h: 380 });
        expect(['front', 'side-1', 'back', 'side-2', 'glue'].map((id) => box([panel(id)]).w)).toEqual([219.7, 80, 220, 80, 20]);
        expect(box([panel('hem-front')]).h).toBe(40);
        expect(box([panel('back')]).h).toBe(280);
        expect(box([panel('bottom-back')]).h).toBe(60);
        expect(box([panel('bottom-glue-corner')])).toEqual({ x: 599.7, y: 320, w: 20, h: 60 });
    });

    it('has every crease Pacdora has, and no others', () => {
        for (const s of pacdora) for (const p of samplesOf(s)) expect(onAny(p, ours), `${s[0].x},${s[0].y} → ${s[1].x},${s[1].y}`).toBe(true);
        for (const s of ours) for (const p of samplesOf(s)) expect(onAny(p, pacdora), `${s[0].x},${s[0].y} → ${s[1].x},${s[1].y}`).toBe(true);
    });

    it('cuts only the outline (glue ends tapered 3.5) and the rope holes', () => {
        const [outline, ...holes] = result.cutPath.match(/M[^M]*/g)!.map((d) => d.trim());
        expect(outline).toBe('M619.7 376.5 L619.7 3.5 L599.7 0 L0 0 L0 380 L599.7 380 Z');
        expect(holes).toHaveLength(8);
    });

    it('rope holes a quarter in from each side of front and back: r 3 in the hem, r 2.5 in the wall', () => {
        const centre = (h: Pt[]) => {
            const b = box([{ polygon: h } as Panel]);
            return [r1(b.x + b.w / 2), r1(b.y + b.h / 2), r1(b.w / 2)];
        };
        expect(panel('hem-front').holes!.map(centre)).toEqual([
            [55, 20, 3],
            [165, 20, 3],
        ]);
        expect(panel('front').holes!.map(centre)).toEqual([
            [55, 60, 2.5],
            [165, 60, 2.5],
        ]);
        expect(panel('back').holes!.map(centre)).toEqual([
            [354.7, 60, 2.5],
            [464.7, 60, 2.5],
        ]);
    });
});

/** Distance from p to the nearest edge of a polygon. */
const edgeDistance = (p: Pt, poly: Pt[]) =>
    Math.min(
        ...poly.map((a, i) => {
            const b = poly[(i + 1) % poly.length];
            const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
            const k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2));
            return Math.hypot(p.x - a.x - k * (b.x - a.x), p.y - a.y - k * (b.y - a.y));
        }),
    );

describe('shopping bag: folded', () => {
    const tree = buildFoldTree(result.panels);
    const world = (m: Map<string, Matrix4>, id: string, q: Pt) => toWorld(q).applyMatrix4(m.get(id)!);

    it('folds to an open-topped bag L × W × D', () => {
        const m = panelMatrices(tree, 1);
        const all = new Box3().setFromPoints(result.panels.flatMap((p) => p.polygon.map((q) => world(m, p.id, q))));
        const size = all.getSize(new Vector3());
        const sorted = [size.x, size.y, size.z].sort((a, b) => a - b);
        expect(sorted[0]).toBeCloseTo(80, 0);
        expect(sorted[1]).toBeCloseTo(220, 0);
        expect(sorted[2]).toBeCloseTo(280, 0);
    });

    const nodes = new Map<string, FoldNode>();
    const walk = (n: FoldNode) => {
        nodes.set(n.panel.id, n);
        n.children.forEach(walk);
    };
    tree.forEach(walk);
    const at = (id: string, p: number) => panelFoldProgress(nodes.get(id)!, p);
    /** Each corner, the gusset flap it wraps onto, and the x of the line they turn on in each (for the front's left, the seam's corner, 0.3 off its edge). */
    const corners: [string, string, number, number][] = [
        ['bottom-front-right', 'bottom-side-1-front', 219.7, 219.7],
        ['bottom-back-left', 'bottom-side-1-back', 299.7, 299.7],
        ['bottom-back-right', 'bottom-side-2-back', 519.7, 519.7],
        ['bottom-glue-corner', 'bottom-side-2-front', 599.7, 599.7],
        ['bottom-front-left', 'bottom-side-2-front', -0.3, 599.7],
    ];
    const allP = Array.from({ length: 51 }, (_, i) => i / 50);

    it('like the video: the tube side by side, the four corners wrapped together, the gussets in, then front and back', () => {
        const mid = (s: readonly [number, number]) => (s[0] + s[1]) / 2;
        // The tube one side at a time: the glue's gusset, the other gusset, the front.
        expect(at('side-2', BAG_STAGES.gusset1[0])).toBe(1);
        expect(at('side-1', BAG_STAGES.gusset1[0])).toBe(0);
        expect(at('front', BAG_STAGES.gusset1[0])).toBe(0);
        expect(at('front', BAG_STAGES.frontCorners[0])).toBe(1);
        // All four corners wrap together, the front's a touch ahead.
        expect(at('bottom-front-right', BAG_STAGES.backCorners[0])).toBeGreaterThan(0);
        expect(at('bottom-back-left', BAG_STAGES.backCorners[0])).toBe(0);
        expect(at('bottom-back-left', mid(BAG_STAGES.frontCorners))).toBeGreaterThan(0);
        expect(at('bottom-back-left', BAG_STAGES.sides[0])).toBe(1);
        expect(at('bottom-side-1-front', BAG_STAGES.sides[0])).toBe(0);
        expect(at('bottom-side-1-front', BAG_STAGES.sides[1])).toBe(1);
        expect(at('bottom-front', BAG_STAGES.sides[1])).toBe(0);
        expect(at('bottom-front', BAG_STAGES.bottomBack[0])).toBe(1);
        expect(at('bottom-back', BAG_STAGES.bottomBack[0])).toBe(0);
    });

    it('like the video: the corners lie on the hanging gussets, then go in with them while front and back still hang', () => {
        const open = panelMatrices(tree, BAG_STAGES.frontCorners[0]);
        const wrapped = panelMatrices(tree, BAG_STAGES.sides[0]);
        const sides = panelMatrices(tree, BAG_STAGES.sides[1]);
        const end = panelMatrices(tree, 1);
        for (const [corner, gusset] of corners) {
            const toGusset = (m: Map<string, Matrix4>) => m.get(gusset)!.clone().invert();
            for (const q of panel(corner).polygon) {
                // In the gusset flap's plane, hanging and once it is in.
                expect(Math.abs(world(wrapped, corner, q).applyMatrix4(toGusset(wrapped)).y), corner).toBeLessThan(0.01);
                expect(Math.abs(world(sides, corner, q).applyMatrix4(toGusset(sides)).y), corner).toBeLessThan(0.01);
                // And where it ends up.
                expect(world(sides, corner, q).distanceTo(world(end, corner, q)), corner).toBeLessThan(0.01);
            }
        }
        for (const id of ['bottom-front', 'bottom-back']) {
            for (const q of panel(id).polygon) expect(world(sides, id, q).distanceTo(world(open, id, q)), id).toBeLessThan(0.01);
        }
    });

    it('each corner stays on its crease with the gusset flap all the way, and meets its flap again on the 45° crease', () => {
        const glued = BAG_STAGES.front[1];
        for (const [corner, gusset, x, gx] of corners) {
            for (const p of allP) {
                // The front's free edge meets the gusset only once the tube is glued.
                if (x !== gx && p < glued) continue;
                const m = panelMatrices(tree, p);
                for (const y of [320, 350, 380]) {
                    expect(world(m, corner, { x, y }).distanceTo(world(m, gusset, { x: gx, y })), `${corner} at ${p.toFixed(2)}`).toBeLessThan(0.05);
                }
            }
        }
        const end = panelMatrices(tree, 1);
        for (const [corner, flap] of [
            ['bottom-front-left', 'bottom-front'],
            ['bottom-front-right', 'bottom-front'],
            ['bottom-back-left', 'bottom-back'],
            ['bottom-back-right', 'bottom-back'],
            ['bottom-glue-corner', 'bottom-glue'],
        ]) {
            const { a, b } = panel(corner).creases![0];
            for (const k of [0, 0.5, 1]) {
                const q = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
                // The front's left corner goes with the glued seam, which the 0.3 narrower front misses by 0.3.
                expect(world(end, corner, q).distanceTo(world(end, flap, q)), corner).toBeLessThan(corner === 'bottom-front-left' ? 0.45 : 0.05);
            }
        }
        // The glued pair moves as one once glued.
        for (const p of allP.filter((v) => v >= glued)) {
            const m = panelMatrices(tree, p);
            for (const y of [330, 360]) {
                expect(
                    world(m, 'bottom-front-left', { x: 10, y }).distanceTo(world(m, 'bottom-glue-corner', { x: 610, y })),
                    `seam at ${p.toFixed(2)}`,
                ).toBeLessThan(0.05);
            }
        }
    });

    it('closes the front first, then the back over it, every bottom panel flat at the end', () => {
        const mid = panelMatrices(tree, BAG_STAGES.bottomBack[0]);
        const foot = (m: Map<string, Matrix4>, id: string) => world(m, id, { x: 110, y: 320 });
        const tip = (m: Map<string, Matrix4>, id: string, x: number) => world(m, id, { x, y: 380 });
        const end = panelMatrices(tree, 1);
        const bottomIds = result.panels.filter((p) => p.id.startsWith('bottom-')).map((p) => p.id);
        const ys = bottomIds.flatMap((id) => panel(id).polygon.map((q) => world(end, id, q)));
        const plane = new Box3().setFromPoints(ys).getSize(new Vector3());
        expect(Math.min(plane.x, plane.y, plane.z)).toBeLessThan(0.01);
        // Halfway, the front is in that plane and the back is not.
        const frontTip = tip(mid, 'bottom-front', 110);
        const backTip = tip(mid, 'bottom-back', 409.7);
        const endFront = tip(end, 'bottom-front', 110);
        expect(frontTip.distanceTo(endFront)).toBeLessThan(0.01);
        expect(backTip.distanceTo(tip(end, 'bottom-back', 409.7))).toBeGreaterThan(10);
        expect(foot(mid, 'bottom-front').distanceTo(foot(end, 'bottom-front'))).toBeLessThan(0.01);
    });
    it('nothing passes through: the glue inside the front, corners outside the gussets and inside their flaps, back under front', () => {
        // [a, b, side, from, to]: points of a lying over b, near it, stay on b's inside (+1) or outside (-1).
        const closed = BAG_STAGES.bottomBack[0];
        const pairs: [string, string, number, number?, number?][] = [
            ['glue', 'front', 1],
            ['bottom-glue', 'bottom-front', 1],
            ['bottom-front-left', 'bottom-front', 1],
            ['bottom-front-right', 'bottom-front', 1],
            ['bottom-back-left', 'bottom-back', 1],
            ['bottom-back-right', 'bottom-back', 1],
            ['bottom-back', 'bottom-front', -1],
            // The back's corners lie on the gussets before the front closes; they meet it flat.
            ['bottom-back-left', 'bottom-front', -1, closed],
            ['bottom-back-right', 'bottom-front', -1, closed],
            ['bottom-front', 'bottom-side-1-front', -1],
            ['bottom-front', 'bottom-side-2-front', -1],
            ['bottom-back', 'bottom-side-1-back', -1],
            ['bottom-back', 'bottom-side-2-back', -1],
            // The corners swing round outside the gussets and stay on their outside.
            ['bottom-front-right', 'bottom-side-1-front', -1],
            ['bottom-back-left', 'bottom-side-1-back', -1],
            ['bottom-back-right', 'bottom-side-2-back', -1],
            ['bottom-front-left', 'bottom-side-2-front', -1, BAG_STAGES.front[1]],
            ['bottom-glue-corner', 'bottom-side-2-front', -1],
        ];
        for (const params of [PARAMS, { ...PARAMS, length: 260, width: 120, depth: 320, thickness: 0.2 }]) {
            const r = generateDieline(params);
            const t = buildFoldTree(r.panels);
            const at = (id: string) => r.panels.find((p) => p.id === id)!;
            for (let p = 0; p <= 1.0001; p += 0.01) {
                const m = panelMatrices(t, p);
                for (const [a, b, side, from = 0, to = 1] of pairs) {
                    if (p < from || p > to) continue;
                    const toB = m.get(b)!.clone().invert();
                    const poly = at(a).polygon;
                    const c = poly.reduce((s, q) => ({ x: s.x + q.x / poly.length, y: s.y + q.y / poly.length }), { x: 0, y: 0 });
                    const edge = poly.flatMap((q, i) =>
                        [0, 0.25, 0.5, 0.75].map((k) => ({
                            x: q.x + (poly[(i + 1) % poly.length].x - q.x) * k,
                            y: q.y + (poly[(i + 1) % poly.length].y - q.y) * k,
                        })),
                    );
                    // Points on a's own fold line are fixed to its parent: skip them.
                    const h = at(a).hinge!;
                    const offHinge = (v: Pt) =>
                        Math.abs((v.x - h.a.x) * (h.b.y - h.a.y) - (v.y - h.a.y) * (h.b.x - h.a.x)) / Math.hypot(h.b.x - h.a.x, h.b.y - h.a.y) > 0.5;
                    for (const q of [...edge, ...edge.map((v) => ({ x: (v.x + c.x) / 2, y: (v.y + c.y) / 2 }))].filter(offHinge)) {
                        const l = toWorld(q).applyMatrix4(m.get(a)!).applyMatrix4(toB);
                        const flat = { x: -l.x, y: l.z };
                        if (Math.abs(l.y) > 8 || !pointInPolygon(flat, at(b).polygon) || edgeDistance(flat, at(b).polygon) < 0.5) continue;
                        expect(side * l.y, `${a} over ${b} at ${p.toFixed(2)}`).toBeGreaterThan(-0.01);
                    }
                }
            }
        }
    });
});
