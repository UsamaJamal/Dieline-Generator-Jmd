import { describe, expect, it } from 'vitest';
import type { BoxParams, BoxStyle, DielineResult } from '../../types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds, foldShape } from '../three/foldShape';
import { buildFoldTree, styleOrientation } from '../three/foldTree';
import { area, distance, extractPart, generateDieline, mergeSegments, signedArea, STYLE_OPTIONS, union, validateParams, type Segment } from './index';
import { gableRise } from './styles/handle';

/** Same defaults as the products added in database/migrations/*_add_more_box_styles.php. */
const P = (style: BoxStyle, length: number, width: number, depth: number, thickness: number, extra: Partial<BoxParams> = {}): BoxParams => ({
    style,
    length,
    width,
    depth,
    thickness,
    unit: 'mm',
    construction: style === 'rsc' ? 'corrugated' : 'folding',
    ...extra,
});

type Case = {
    params: BoxParams;
    /** Expected folded outside size [x, height, z] (any order for x/z), or null to skip. */
    size: ((p: BoxParams) => [number, number, number]) | null;
};

const box = (p: BoxParams): [number, number, number] => [p.length, p.depth, p.width];

const SINGLE: Record<string, Case> = {
    rsc: { params: P('rsc', 300, 200, 150, 3), size: box },
    'rsc-hsc': { params: P('rsc', 300, 200, 150, 3, { options: { flaps: 'hsc' } }), size: box },
    'rsc-fol': { params: P('rsc', 300, 200, 150, 3, { options: { flaps: 'fol' } }), size: box },
    'self-lock-tray': { params: P('self-lock-tray', 200, 150, 50, 0.5), size: box },
    'hinged-lid-tray': { params: P('hinged-lid-tray', 200, 200, 100, 0.5, { options: { window: true } }), size: box },
    gable: {
        params: P('gable', 120, 80, 120, 0.4),
        size: (p) => [p.length, p.depth + gableRise(p.width) + Math.max(20, p.width / 2), p.width],
    },
    'carry-handle': { params: P('carry-handle', 203, 150, 52, 0.4), size: (p) => [p.length, p.depth + Math.max(20, p.width / 2), p.width] },
    'flip-top': { params: P('flip-top', 150, 100, 60, 0.5), size: box },
    // The inner walls' lock tabs reach about 1.5 mm down through the base slots, as on Pacdora's.
    display: { params: P('display', 250, 150, 120, 0.5), size: (p) => [p.length, p.depth + 1.4, p.width] },
    pillow: { params: P('pillow', 160, 100, 40, 0.35), size: null },
    'shopping-bag': { params: P('shopping-bag', 260, 120, 320, 0.2), size: box },
    // Its walls lean out, so its own test measures it (popcornPacdora.test.ts).
    popcorn: { params: P('popcorn', 64, 64, 106, 0.5), size: null },
    // A regular hexagon: length is the side; point to point it is twice that, across the flats side × √3.
    hexagon: {
        params: P('polygon', 58, 58, 120, 0.4, { options: { sides: 6, window: true } }),
        size: (p) => [2 * p.length, p.depth, p.length * Math.sqrt(3)],
    },
    // A regular octagon: length is the side; across the flats it is side × (1 + √2).
    octagon: {
        params: P('polygon', 42, 42, 80, 0.4, { options: { sides: 8 } }),
        size: (p) => [p.length * (1 + Math.SQRT2), p.depth, p.length * (1 + Math.SQRT2)],
    },
    envelope: { params: P('envelope', 220, 110, 20, 0.15, { options: { window: true } }), size: (p) => [p.length, 0, p.width] },
    folder: { params: P('folder', 230, 310, 100, 0.35), size: (p) => [p.length, 0, p.width] },
    insert: { params: P('insert', 180, 120, 30, 0.5, { options: { holes: { rows: 2, cols: 3, shape: 'round' } } }), size: box },
};

function pathToSegments(d: string): Segment[] {
    const segs: Segment[] = [];
    for (const sub of d.split('M').filter((s) => s.trim())) {
        const closed = sub.includes('Z');
        const nums = sub.replace(/[LZ]/g, ' ').trim().split(/\s+/).map(Number);
        const pts = [];
        for (let i = 0; i < nums.length; i += 2) pts.push({ x: nums[i], y: nums[i + 1] });
        if (closed) pts.push(pts[0]);
        for (let i = 0; i < pts.length - 1; i++) segs.push({ a: pts[i], b: pts[i + 1] });
    }
    return segs;
}

const length = (segs: Segment[]) => segs.reduce((s, x) => s + distance(x.a, x.b), 0);

