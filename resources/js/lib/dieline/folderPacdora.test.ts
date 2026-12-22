import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelFoldProgress, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { layerFade, panelLayers, stackLift } from '../three/layers';
import { catalogueCaliper, catalogueMeasurement } from './catalogueMeasurements';
import { folderDetails } from './constructionFlaps';
import { generateDieline, hasDepth, hasWidth, sizeText } from './index';

/** Presentation folder against Pacdora's presentation folder 9 × 12 in (its pocket is 102 mm). */
const PARAMS: BoxParams = { style: 'folder', length: 228.6, width: 304.8, depth: 50, thickness: 0.35, unit: 'mm', construction: 'folding' };
const result = generateDieline(PARAMS);

/** Pacdora's lines from the .ai, in mm from the sheet's top left (y down). */
const PACDORA_CREASES = ['30,202.8 30,304.8', '258.6,304.8 258.6,0', '487.2,304.8 487.2,202.8', '30,304.8 258.18,304.8', '259.02,304.8 487.2,304.8'];
const PACDORA_CUTS = [
    '30,304.8 0,296.76 0,210.84 30,202.8 30,0 487.2,0 487.2,202.8 517.2,210.84 517.2,296.76 487.2,304.8 486.78,305.22 486.89,406.8 286.35,406.8 259.13,305.22 259.02,304.8 258.18,304.8 258.07,305.22 230.85,406.8 30.31,406.8 30.42,305.22 30,304.8',
];
type Seg = [Pt, Pt];
const polyline = (s: string): Seg[] => {
    const p = s.split(' ').map((q) => {
        const [x, y] = q.split(',').map(Number);
        return { x, y };
    });
    return p.slice(1).map((b, i) => [p[i], b] as Seg);
};
const fromPath = (d: string): Seg[] =>
    d
        .split('M')
        .filter((s) => s.trim())
        .flatMap((sub) => {
            const n = sub.replace(/[LZ]/g, ' ').trim().split(/\s+/).map(Number);
            const p: Pt[] = [];
            for (let i = 0; i < n.length; i += 2) p.push({ x: n[i], y: n[i + 1] });
            if (sub.includes('Z')) p.push(p[0]);
            return p.slice(1).map((b, i) => [p[i], b] as Seg);
        });
const onAny = (p: Pt, segs: Seg[], tol: number) =>
    segs.some(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1e-9;
        const cross = Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len;
        const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len;
        return cross < tol && along > -tol && along < len + tol;
    });
const samples = ([a, b]: Seg) => [0.02, 0.25, 0.5, 0.75, 0.98].map((k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }));
const both = (mine: Seg[], theirs: Seg[], tol: number) => {
    for (const s of theirs) for (const p of samples(s)) expect(onAny(p, mine, tol), `Pacdora ${s[0].x},${s[0].y} → ${s[1].x},${s[1].y}`).toBe(true);
    for (const s of mine) for (const p of samples(s)) expect(onAny(p, theirs, tol), `ours ${s[0].x},${s[0].y} → ${s[1].x},${s[1].y}`).toBe(true);
};

describe('presentation folder: dieline like Pacdora', () => {
    it('is 517.2 × 406.8 like the reference', () => {
        expect(result.overallSize.width).toBeCloseTo(517.2, 1);
        expect(result.overallSize.height).toBeCloseTo(406.8, 1);
    });

    it('is sized by length and width only: no height', () => {
        expect(hasWidth(PARAMS) && !hasDepth(PARAMS)).toBe(true);
        expect(sizeText(PARAMS)).toBe('228.6 × 304.8 mm');
        // The pocket is a set height, whatever depth the params carry.
        expect(generateDieline({ ...PARAMS, depth: 300 }).creasePaths).toEqual(result.creasePaths);
        expect(hasDepth({ style: 'reverse-tuck' })).toBe(true);
    });

    it('has every crease Pacdora has, and no others', () => {
        both(result.creasePaths.flatMap(fromPath), PACDORA_CREASES.flatMap(polyline), 0.06);
    });

    it('cuts the same outline: covers, glue flaps and the two pockets', () => {
        both(fromPath(result.cutPath), PACDORA_CUTS.flatMap(polyline), 0.15);
    });
});

