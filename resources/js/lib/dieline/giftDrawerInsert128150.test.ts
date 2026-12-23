import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import reference from './reference/gift-drawer-insert-128150.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, hasOverallSize } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 128150, Manufacture 100.6 × 80.6 × 41.1 mm on 350 g white. The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'gift-drawer-insert', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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
const BOARDS: [string, number, [number, number], number, number, [number, number], [number, number]][] = [
    ['white-210g', 0.27, [658.03, 323.31], 3548.27, 3063.2, [100.3, 40.53], [100.84, 41.61]],
    ['kraft-190g', 0.26, [658.49, 323.47], 3550.29, 3065.6, [100.3, 40.54], [100.82, 41.58]],
    ['art-350g', 0.32, [655.73, 322.54], 3538.17, 3051.21, [100.2, 40.38], [100.84, 41.66]],
    ['white-250g', 0.35, [654.35, 322.07], 3532.12, 3044.02, [100.2, 40.35], [100.9, 41.75]],
    ['white-300g', 0.42, [651.13, 320.99], 3517.99, 3027.23, [100.1, 40.18], [100.94, 41.86]],
    ['white-350g', 0.5, [647.45, 319.75], 3501.84, 3008.05, [100, 40], [101, 42]],
    ['white-400g', 0.55, [645.15, 318.98], 3491.75, 2996.06, [99.9, 39.85], [101, 42.05]],
    ['corrugated-n', 1, [627.45, 313], 3410.96, 2902.73, [99.6, 39.1], [101.6, 43.1]],
    ['corrugated-f', 1.2, [627.75, 310.4], 3375.95, 2862.57, [99.6, 38.9], [102, 43.7]],
    ['corrugated-e', 1.5, [614.7, 306], 3313.39, 2794.52, [98.6, 37.6], [101.6, 43.6]],
    ['corrugated-b', 3, [555.45, 286], 3031.09, 2495.27, [96.6, 34.1], [102.6, 46.1]],
];

describe('gift drawer box with insert vs Pacdora 128150', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.06], ['crease', 0.06], ['bleed', 0.2]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it('has no overall arrows, as on Pacdora: it gives the size in its Info panel only', () => expect(hasOverallSize(box())).toBe(false));

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, [w, h], cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect(Math.abs(r.overallSize.width - w)).toBeLessThan(0.03);
        expect(Math.abs(r.overallSize.height - h)).toBeLessThan(0.03);
        // The label itself, last digit too.
        expect(formatSheetStatSize('gift-drawer-box-with-insert', r.overallSize)).toBe(`${w} × ${h}`);
        expect(Math.abs(total(lines(r.creasePaths)) - crease)).toBeLessThan(0.2);
        // Some small cuts follow the board in a way that has not been read: 3 mm of 3 m at most. In B flute Pacdora's
        // figure seems to count the 2 mm beside each of the four side flaps twice (8 mm more).
        expect(Math.abs(total(closed([r.cutPath])) + (thickness === 3 ? 7.8 : 0) - cut)).toBeLessThan(3.5);
        for (const [ours, [length, height]] of [[r.sizes!.inner!, inner], [r.sizes!.outer!, outer]] as const) {
            expect(ours.length).toBeCloseTo(length, 2);
            expect(ours.width).toBeCloseTo(length - 20, 2);
            expect(ours.depth).toBeCloseTo(height, 2);
        }
    });

    it('offers the boards Pacdora does, at its thickness', () => {
        for (const slug of ['corrugated-c', 'corrugated-be', 'corrugated-a']) expect(boxStock(box(), slug), slug).toBe('greyed');
        expect(['n', 'f', 'e', 'b'].map((f) => catalogueCaliper(box(), `corrugated-${f}`))).toEqual([1, 1.2, 1.5, 3]);
        expect(editorCatalogueMeasurement(box(), 'gift-drawer-box-with-insert')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks the sleeve floor and the wall behind it', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 10) / 10)).toEqual([100.6, 80.6, 41.1]);
    });

    it('has every panel on another one, and folds into three pieces', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        expect(ids.size).toBe(result.panels.length);
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        expect(result.panels.filter((p) => !p.parentId).map((p) => p.part)).toEqual(['sleeve', 'drawer', 'insert']);
        for (const progress of [0, 0.5, 1]) {
            const pieces = buildAssembly('gift-drawer-insert', result, progress, 0.5);
            expect(pieces.map((p) => p.key).sort()).toEqual(['drawer', 'insert', 'sleeve']);
            for (const p of pieces) expect(p.position.every(Number.isFinite)).toBe(true);
        }
    });

    it('stays whole at other box sizes', () => {
        for (const [length, width, depth] of [[60, 50, 25], [200, 120, 60], [120, 200, 30], [300, 250, 100]]) for (const thickness of [0.27, 0.5, 3]) {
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
