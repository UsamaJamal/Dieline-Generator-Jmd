import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { boxStock } from '../three/boxStock';
import reference from './reference/tuck-back-open-103090.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 103090, Manufacture 204 × 139 × 130 mm in 1.5 mm E-flute. The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'tuck-back-open', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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

/** The reference's Bézier curves as short lines: the parser's own eight per curve are up to 0.1 mm off. */
const fine = (d: string) => {
    let at = [0, 0];
    return d.replace(/([MLC])([^MLCZ]*)/g, (_, cmd: string, rest: string) => {
        const v = rest.match(/-?[\d.]+/g)!.map(Number);
        const from = at;
        at = v.slice(-2);
        if (cmd !== 'C') return `${cmd}${v.join(' ')}`;
        return Array.from({ length: 48 }, (_, k) => {
            const t = (k + 1) / 48, u = 1 - t;
            return 'L' + [0, 1].map((i) => u ** 3 * from[i] + 3 * u * u * t * v[i] + 3 * u * t * t * v[2 + i] + t ** 3 * v[4 + i]).join(' ');
        }).join('');
    });
};

const REFERENCE = {
    cut: closed(reference.cut.map(fine)),
    crease: reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]),
    bleed: closed(reference.bleed.map(fine)),
};

/** Pacdora's Info panel at the default size, read 2026-12-23: board, sheet, cut, crease, inner and outer length and height. */
const BOARDS: [string, number, [number, number], number, number, number, number][] = [
    ['white-210g', 0.27, [710.5, 391], 4169.57, 1902.72, 203.7, 204.24],
    ['white-350g', 0.5, [710.5, 391], 4168.41, 1902.72, 203.4, 204.4],
    ['white-400g', 0.55, [710.5, 391.15], 4169.68, 1905.68, 203.3, 204.4],
    ['corrugated-n', 1, [710, 391], 4166.78, 1903.72, 203, 205],
    ['corrugated-f', 1.2, [710, 391], 4167.51, 1905.72, 203, 205.4],
    ['corrugated-e', 1.5, [710, 390.5], 4167.34, 1900.15, 202, 205],
    ['corrugated-b', 3, [710, 389.5], 4164.72, 1888.33, 200, 206],
    ['corrugated-c', 4, [710, 389], 4162.57, 1882.96, 199, 207],
    ['corrugated-be', 4, [710, 389], 4162.57, 1882.96, 199, 207],
];

describe('tuck end box back open vs Pacdora 103090', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.06], ['crease', 0.06], ['bleed', 0.5]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, [w, h], cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect.soft(r.overallSize.width).toBeCloseTo(w, 1);
        expect.soft(r.overallSize.height).toBeCloseTo(h, 1);
        expect.soft(total(lines(r.creasePaths)) - crease, 'crease').toBeCloseTo(0, 0);
        // Pacdora counts the ends of the two slits beside the tongue twice (they are drawn twice in the .ai). What is left,
        // up to 2.5 mm of 4.2 m, is in small radii that have not been read.
        const twice = 2 * resolveFlaps(box({ thickness })).slotHeight;
        expect.soft(Math.abs(total(closed([r.cutPath])) + twice - cut), 'cut').toBeLessThan(2.5);
        expect.soft([r.sizes!.inner!.length, r.sizes!.inner!.width]).toEqual([inner, Math.round((inner - 65) * 100) / 100]);
        expect.soft([r.sizes!.outer!.length, r.sizes!.outer!.width]).toEqual([outer, Math.round((outer - 65) * 100) / 100]);
    });

    it('offers the boards Pacdora does, at its thickness', () => {
        expect(['n', 'f', 'e', 'b', 'c', 'be'].map((f) => catalogueCaliper(box(), `corrugated-${f}`))).toEqual([1, 1.2, 1.5, 3, 4, 4]);
        for (const slug of ['corrugated-a', 'kraft-120g']) expect(boxStock(box(), slug), slug).toBe('greyed');
        expect(editorCatalogueMeasurement(box(), 'tuck-end-boxes-back-open')?.material).toBe('corrugated-e');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks length on the back, width on the side and height on the front', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 10) / 10)).toEqual([204, 139, 130]);
    });

    it('stays whole at other box sizes', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        for (const [length, width, depth] of [[100, 70, 60], [350, 200, 150], [160, 160, 220], [250, 100, 80]]) for (const thickness of [0.27, 0.5, 3]) {
            const r = generateDieline(box({ length, width, depth, thickness }));
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, `${length} ${width} ${depth} ${thickness}`).not.toMatch(/NaN|Infinity/);
            // No panel turns over: every one keeps an area.
            for (const p of r.panels) {
                const area = Math.abs(p.polygon.reduce((sum, a, i) => { const b = p.polygon[(i + 1) % p.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${p.id} at ${length} ${width} ${depth} ${thickness}`).toBeGreaterThan(1);
            }
        }
    });
});