function expectSoundSheet(result: DielineResult, roots = 1) {
    const ids = new Set(result.panels.map((p) => p.id));
    expect(ids.size).toBe(result.panels.length);
    expect(result.panels.filter((p) => !p.parentId)).toHaveLength(roots);
    for (const p of result.panels) {
        if (p.parentId) {
            expect(ids.has(p.parentId), p.id).toBe(true);
            expect(p.hinge, p.id).toBeDefined();
        }
    }
    const trees = buildFoldTree(result.panels);
    const count = (n: (typeof trees)[number]): number => 1 + n.children.reduce((s, c) => s + count(c), 0);
    expect(trees.reduce((s, t) => s + count(t), 0)).toBe(result.panels.length);

    // Panels never overlap on the sheet. A gap the panels close round (a slot across a crease,
    // half in each panel) comes back from the union as a hole, wound the other way.
    const total = result.panels.reduce((s, p) => s + area(p.polygon), 0);
    const merged = Math.abs(union(result.panels.map((p) => p.polygon)).reduce((s, p) => s + signedArea(p), 0));
    expect(merged).toBeCloseTo(total, 0);

    // Never cut along a fold (a perforated stretch is cut in dashes on purpose, and a lock slot
    // may sit on a crease: the crease stops at it).
    const holeEdges = result.panels.flatMap((p) => (p.holes ?? []).flatMap((h) => h.map((a, i) => ({ a, b: h[(i + 1) % h.length] }))));
    const cuts = mergeSegments(pathToSegments(result.cutPath), [...result.panels.flatMap((p) => p.perforations ?? []), ...holeEdges]);
    for (const p of result.panels) {
        if (!p.hinge) continue;
        expect(length(mergeSegments(cuts, [p.hinge])), p.id).toBeCloseTo(length(mergeSegments(cuts)), 3);
    }

    // Holes sit inside their panel.
    for (const p of result.panels) {
        for (const hole of p.holes ?? []) {
            const merged = union([p.polygon, hole]).reduce((s, q) => s + area(q), 0);
            expect(merged, `${p.id} hole`).toBeCloseTo(area(p.polygon), 0);
        }
    }
}

function expectSize(result: DielineResult, params: BoxParams, wanted: [number, number, number], tolerance: number) {
    const b = foldedBounds(result.panels, 1, styleOrientation(params.style));
    const got = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
    const heightTol = result.foldPlane === 'center' ? 4 * params.thickness + 3 : tolerance;
    const flatTol = result.foldPlane === 'center' ? 3 * params.thickness + 0.5 : tolerance;
    expect(got[1], 'height').toBeGreaterThanOrEqual(wanted[1] - 0.01);
    expect(got[1], 'height').toBeLessThanOrEqual(wanted[1] + heightTol);
    const flat = [got[0], got[2]].sort((a, c) => a - c);
    const want = [wanted[0], wanted[2]].sort((a, c) => a - c);
    flat.forEach((s, i) => {
        expect(s).toBeGreaterThanOrEqual(want[i] - 0.01);
        expect(s).toBeLessThanOrEqual(want[i] + flatTol);
    });
}

describe.each(Object.keys(SINGLE))('%s', (name) => {
    const { params, size } = SINGLE[name];
    const result = generateDieline(params);

    it('is a sound sheet: one root, no overlaps, no cut on a fold, holes inside panels', () => {
        expectSoundSheet(result);
    });

    it.runIf(size)('folds into a box of the requested size', () => {
        expectSize(result, params, size!(params), 2 * params.thickness + 0.01);
    });

    it('matches the snapshot', () => {
        expect(result).toMatchSnapshot();
    });
});

describe('pillow box', () => {
    const params = SINGLE.pillow.params;
    const result = generateDieline(params);
    const [piece] = buildAssembly('pillow', result, 1, params.thickness);
    const body = result.panels.filter((p) => /^(back|front)-[lr]$/.test(p.id));

    it('bows into a lens as deep as asked, resting on the middle of its back face', () => {
        const b = foldedBounds(body, 1, piece.orientation);
        expect(b.max.y - b.min.y).toBeCloseTo(params.depth, 0);
        expect(result.creasePaths.length).toBeGreaterThan(30); // curved end creases
    });

    it('closes its ends inwards: every end flap ends up within the box, none sticks out', () => {
        const flaps = result.panels.filter((p) => p.hingePath);
        expect(flaps).toHaveLength(8);
        // Along the box's length (across the sheet: world X), where the flaps are and where the faces end.
        const reach = (ids: typeof result.panels, progress: number) => {
            const shape = foldShape(result.panels, progress);
            const x = ids.flatMap((p) => p.polygon.map((q) => shape.place(p.id, q).point.x));
            return { min: Math.min(...x), max: Math.max(...x) };
        };
        const faces = reach(body, 1);
        const shut = reach(flaps, 1);
        expect(shut.min).toBeGreaterThanOrEqual(faces.min - 0.5);
        expect(shut.max).toBeLessThanOrEqual(faces.max + 0.5);
        // Open, the same flaps carry on past the ends of the faces.
        expect(reach(flaps, 0).min).toBeLessThan(reach(body, 0).min - 1);
    });

    it('rejects a depth over half the width', () => {
        expect(validateParams({ ...params, depth: params.width * 0.6 })).toContain('For a pillow box the depth can be at most half the width.');
    });
});

