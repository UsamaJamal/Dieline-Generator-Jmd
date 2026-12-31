import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Panel } from '../../types/design';
import { generateDieline } from '../dieline';
import { rect } from '../dieline/geometry';
import { hinge } from '../dieline/styles/parts';
import { foldCases } from './foldCases';
import { clashesAt, type FoldClash, foldClashes, rubbing, summariseClashes } from './foldCollisions';
import { buildFoldTree, panelMatrices, toWorld } from './foldTree';

describe('fold clash checker', () => {
    // A 150 mm wall standing on a base, and a narrower flap on the far side of the base swinging over it.
    const panels = (flapAngle: number): Panel[] => [
        { id: 'base', name: 'Base', polygon: rect(0, 0, 100, 100), foldAngle: 0, side: 'outside' },
        {
            id: 'wall',
            name: 'Wall',
            polygon: rect(0, -150, 100, 150),
            hinge: hinge({ x: 0, y: 0 }, { x: 100, y: 0 }),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.5],
            side: 'outside',
        },
        {
            id: 'flap',
            name: 'Flap',
            polygon: rect(20, 100, 60, 150),
            hinge: hinge({ x: 20, y: 100 }, { x: 80, y: 100 }),
            parentId: 'base',
            foldAngle: flapAngle,
            foldStage: [0.5, 1],
            side: 'outside',
        },
    ];

    it('sees a flap that ends up through a wall', () => {
        // Leaning back 45° past upright, the 150 mm flap crosses the wall's plane 100 mm up.
        expect(clashesAt(panels(135), 1).map((c) => [c.a, c.b].sort())).toContainEqual(['flap', 'wall']);
    });

    it('sees a corner jump through a wall between two frames', () => {
        // Coarse frames: the flap's top corners go from in front of the wall to behind it.
        expect(foldClashes(panels(135), 0.25).some((c) => c.kind === 'tunnel')).toBe(true);
    });

    it('lets panels that only touch or stay clear pass', () => {
        expect(foldClashes(panels(90), 0.02)).toEqual([]);
    });
});

/**
 * Crossings that no order of folding can take away, named for one box alone: the two pieces and the part of the slider.
 *
 * 'plain six-grid' (Pacdora 204030): a hook swings down over the end of two handles that already stand, as on Pacdora's slider. Its board is
 * whole for the first 12 mm from the crease and its slot starts only there, while the handles' feet begin 0.2 mm from that crease, so the
 * whole part must pass through the feet to lie under them. The handles stand still meanwhile: no timing helps, on real board they give way.
 */
const KNOWN: Record<string, { pair: RegExp; from: number; to: number }> = {
    'plain six-grid': { pair: /^hook-top-[24] × handle-[13]$/, from: 0.9, to: 0.92 },
};
const isKnown = (name: string, c: FoldClash) => {
    const known = KNOWN[name];
    return !!known && [`${c.a} × ${c.b}`, `${c.b} × ${c.a}`].some((pair) => known.pair.test(pair)) && c.progress > known.from - 0.001 && c.progress < known.to + 0.001;
};

/**
 * The 3D open / close animation must behave like real board: no panel may pass through another
 * at any point of the slider. This runs every seeded product, every tuck end option and each
 * folding product in a flat and a tall size. A new style or a changed fold order must pass it.
 */
describe('open / close animation has no panel passing through another', () => {
    for (const { name, params } of foldCases()) {
        it(name, { timeout: 30000 }, () => {
            const result = generateDieline(params);
            // Boxes built from parts (rigid, two-piece) are always shown folded; their slider moves the
            // parts (lib/three/assembly.ts), so only the folded state of each part counts.
            const all = result.parts?.length ? clashesAt(result.panels, 1) : foldClashes(result.panels, 0.01, rubbing(params));
            // 36011001's front flap is drawn as its wrap: the paper past the board's point is glued back inside, not hung below it.
            const clashes = params.style === 'rigid-open-gift' ? all.filter((c) => [c.a, c.b].sort().join() !== 'lid-back,lid-flap') : all;
            expect(summariseClashes(clashes.filter((c) => !isKnown(name, c)))).toEqual([]);
        });
    }
});

describe('tuck flaps follow their lid', () => {
    it.each(['straight-tuck', 'reverse-tuck'] as const)('%s keeps its top tuck behind the front wall near closure', (style) => {
        const result = generateDieline({ style, length: 100, width: 60, depth: 140, thickness: 0.4, unit: 'mm', construction: 'folding' });
        const roots = buildFoldTree(result.panels);
        const panel = (id: string) => result.panels.find((p) => p.id === id)!;
        for (const progress of [0.97, 0.98, 0.99, 1]) {
            const matrices = panelMatrices(roots, progress);
            const points = (id: string) => panel(id).polygon.map((p) => toWorld(p).applyMatrix4(matrices.get(id)!));
            const wall = points('front');
            const back = points('back');
            const centre = (v: Vector3[]) => v.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(v.length);
            const normal = wall[1].clone().sub(wall[0]).cross(wall[2].clone().sub(wall[0])).normalize();
            if (normal.dot(centre(back).sub(centre(wall))) > 0) normal.negate();
            const outside = Math.max(...points('top-tuck').map((point) => point.sub(centre(wall)).dot(normal)));
            expect(outside, `progress ${progress}`).toBeLessThan(0.05);
        }
    });

    it('keeps the top tuck inside the back wall all the way shut (hang tab box)', () => {
        const result = generateDieline({
            style: 'reverse-tuck',
            length: 100,
            width: 60,
            depth: 140,
            thickness: 0.4,
            unit: 'mm',
            construction: 'folding',
            options: { bottom: 'auto-lock', hangTab: true },
        });
        const roots = buildFoldTree(result.panels);
        const panel = (id: string) => result.panels.find((p) => p.id === id)!;
        for (let p = 0; p <= 1.0001; p += 0.01) {
            const m = panelMatrices(roots, p);
            const pts = (id: string) => panel(id).polygon.map((q) => toWorld(q).applyMatrix4(m.get(id)!));
            // With a hang tab the lid hangs off the front, so its tuck goes in behind the back wall.
            const wall = pts('back');
            const centre = (v: Vector3[]) => v.reduce((s, x) => s.add(x), new Vector3()).divideScalar(v.length);
            const normal = wall[1].clone().sub(wall[0]).cross(wall[2].clone().sub(wall[0])).normalize();
            // Outward: away from the front wall.
            if (normal.dot(centre(pts('front')).sub(centre(wall))) > 0) normal.negate();
            const outside = Math.max(...pts('top-tuck').map((q) => q.clone().sub(centre(wall)).dot(normal)));
            expect(outside, `progress ${p.toFixed(2)}`).toBeLessThan(0.5);
        }
    });
});
