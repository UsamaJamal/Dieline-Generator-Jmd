import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import reference from './reference/front-open-105110.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups } from './flaps';
import { generateDieline } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 105110, Manufacture 120.6 × 80.6 × 161.1 mm in 0.5 mm board. The reference is Hassan's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'front-open', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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
        const n = rest.replace('Z', '').trim().split(/\s+/).map(Number);
        const from = at;
        at = n.slice(-2);
        if (kind !== 'C') return all;
        return Array.from({ length: 48 }, (_, k) => {
            const t = (k + 1) / 48, u = 1 - t;
            return 'L' + [0, 1].map((i) => u ** 3 * from[i] + 3 * u * u * t * n[i] + 3 * u * t * t * n[2 + i] + t ** 3 * n[4 + i]).join(' ');
        }).join('') + (rest.includes('Z') ? 'Z' : '');
    });
};

/** The .ai starts 0.26 mm left of its drawing (a curve's handle): put on our sheet's origin. */
const shift = (() => { const p = closed(reference.cut.map(fine)).flat(); return { x: Math.min(...p.map((q) => q.x)), y: Math.min(...p.map((q) => q.y)) }; })();
const moved = (drawn: Line[]) => drawn.map((l) => l.map((p) => ({ x: p.x - shift.x, y: p.y - shift.y })));
const REFERENCE = {
    cut: moved(closed(reference.cut.map(fine))),
    crease: moved(reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }])),
    bleed: moved(closed(reference.bleed.map(fine))),
};

/** Read from Pacdora's own drawing, 2026-12-29: size, board, thickness, sheet, cut and crease length. */
const BOARDS: [number[], string, number, number[], number, number][] = [
    [[120.6, 80.6, 161.1], 'white-210g', 0.27, [435.441, 314.942], 1842.73, 1421.781],
    [[120.6, 80.6, 161.1], 'white-250g', 0.35, [435.274, 314.923], 1842.89, 1421.556],
    [[120.6, 80.6, 161.1], 'white-300g', 0.42, [435.128, 314.907], 1843.124, 1421.346],
    [[120.6, 80.6, 161.1], 'white-400g', 0.55, [434.856, 314.876], 1842.851, 1420.54],
    [[120.6, 80.6, 161.1], 'corrugated-n', 1, [433.416, 314.772], 1842.635, 1417.91],
    [[120.6, 80.6, 161.1], 'corrugated-f', 1.2, [432.998, 314.726], 1842.904, 1417.196],
    [[120.6, 80.6, 161.1], 'corrugated-e', 1.5, [432.371, 314.658], 1843.532, 1413.528],
    [[120.6, 80.6, 161.1], 'corrugated-b', 3, [431.402, 314.124], 1846.1, 1402.505],
    [[120.6, 80.6, 161.1], 'kraft-190g', 0.26, [435.462, 314.945], 1842.745, 1421.797],
    [[120.6, 80.6, 161.1], 'kraft-350g', 0.46, [435.044, 314.898], 1843.205, 1421.183],
    [[120.6, 80.6, 161.1], 'art-200g', 0.2, [435.588, 314.959], 1842.596, 1421.992],
    [[300, 150, 300], 'corrugated-c', 4, [990.189, 569.473], 3672.228, 2820.375],
    [[300, 150, 300], 'corrugated-be', 4, [990.189, 569.473], 3672.228, 2820.375],
    [[300, 150, 300], 'corrugated-a', 5, [987.532, 569.009], 3672.012, 2811.763],
    [[200, 100, 200], 'corrugated-c', 4, [640.905, 392.951], 2484.756, 1901.731],
];