describe.each([
    ['lid-base', P('lid-base', 200, 150, 80, 0.5, { options: { window: true } }), ['base', 'lid']],
    ['drawer', P('drawer', 150, 100, 50, 0.5), ['sleeve', 'drawer']],
] as const)('%s (two parts)', (_name, params, parts) => {
    const result = generateDieline(params);

    it('has both parts, each a sound sheet', () => {
        expect(result.parts).toEqual(parts);
        expectSoundSheet(result, 2);
        for (const part of parts) expectSoundSheet(extractPart(result, part));
    });

    it('the outer part folds to the requested size and the inner one fits inside', () => {
        const outer = extractPart(result, parts[0] === 'base' ? 'lid' : 'sleeve');
        const inner = extractPart(result, parts[0] === 'base' ? 'base' : 'drawer');
        const size = (r: DielineResult) => {
            const b = foldedBounds(r.panels, 1);
            return [b.max.x - b.min.x, b.max.z - b.min.z];
        };
        const [ox, oz] = size(outer);
        const [ix, iz] = size(inner);
        expect(ox).toBeGreaterThan(ix);
        expect(oz).toBeGreaterThanOrEqual(iz);
    });

    it('matches the snapshot', () => {
        expect(result).toMatchSnapshot();
    });
});

describe('tuck end options', () => {
    const combos: BoxParams[] = [];
    for (const style of ['reverse-tuck', 'straight-tuck'] as const) {
        for (const bottom of ['tuck', 'snap-lock', 'auto-lock'] as const) {
            for (const hangTab of [false, true]) {
                for (const window of [false, true]) {
                    combos.push(P(style, 100, 60, 140, 0.4, { options: { bottom, hangTab, window } }));
                }
            }
        }
    }

    it.each(combos.map((p) => [`${p.style} ${JSON.stringify(p.options)}`, p] as const))('%s', (_label, params) => {
        const result = generateDieline(params);
        expectSoundSheet(result);
        const tab = params.options?.hangTab ? Math.min(Math.max(params.depth * 0.3, 25), 50) : 0;
        expectSize(result, params, [params.length, params.depth + tab, params.width], 2 * params.thickness + 0.01);
        expect(!!result.panels.find((p) => p.id === 'front')?.holes?.length).toBe(!!params.options?.window);
        expect(!!result.panels.find((p) => p.id === 'back')?.holes?.length).toBe(!!params.options?.hangTab);
    });

    it('the bottom options work on the handle and flip top cartons too', () => {
        for (const style of ['gable', 'flip-top'] as const) {
            for (const bottom of ['tuck', 'snap-lock', 'auto-lock'] as const) {
                const result = generateDieline(P(style, 150, 90, 120, 0.4, { options: { bottom, window: true } }));
                expectSoundSheet(result);
            }
        }
    });

    it('every option a style lists changes its dieline', () => {
        const samples: Record<string, Partial<BoxParams['options']>> = {
            bottom: { bottom: 'auto-lock' },
            hangTab: { hangTab: true },
            window: { window: true },
            sides: { sides: 8 },
            flaps: { flaps: 'fol' },
            holes: { holes: { rows: 3, cols: 4, shape: 'square' } },
        };
        const base: Record<string, BoxParams> = Object.fromEntries(Object.values(SINGLE).map((c) => [c.params.style, { ...c.params, options: {} }]));
        base['reverse-tuck'] = P('reverse-tuck', 100, 60, 140, 0.4);
        base['straight-tuck'] = P('straight-tuck', 100, 60, 140, 0.4);
        base['lid-base'] = P('lid-base', 200, 150, 80, 0.5);
        base.drawer = P('drawer', 150, 100, 50, 0.5);
        // The seeded hexagon (the octagon case, last in SINGLE, would stand in for 'polygon').
        base.polygon = P('polygon', 58, 58, 120, 0.4);
        for (const [style, keys] of Object.entries(STYLE_OPTIONS)) {
            const params = base[style];
            expect(params, style).toBeDefined();
            const plain = generateDieline(params).cutPath;
            for (const key of keys!) {
                // The handle and flip top cartons already default to a lock bottom.
                const sample = key === 'bottom' && !style.includes('tuck') ? { bottom: 'tuck' as const } : samples[key];
                const changed = generateDieline({ ...params, options: sample }).cutPath;
                expect(changed, `${style} ${key}`).not.toBe(plain);
            }
        }
    });
});

describe('validation', () => {
    it('rejects an insert grid out of range', () => {
        expect(validateParams(P('insert', 180, 120, 30, 0.5, { options: { holes: { rows: 0, cols: 3, shape: 'round' } } }))).toHaveLength(1);
    });
});
