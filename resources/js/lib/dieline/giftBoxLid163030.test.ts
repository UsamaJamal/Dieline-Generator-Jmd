import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { boxStock } from '../three/boxStock';
import reference from './reference/gift-box-lid-163030.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 163030, Manufacture 100.6 × 100.6 × 100.6 mm in 0.5 mm board. The reference is Hassan's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'platform-lid-base', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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
    return d.replace(/([MLCZ])([^MLCZ]*)/g, (all: string, kind: string, rest: string) => {
        if (kind === 'Z') return all;
        const n = rest.trim().split(/[\s,]+/).map(Number);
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
    // Two of its creases are dots without length.
    crease: lines(reference.crease).filter((l) => total([l]) > 0.01),
    bleed: closed(reference.bleed.map(fine)),
};

/** Read from Pacdora's own drawing at the default size, 2026-12-28: board, sheet width and height, cut and crease length, bleed. */
const BOARDS: [string, number, number, number, number, number, number][] = [
    ['kraft-120g', 0.14, 759.7, 501.1, 3559.028, 3314.2, 3],
    ['white-210g', 0.27, 759.7, 500.92, 3555.351, 3309.56, 3],
    ['white-350g', 0.5, 759.7, 500, 3549.087, 3306.8, 3],
    ['white-400g', 0.55, 759.7, 499.8, 3547.724, 3306.2, 3],
    ['corrugated-n', 1, 765.2, 498, 4289.596, 2718.2, 5],
    ['corrugated-f', 1.2, 765.2, 497.2, 4284.548, 2715.8, 5],
    ['corrugated-e', 1.5, 765.2, 496, 4276.087, 2710.2, 5],
];

describe('gift box with lid vs Pacdora 163030', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra. The big rounds of the corners are drawn in short straight lines.
    it.each([['cut', 0.1], ['crease', 0.01], ['bleed', 0.25]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, width, height, cut, crease, margin) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect.soft(r.overallSize.width).toBeCloseTo(width, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(height, 2);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.02);
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(1);
        const x = closed([r.bleedPath]).flat().map((p) => p.x);
        expect.soft(Math.max(...x) - Math.min(...x), 'bleed').toBeCloseTo(width + 2 * margin, 1);
    });

    it('gives the inner and outer size of the Info panel', () => {
        const s = generateDieline(box()).sizes!;
        expect([Object.values(s.inner!), Object.values(s.outer!)]).toEqual([[100, 100, 100], [106, 106, 102]]);
    });

    it('offers the materials Pacdora does, at every size', () => {
        for (const p of [box(), box({ length: 61, width: 60, depth: 60 }), box({ width: 60, depth: 120 }), box({ length: 60, width: 60, depth: 60 })]) {
            for (const slug of ['corrugated-b', 'corrugated-c', 'corrugated-a']) expect(boxStock(p, slug), slug).toBe('greyed');
            for (const slug of ['white-400g', 'white-custom', 'kraft-120g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-custom', 'corrugated-n', 'corrugated-f', 'corrugated-custom']) expect(boxStock(p, slug), slug).toBe('on');
            expect(boxStock(p, 'corrugated-e')).toBe(p.length > 60 ? 'on' : 'greyed');
        }
        expect(['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom'].map((slug) => catalogueCaliper(box(), slug))).toEqual([1, 1.2, 1.5, 1.5]);
        expect(editorCatalogueMeasurement(box(), 'gift-box-with-lid')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    // Read on Pacdora 2026-12-28 with its tab in front; in a tab behind another it leaves these arrows out.
    it('marks the overall size of both pieces, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = (p: BoxParams) => buildOverallDimensionSpecs(generateDieline(p));
        expect(specs(box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([301.8, 500, 437.9, 213.2]);
    });

    it('marks length and width on the floor and height on the back wall', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box({ length: 150, width: 120 })).length).toBe(3);
        expect(pickBasicDimensions(result, 'outside', box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([100.6, 100.6, 100.6]);
    });

    it('stays whole at other box sizes', () => {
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
        for (const [length, width, depth] of [[50, 40, 30], [300, 200, 150], [300, 50, 50], [200, 200, 40]]) for (const thickness of [0.2, 0.5, 1.5]) whole(box({ length, width, depth, thickness }), `${length} ${width} ${depth} ${thickness}`);
    });

    it('ends with the lid over the box, its top on the rim and a strip of the box below it', () => {
        for (const p of [0, 0.3, 0.7, 1]) expect(buildAssembly('platform-lid-base', result, p, 0.5).map((piece) => piece.key)).toEqual(['base', 'lid']);
        const spans = buildAssembly('platform-lid-base', result, 1, 0.5).map((piece) => {
            const b = foldedBounds(piece.result.panels, 1, piece.orientation);
            return [b.min.y + piece.position[1], b.max.y + piece.position[1], b.max.x - b.min.x, b.max.z - b.min.z];
        });
        const [[floor, rim], [foot, top, length, width]] = spans;
        expect(top - rim).toBeGreaterThan(0);
        expect(top - rim).toBeLessThan(2);
        expect(foot - floor).toBeGreaterThan(8);
        expect([length, width].map(Math.round)).toEqual([106, 106]);
    });
});