describe('tuck end boxes front open vs Pacdora 105110', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.07], ['crease', 0.01], ['bleed', 0.2]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('at %j mm in %s (%d mm): the board changes the sheet as on Pacdora', ([length, width, depth], stock, thickness, sheet, cut, crease) => {
        const p = box({ length, width, depth, thickness });
        expect(boxStock(p, stock)).toBe('on');
        expect.soft(catalogueCaliper(p, stock) ?? thickness).toBeCloseTo(thickness, 2);
        const r = generateDieline(p);
        const corrugated = thickness > 0.8;
        expect.soft(Math.abs(r.overallSize.width - sheet[0]), 'sheet width').toBeLessThan(thickness > 3 ? 0.15 : 0.02);
        expect.soft(Math.abs(r.overallSize.height - sheet[1]), 'sheet height').toBeLessThan(thickness > 3 ? 0.25 : corrugated ? 0.1 : 0.02);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.02);
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(thickness > 3 ? 2.1 : corrugated ? 0.75 : 0.1);
        const x = closed([r.bleedPath]).flat().map((q) => q.x);
        expect.soft(Math.max(...x) - Math.min(...x) - sheet[0], 'bleed').toBeGreaterThan(corrugated ? 9.9 : 5.9);
    });

    it('gives the inner and outer size of the Info panel', () => {
        const sizes = (p: Partial<BoxParams>) => { const s = generateDieline(box(p)).sizes!; return [Object.values(s.inner!), Object.values(s.outer!)]; };
        expect(sizes({})).toEqual([[120, 80, 160], [121, 81, 162]]);
        expect(sizes({ thickness: 0.27 })).toEqual([[120.3, 80.3, 160.53], [120.84, 80.84, 161.61]]);
        expect(sizes({ thickness: 1.5 })).toEqual([[118.6, 78.6, 157.6], [121.6, 81.6, 163.6]]);
        expect(sizes({ thickness: 3 })).toEqual([[116.6, 76.6, 155.1], [122.6, 82.6, 167.1]]);
        const large = { length: 300, width: 150, depth: 300 };
        expect(sizes({ ...large, thickness: 4 })).toEqual([[295, 145, 292.5], [303, 153, 308.5]]);
        expect(sizes({ ...large, thickness: 5 })).toEqual([[294, 144, 291], [304, 154, 311]]);
    });

    it('has no Details panel', () => {
        expect(flapGroups(box())).toEqual([]);
    });

    it.each([
        [[120.6, 80.6, 161.1], 'nfeb'], [[120.6, 30, 161.1], 'nfeb'], [[100, 50, 100], 'nfeb'], [[61, 60, 100], 'nfeb'], [[155, 100, 150], 'nfeb'], [[300, 30, 300], 'nfeb'],
        [[165, 100, 150], 'nfeb c be'], [[200, 100, 200], 'nfeb c be'], [[205, 150, 200], 'nfeb c be'], [[200, 50, 200], 'nfeb c be'], [[200, 40, 200], 'nfeb c be'], [[200, 35, 200], 'nfeb c be'],
        [[300, 60, 200], 'nfeb c be'], [[300, 90, 200], 'nfeb c be'], [[300, 110, 200], 'nfeb c be'],
        [[300, 120, 200], 'nfeb c be a'], [[300, 130, 200], 'nfeb c be a'], [[300, 150, 300], 'nfeb c be a'], [[215, 150, 200], 'nfeb c be a'], [[210.01, 100, 200], 'nfeb c be a'],
        [[60, 60, 120], 'nf'], [[40, 40, 120], ''], [[30, 30, 100], ''],
    ])('offers the flutes Pacdora does at %j mm', ([length, width, depth], open) => {
        const p = box({ length, width, depth });
        const on = ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc'].filter((slug) => boxStock(p, `corrugated-${slug}`) === 'on');
        const want = open.split(' ').flatMap((part, i) => (i ? [part] : [...part]));
        expect(on).toEqual(want);
        expect(boxStock(p, 'white-400g')).toBe(want.length ? 'on' : 'greyed');
        expect(boxStock(p, 'kraft-120g')).toBe('greyed');
        for (const slug of ['white-350g', 'kraft-190g', 'art-200g']) expect(boxStock(p, slug), slug).toBe('on');
    });

    it('starts in 350 g white on the Manufacture size', () => {
        expect(editorCatalogueMeasurement(box(), 'custom-dimensions-tuck-end-boxes-front-open')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks length, width and height, and no overall size, as Pacdora does', () => {
        expect(hasOverallSize(box())).toBe(false);
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([120.6, 80.6, 161.1]);
    });

    it('stays whole at other box sizes', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        for (const [length, width, depth] of [[60, 20, 40], [20, 20, 20], [400, 100, 400], [120, 120, 60], [300, 40, 100], [60, 120, 300], [40, 40, 400]]) for (const thickness of [0.2, 0.5, 1.5]) {
            const name = `${length} ${width} ${depth} ${thickness}`;
            const r = generateDieline(box({ length, width, depth, thickness }));
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, name).not.toMatch(/NaN|Infinity/);
            for (const q of r.panels) {
                const area = Math.abs(q.polygon.reduce((sum, a, i) => { const b = q.polygon[(i + 1) % q.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${q.id} ${name}`).toBeGreaterThan(1);
            }
        }
    });

    it.each([[120.6, 80.6, 161.1], [120.6, 80.6, 60], [120, 120, 280], [250, 60, 200]])('shuts flat on its slanting top at %d × %d × %d mm', (length, width, depth) => {
        const r = generateDieline(box({ length, width, depth }));
        for (const p of [0, 0.3, 0.7, 1]) expect(buildAssembly('front-open', r, p, 0.5)).toHaveLength(1);
        const at = panelMatrices(buildFoldTree(r.panels), 1);
        const put = (id: string, q: Pt) => toWorld(q).applyMatrix4(at.get(id)!);
        const top = (id: string) => r.panels.find((p) => p.id === id)!;
        // Every point of the lid lies over the walls' top edges: the front's two upper corners meet the lid's far side.
        const lid = top('top-lid');
        const front = top('front');
        const [high, low] = [...front.polygon].sort((a, b) => a.y - b.y).slice(0, 2).sort((a, b) => a.x - b.x);
        const corners = [...lid.polygon].filter((q) => !lid.polygon.some((o) => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 0.01));
        for (const q of [high, low]) {
            const point = put('front', q);
            const near = Math.min(...corners.map((c) => put('top-lid', c).distanceTo(point)));
            expect(near).toBeLessThan(0.75);
        }
        // Both dust flaps lie in the lid's plane.
        const [a, b, c] = lid.polygon.length ? [lid.hinge!.a, lid.hinge!.b, lid.polygon.reduce((x, y) => (y.y < x.y ? y : x))].map((q) => put('top-lid', q)) : [];
        const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        for (const id of ['top-dust-1', 'top-dust-2']) for (const q of top(id).polygon) expect(Math.abs(put(id, q).sub(a).dot(normal)), id).toBeLessThan(0.75);
    });
});
