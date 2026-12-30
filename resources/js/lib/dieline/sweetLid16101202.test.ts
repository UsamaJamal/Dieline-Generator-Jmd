import { describe, expect, it } from 'vitest';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import reference from './reference/sweet-lid-16101202.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups, resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 16101202, Manufacture 300 × 200 × 50 mm in 0.5 mm board. The reference is Hassan's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'sweet-lid-base', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
});

type Line = Pt[];
const lines = (paths: string[]): Line[] => paths.flatMap((d) => svgPathToPolylines(d, { arcSegments: 64 })).map((l) => l.pts);
const closed = (paths: string[]): Line[] =>
    lines(paths.flatMap((d) => d.split(/(?=M)/))).map((l, i) => (paths.flatMap((d) => d.split(/(?=M)/))[i].includes('Z') ? [...l, l[0]] : l));

/** Points every `step` mm along lines. */
const walk = (drawn: Line[], step = 0.5): Pt[] =>
    drawn.flatMap((l) =>
        l.slice(1).flatMap((b, i) => {
            const a = l[i];
            const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
            return Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }));
        }),
    );
const toSegment = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
/** The furthest any point of `from` is from `to`. */
const furthest = (from: Line[], to: Line[]) => {
    const segments = to.flatMap((l) => l.slice(1).map((b, i) => [l[i], b] as const));
    let worst = { off: 0, at: { x: 0, y: 0 } };
    for (const p of walk(from)) {
        let near = Infinity;
        for (const [a, b] of segments) {
            if (Math.min(a.x, b.x) - p.x > near || p.x - Math.max(a.x, b.x) > near || Math.min(a.y, b.y) - p.y > near || p.y - Math.max(a.y, b.y) > near) continue;
            near = Math.min(near, toSegment(p, a, b));
        }
        if (near > worst.off) worst = { off: near, at: p };
    }
    return worst;
};
const total = (drawn: Line[]) => drawn.reduce((sum, l) => sum + l.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - l[i].x, b.y - l[i].y), 0), 0);

const REFERENCE = {
    cut: closed(reference.cut),
    crease: reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]),
    bleed: closed(reference.bleed),
};

/** Read from Pacdora's own drawing at the default size, 2026-12-28: board, sheet, cut and crease length. */
const BOARDS: [string, number, [number, number], number, number][] = [
    ['kraft-120g', 0.14, [1036.44, 419.72], 4122.147, 6404.161],
    ['art-200g', 0.2, [1036.2, 419.6], 4122.338, 6400.801],
    ['kraft-190g', 0.26, [1035.96, 419.48], 4122.529, 6397.441],
    ['white-210g', 0.27, [1035.92, 419.46], 4122.562, 6396.881],
    ['art-350g', 0.32, [1035.72, 419.36], 4122.719, 6394.081],
    ['kraft-250g', 0.33, [1035.68, 419.34], 4122.753, 6393.521],
    ['white-250g', 0.35, [1035.6, 419.3], 4122.816, 6392.401],
    ['white-300g', 0.42, [1035.32, 419.16], 4123.042, 6388.481],
    ['kraft-350g', 0.46, [1035.16, 419.08], 4123.168, 6386.241],
    ['white-350g', 0.5, [1035, 419], 4123.297, 6384.001],
];