describe('presentation folder: folded', () => {
    const tree = buildFoldTree(result.panels);
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const heights = (progress: number, id: string) => {
        const m = panelMatrices(tree, progress);
        return panel(id).polygon.map((q: Pt) => toWorld(q).applyMatrix4(m.get(id)!).y);
    };
    const spread = (v: number[]) => Math.max(...v) - Math.min(...v);

    const corner = (progress: number, id: string) => toWorld(panel(id).polygon[2]).applyMatrix4(panelMatrices(tree, progress).get(id)!);

    it('turns the glue flaps in first, then folds the pockets up over them', () => {
        // Like Pacdora's animation: at 0.3 the flaps lie on the covers and the pockets have not moved.
        for (const side of ['left', 'right']) {
            const y = heights(0.3, `glue-${side}`);
            expect(spread(y), side).toBeLessThan(0.01);
            expect(corner(0.3, `pocket-${side}`).distanceTo(corner(0, `pocket-${side}`)), side).toBeLessThan(0.01);
            expect(corner(0.15, `glue-${side}`).distanceTo(corner(0, `glue-${side}`)), side).toBeGreaterThan(5);
        }
        // Before the covers close (stage 0.5): everything lies flat on the inside face.
        for (const id of ['pocket-left', 'pocket-right', 'glue-left', 'glue-right']) {
            const y = heights(0.5, id);
            expect(spread(y), id).toBeLessThan(0.01);
            expect(Math.min(...y), id).toBeGreaterThanOrEqual(-0.01);
        }
    });

    // The board each panel fills in the 3D preview (components/preview3d/FoldedBox.tsx): a slab one
    // thickness deep from its inside plane outwards (local -Y), lifted by its layer (local +Y).
    const layers = panelLayers(result.panels);
    const slab = (progress: number, id: string): [number, number] => {
        const node = (function find(ns: FoldNode[]): FoldNode | undefined {
            for (const n of ns) if (n.panel.id === id) return n;
            for (const n of ns) {
                const hit = find(n.children);
                if (hit) return hit;
            }
        })(tree)!;
        const m = panelMatrices(tree, progress).get(id)!;
        const lift =
            stackLift(node.panel, layers.get(id) ?? 0, layerFade(panelFoldProgress(node, progress), node.panel.stackFade)) * PARAMS.thickness;
        const ends = [lift - PARAMS.thickness, lift].map(
            (y) =>
                toWorld(panel(id).polygon[0])
                    .add(new Vector3(0, y, 0))
                    .applyMatrix4(m).y,
        );
        return [Math.min(...ends), Math.max(...ends)];
    };
    const below = (a: [number, number], b: [number, number]) => a[1] <= b[0] + 1e-6;

    it('stacks the boards in the 3D preview: cover, glue flap, pocket; closed, the back cover on top', () => {
        for (const side of ['left', 'right'] as const) {
            const cover = side === 'left' ? 'front-cover' : 'back-cover';
            for (const p of [0.3, 0.5]) expect(below(slab(p, cover), slab(p, `glue-${side}`)), `${side} glue at ${p}`).toBe(true);
            expect(below(slab(0.5, `glue-${side}`), slab(0.5, `pocket-${side}`)), `${side} pocket`).toBe(true);
        }
        // Closed, bottom to top: nothing shows through either cover.
        const order = ['front-cover', 'glue-left', 'pocket-left', 'pocket-right', 'glue-right', 'back-cover'];
        for (let i = 1; i < order.length; i++)
            expect(below(slab(1, order[i - 1]), slab(1, order[i])), `${order[i - 1]} under ${order[i]}`).toBe(true);
        // Flat, the sheet lies at one height (one board is let down at most).
        for (const p of result.panels) expect(slab(0, p.id)[1], p.id).toBeGreaterThanOrEqual(-PARAMS.thickness - 1e-6);
    });

    it('closes the back cover flat over the front, the pockets inside', () => {
        const back = heights(1, 'back-cover');
        expect(spread(back)).toBeLessThan(0.01);
        expect(Math.min(...back)).toBeGreaterThanOrEqual(-0.01);
        for (const id of ['pocket-left', 'pocket-right']) expect(spread(heights(1, id)), id).toBeLessThan(0.01);
    });
});

