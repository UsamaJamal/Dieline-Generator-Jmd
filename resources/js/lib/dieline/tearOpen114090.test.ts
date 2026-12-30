import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import reference from './reference/tear-open-114090.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups } from './flaps';
import { generateDieline } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 114090, Manufacture 150.6 × 100.6 × 20.1 mm in 0.5 mm board. The reference is Hassan's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'tear-open', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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

/** The reference's curves in lines short enough to compare by a hundredth of a millimetre. */
const fine = (d: string) => {
    let at = [0, 0];
    return d.replace(/([MLC])([^MLC]*)/g, (all: string, kind: string, rest: string) => {
        const n = rest.trim().split(/\s+/).map(Number);
        const from = at;
        at = n.slice(-2);
        if (kind !== 'C') return all;
        return Array.from({ length: 48 }, (_, k) => {
            const t = (k + 1) / 48, u = 1 - t;
            return 'L' + [0, 1].map((i) => u ** 3 * from[i] + 3 * u * u * t * n[i] + 3 * u * t * t * n[2 + i] + t ** 3 * n[4 + i]).join(' ');
        }).join('');
    });
};

const REFERENCE = {
    cut: closed(reference.cut.map(fine)),
    crease: reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]),
    bleed: closed(reference.bleed.map(fine)),
};

/** Read from Pacdora's own drawing at the default size, 2026-12-28: board, sheet width, cut and crease length, bleed. */
const BOARDS: [string, number, number, number, number, number][] = [
    ['white-210g', 0.27, 479.54, 1464.824, 1147.41, 3],
    ['white-250g', 0.35, 479.7, 1463.409, 1148.67, 3],
    ['white-350g', 0.5, 480, 1460.758, 1151.03, 3],
    ['white-400g', 0.55, 480.1, 1459.875, 1151.816, 3],
    ['corrugated-n', 1, 481, 1455.92, 1154.606, 5],
    ['corrugated-f', 1.2, 481, 1455.92, 1154.606, 5],
    ['corrugated-custom', 1.5, 481, 1455.92, 1154.606, 5],
];

describe('tuck end box variations tear open vs Pacdora 114090', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra. The bleed is 0.2 mm off in the corners between the quarter rounds and the outer lid.
    it.each([['cut', 0.04], ['crease', 0.01], ['bleed', 0.21]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, width, cut, crease, margin) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect.soft(r.overallSize.width).toBeCloseTo(width, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(166.8, 2);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.02);
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(0.1);
        const x = closed([r.bleedPath]).flat().map((p) => p.x);
        expect.soft(Math.max(...x) - Math.min(...x), 'bleed').toBeCloseTo(width + 2 * margin, 1);
    });

    it('gives the inner and outer size of the Info panel', () => {
        const sizes = (thickness: number) => { const s = generateDieline(box({ thickness })).sizes!; return [Object.values(s.inner!), Object.values(s.outer!)]; };
        expect(sizes(0.27)).toEqual([[150.3, 100.3, 20.07], [150.84, 100.84, 20.88]]);
        expect(sizes(0.35)).toEqual([[150.2, 100.2, 20.05], [150.9, 100.9, 21.1]]);
        expect(sizes(0.5)).toEqual([[150, 100, 20], [151, 101, 21.5]]);
        expect(sizes(0.55)).toEqual([[149.9, 99.9, 19.95], [151, 101, 21.6]]);
        expect(sizes(1)).toEqual([[149.6, 99.6, 20.1], [151.6, 101.6, 23.1]]);
        expect(sizes(1.2)).toEqual([[149.6, 99.6, 20.1], [152, 102, 23.5]]);
        expect(sizes(1.5)).toEqual([[148.6, 98.6, 19.1], [151.6, 101.6, 23.1]]);
    });

    it('has no Details panel', () => {
        expect(flapGroups(box())).toEqual([]);
    });

    it('offers the materials Pacdora does, at every size', () => {
        for (const p of [box(), box({ length: 400, width: 300, depth: 80 }), box({ length: 60, width: 40, depth: 20 })]) {
            for (const slug of ['kraft-120g', 'corrugated-e', 'corrugated-b', 'corrugated-a']) expect(boxStock(p, slug), slug).toBe('greyed');
            for (const slug of ['white-400g', 'white-custom', 'kraft-190g', 'kraft-custom', 'art-200g', 'art-custom', 'corrugated-n', 'corrugated-f', 'corrugated-custom']) expect(boxStock(p, slug), slug).toBe('on');
        }
        expect(['corrugated-n', 'corrugated-f', 'corrugated-custom'].map((slug) => catalogueCaliper(box(), slug))).toEqual([1, 1, 1]);
        expect(editorCatalogueMeasurement(box(), 'tuck-end-box-variations-tear-open')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    // Read on Pacdora 2026-12-28 with its tab in front; in a tab behind another it leaves these arrows out.
    it('marks the overall size round the sheet, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = (p: BoxParams) => buildOverallDimensionSpecs(generateDieline(p));
        expect(specs(box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([480, 166.8]);
    });

    it('marks length and width on the base and height on the wall above it', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box({ length: 150, width: 120 })).length).toBe(3);
        expect(pickBasicDimensions(result, 'outside', box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([150.6, 100.6, 20.1]);
    });

    it('stays whole at other box sizes ', () => {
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
        for (const [length, width, depth] of [[60, 40, 20], [80, 60, 60], [350, 200, 150], [160, 160, 30], [400, 60, 40]]) for (const thickness of [0.2, 0.5, 1.5]) whole(box({ length, width, depth, thickness }), `${length} ${width} ${depth} ${thickness}`);
    });

    it('folds as one sheet', () => {
        for (const p of [0, 0.3, 0.7, 1]) expect(buildAssembly('tear-open', result, p, 0.5)).toHaveLength(1);
    });
});