describe('sweet box with lid vs Pacdora 16101202', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra. The reference's curves are read as short lines, up to 0.04 mm off.
    it.each([['cut', 0.04], ['crease', 0.01], ['bleed', 0.05]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, [w, h], cut, crease) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect.soft(r.overallSize.width).toBeCloseTo(w, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(h, 2);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.02);
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(0.1);
    });

    it('gives the inner and outer size of the Info panel', () => {
        const sizes = (thickness: number) => { const s = generateDieline(box({ thickness })).sizes!; return [Object.values(s.inner!), Object.values(s.outer!)]; };
        expect(sizes(0.5)).toEqual([[297.4, 198.4, 49.4], [300.4, 200.4, 50.4]]);
        expect(sizes(0.32)).toEqual([[298.32, 198.96, 49.6], [300.24, 200.24, 50.24]]);
        expect(sizes(0.27)).toEqual([[298.62, 199.16, 49.7], [300.24, 200.24, 50.24]]);
    });

    it('keeps the fold-in flaps of a narrow box in thin paper as on Pacdora', () => {
        const r = generateDieline(box({ width: 25, thickness: 0.2 }));
        expect([r.overallSize.width, r.overallSize.height].map((v) => Math.round(v * 100) / 100)).toEqual([1008.2, 238.6]);
        expect(Math.abs(total(closed([r.cutPath])) - 2892.659)).toBeLessThan(0.1);
    });

    it('lists the groups, codes and sizes of the Details panel', () => {
        const groups = (p: BoxParams) => flapGroups(p).map((g) => [g.label, g.size, ...g.more.flatMap((f) => [f.code, f.key])]);
        const values = (p: BoxParams) => flapGroups(p).map((g) => [g.size, ...g.more.map((f) => f.key)].map((key) => Math.round(resolveFlaps(p)[key] * 100) / 100));
        expect(groups(box()).map(([label, , ...rest]) => [label, ...rest.filter((_, i) => i % 2 === 0)])).toEqual([
            ['Tray inner flaps', 'WR'], ['Lid inner flaps', 'TWR'], ['Tray fold-in tuck flap length'], ['Lid fold-in tuck flap length'],
            ['Lid height'], ['Fold offset'], ['Part spacing'], ['Bleed'],
        ]);
        expect(values(box())).toEqual([[67, 7], [68, 5], [10], [20], [38], [0.5], [20], [3]]);
        expect(flapFields(box({ thickness: 0.27 })).foldOffset.value).toBe(0.27);
    });

    it('offers the papers Pacdora does and no flute', () => {
        for (const slug of ['white-400g', 'corrugated-n', 'corrugated-e', 'corrugated-a', 'corrugated-custom']) expect(boxStock(box(), slug), slug).toBe('greyed');
        for (const slug of ['white-custom', 'kraft-custom', 'art-custom']) expect(boxStock(box(), slug), slug).toBe('on');
        expect(editorCatalogueMeasurement(box(), 'sweet-box-with-lid')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks length and width on the base and height on the wall above it', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box({ length: 150, width: 120 })).length).toBe(3);
        expect(pickBasicDimensions(result, 'outside', box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([300, 200, 50]);
    });

    it('has a place on the drawing for every size of the Details panel', () => {
        const places = boxFlapPlaces(result, box(), 5, () => 4);
        const b = result.overallSize;
        for (const key of flapGroups(box()).flatMap((g) => [g.size, ...g.more.map((f) => f.key)])) {
            const place = places[key]?.();
            expect(place, key).toBeTruthy();
            expect(place!.at.x > -30 && place!.at.x < b.width + 30 && place!.at.y > -30 && place!.at.y < b.height + 30, key).toBe(true);
        }
    });

    it('stays whole at other box sizes and at the ends of every Details size', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        const whole = (p: BoxParams, name: string) => {
            const r = generateDieline(p);
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, name).not.toMatch(/NaN|Infinity/);
            for (const q of r.panels) {
                const area = Math.abs(q.polygon.reduce((sum, a, i) => { const b = q.polygon[(i + 1) % q.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${q.id} ${name}`).toBeGreaterThan(1);
            }
        };
        for (const [length, width, depth] of [[60, 40, 20], [80, 60, 60], [350, 200, 150], [160, 160, 30], [400, 60, 40]]) for (const thickness of [0.2, 0.5]) whole(box({ length, width, depth, thickness }), `${length} ${width} ${depth} ${thickness}`);
        for (const [key, f] of Object.entries(flapFields(box()))) for (const v of [f.min, f.max]) whole(box({ flapSizes: { [key]: v } }), `${key} ${v}`);
    });

    // Read on Pacdora 2026-12-28 with its tab in front; in a tab behind another it leaves these arrows out.
    it('marks the overall size round the sheet, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = (p: BoxParams) => buildOverallDimensionSpecs(generateDieline(p));
        expect(specs(box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([519, 419, 496, 396]);
        const tall = specs(box()).filter((d) => d.orientation === 'vertical');
        expect(tall.map((d) => (d.x1 < 0 ? 'left' : d.x1 > result.overallSize.width ? 'right' : 'between'))).toEqual(['left', 'right']);
    });

    it('closes the lid over the base', () => {
        for (const p of [0, 0.3, 0.7, 1]) expect(buildAssembly('sweet-lid-base', result, p, 0.5).map((piece) => piece.key)).toEqual(['base', 'lid']);
    });

});