// Live 246060 SVG in mm, origin at the top left of the cuts. F+FC and H+HC
// form the two covers. FB1+FB2 and HB1+HB2 form the two pocket outlines.
const factory: BoxParams = { ...PARAMS, depth: 102, thickness: 0.42, flapSizes: { standard: true } };
const white300Cut = '30,304.8 0,296.761524227 0,210.838475773 30,202.8 30,0 487.2,0 487.2,202.8 517.2,210.838475773 517.2,296.761524227 487.2,304.8 486.78,305.22 486.892538661,406.8 286.350817628,406.8 259.132538661,305.22 259.02,304.8 258.18,304.8 258.067461339,305.22 230.849182372,406.8 30.307461339,406.8 30.42,305.22 30,304.8';

it('matches the 246060 White 300 Manufacture outline, spine and both 102 mm pockets', () => {
    const sheet = generateDieline(factory);
    expect(sheet.overallSize).toEqual({ width: 517.2, height: 406.8 });
    both(fromPath(sheet.cutPath), polyline(white300Cut), 0.001);
    both(sheet.creasePaths.flatMap(fromPath), PACDORA_CREASES.flatMap(polyline), 0.001);
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    expect(panel('back-cover').hinge!.a.x).toBe(258.6);
    expect(panel('pocket-left').hinge!.b.x).toBe(258.18);
    expect(panel('pocket-right').hinge!.a.x).toBe(259.02);
    expect(panel('glue-left').hinge!.a.y).toBe(202.8);
});

// Signed-in 246060 SVGs. Each row records the caliper, FC start, FB2 outer
// bottom X and the corresponding inside corner X in Manufacture millimetres.
const folderStocks = [
    ['white-210g', .27, 258.33, 30.197654, 230.999182],
    ['white-250g', .35, 258.25, 30.256218, 230.919182],
    ['white-300g', .42, 258.18, 30.307461, 230.849182],
    ['white-350g', .50, 258.10, 30.366025, 230.769182],
    ['white-400g', .55, 258.05, 30.402628, 230.719182],
    ['kraft-190g', .26, 258.34, 30.190333, 231.009182],
    ['kraft-250g', .33, 258.27, 30.241577, 230.939182],
    ['kraft-350g', .46, 258.14, 30.336743, 230.809182],
    ['art-200g', .20, 258.40, 30.146410, 231.069182],
    ['art-350g', .32, 258.28, 30.234256, 230.949182],
    ['corrugated-n', 1, 257.6, 30.732051, 230.269182],
    ['corrugated-f', 1, 257.6, 30.732051, 230.269182],
] as const;

it.for(folderStocks)('246060 %s pocket cuts and spine setbacks', ([stock, t, spine, outer, inner]) => {
    const fresh = catalogueMeasurement(PARAMS, 'presentation-folder')!.params;
    const library = stock === 'corrugated-n' ? .8 : stock === 'corrugated-f' ? .9 : t;
    const thickness = catalogueCaliper(fresh, stock, library)!;
    expect(thickness).toBe(t);
    const params = { ...fresh, thickness };
    expect(folderDetails(params).spineGap.value).toBe(t);
    const sheet = generateDieline(params);
    expect(sheet.overallSize).toEqual({ width: 517.2, height: 406.8 });
    for (const side of ['left', 'right']) {
        const panel = sheet.panels.find(p => p.id === 'pocket-' + side)!;
        for (const [x, y] of [[spine, 304.8], [30 + t, 304.8 + t], [outer, 406.8], [inner, 406.8]]) {
            const target = side === 'left' ? x : 517.2 - x;
            expect(panel.polygon.some(p => Math.hypot(p.x - target, p.y - y) < .00051)).toBe(true);
        }
    }
});

it('keeps 246060 manual nicks and the unmarked archived folder independent', () => {
    expect(folderDetails(PARAMS).spineGap.value).toBe(.42);
    expect(folderDetails({ ...factory, flapSizes: {standard: true, spineGap: .83} }).spineGap.value).toBe(.83);
    expect(catalogueCaliper(PARAMS, 'corrugated-f', .9)).toBe(.9);
});
