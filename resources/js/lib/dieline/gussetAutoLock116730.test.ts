import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '@/types/design';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import { boxStock } from '../three/boxStock';
import reference from './reference/gusset-auto-lock-116730.json';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 116730, Manufacture 120.6 × 80.6 × 101.1 mm in 350 g white (0.5 mm). The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'gusset-auto-lock', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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

/** Pacdora's Info panel, read 2026-12-23 in Manufacture mode: L, W, H, board, sheet W × H, cut and crease length. */
const SIZES = [
    [120.6, 80.6, 101.1, 0.5, 417.9, 243.15, 1793.07, 1670.69],
    [200, 80.6, 101.1, 0.5, 579.7, 243.15, 2114.36, 2067.69],
    [200, 120, 101.1, 0.5, 664.5, 294.55, 2542.96, 2208.5],
    [200, 120, 150, 0.5, 664.5, 359.75, 2669.8, 2593.35],
];
/** The default size in Pacdora's other boards: board, sheet W × H, cut, crease, inner and outer size. */
const BOARDS: [string, number, number, number, number, number, number[], number[]][] = [
    ['art-200g', 0.2, 417.9, 240.9, 1787.68, 1671.29, [120.4, 80.4, 100.7], [120.8, 80.8, 101.5]],
    ['white-210g', 0.27, 417.9, 241.43, 1788.94, 1671.15, [120.3, 80.3, 100.53], [120.84, 80.84, 101.61]],
    ['white-250g', 0.35, 417.9, 242.02, 1790.38, 1670.99, [120.2, 80.2, 100.35], [120.9, 80.9, 101.75]],
    ['kraft-350g', 0.46, 417.9, 242.85, 1792.35, 1670.77, [120, 80, 100.04], [120.92, 80.92, 101.88]],
    ['white-350g', 0.5, 417.9, 243.15, 1793.07, 1670.69, [120, 80, 100], [121, 81, 102]],
    ['white-400g', 0.55, 417.9, 243.52, 1793.97, 1670.59, [119.9, 79.9, 99.85], [121, 81, 102.05]],
    ['corrugated-n', 1, 417.4, 246.9, 1801.08, 1666.64, [119.6, 79.6, 99.1], [121.6, 81.6, 103.1]],
    ['corrugated-f', 1.2, 417.4, 248.4, 1805.94, 1666.24, [119.6, 79.6, 98.9], [122, 82, 103.7]],
    ['corrugated-e', 1.5, 417.4, 250.65, 1813.47, 1662.74, [118.6, 78.6, 97.6], [121.6, 81.6, 103.6]],
    ['corrugated-b', 3, 417.4, 261.9, 1852.92, 1651.33, [116.6, 76.6, 94.1], [122.6, 82.6, 106.1]],
];

describe('auto lock box with rope holes vs Pacdora 116730', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.05], ['crease', 0.01]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    // Pacdora runs the bleed round the glue flap too; here no box's glue flap is printed, so it stops at the first wall.
    it('has the same bleed round the printed panels', () => {
        const walls = (from: Line[]) => from.flatMap((l) => l.slice(1).map((b, i) => [l[i], b])).filter(([a, b]) => Math.max(a.x, b.x) > 13.7);
        expect(furthest(walls(REFERENCE.bleed).filter(([a, b]) => Math.min(a.x, b.x) === 13 || Math.min(a.x, b.x) > 13.6), drawn.bleed).off).toBeLessThan(0.1);
        expect(furthest(walls(drawn.bleed).filter(([a, b]) => Math.min(a.x, b.x) > 13.7), REFERENCE.bleed).off).toBeLessThan(0.1);
    });

    it.each(SIZES)('%d × %d × %d in %d mm: sheet, cut and crease', (length, width, depth, thickness, w, h, cut, crease) => {
        const r = generateDieline(box({ length, width, depth, thickness }));
        expect(r.overallSize.width).toBeCloseTo(w, 2);
        expect(Math.abs(r.overallSize.height - h)).toBeLessThan(0.006);
        expect(Math.abs(total(closed([r.cutPath])) - cut)).toBeLessThan(0.6);
        expect(Math.abs(total(lines(r.creasePaths)) - crease)).toBeLessThan(0.05);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, w, h, cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect(r.overallSize.width).toBeCloseTo(w, 2);
        expect(Math.abs(r.overallSize.height - h)).toBeLessThan(0.006);
        expect(Math.abs(total(closed([r.cutPath])) - cut)).toBeLessThan(1.3);
        expect(Math.abs(total(lines(r.creasePaths)) - crease)).toBeLessThan(1.3);
        for (const [ours, theirs] of [[r.sizes!.inner!, inner], [r.sizes!.outer!, outer]] as const) {
            expect(Math.max(Math.abs(ours.length - theirs[0]), Math.abs(ours.width - theirs[1]), Math.abs(ours.depth - theirs[2]))).toBeLessThan(0.011);
        }
    });

    // The label itself, last digit too: in 0.27, 0.33, 0.35 and 0.55 mm the height falls exactly between two hundredths.
    it('writes the size as Pacdora does in every board', () => {
        const read: [number, string][] = [
            [0.2, '417.9 × 240.9'], [0.26, '417.9 × 241.35'], [0.27, '417.9 × 241.43'], [0.32, '417.9 × 241.8'], [0.33, '417.9 × 241.88'], [0.35, '417.9 × 242.02'], [0.42, '417.9 × 242.55'], [0.46, '417.9 × 242.85'],
            [0.5, '417.9 × 243.15'], [0.55, '417.9 × 243.52'], [1, '417.4 × 246.9'], [1.2, '417.4 × 248.4'], [1.5, '417.4 × 250.65'], [3, '417.4 × 261.9'],
        ];
        for (const [thickness, label] of read) expect(formatSheetStatSize('auto-lock-box-with-rope-holes', generateDieline(box({ thickness })).overallSize)).toBe(label);
    });

    it('greys the boards Pacdora greys', () => {
        for (const slug of ['kraft-120g', 'corrugated-c', 'corrugated-be']) expect(boxStock(box(), slug), slug).toBe('greyed');
    });

    it('opens on 350 g white in manufacture size, with its three arrows', () => {
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), 'auto-lock-box-with-rope-holes')?.material).toBe('white-350g');
        const values = pickBasicDimensions(result, 'outside', box()).map((d) => Math.round(d.valueMm * 100) / 100);
        expect(values.sort((a, b) => a - b)).toEqual([80.6, 101.1, 120.6]);
    });

    it('keeps sound panels at small, long and thick sizes', () => {
        for (const [length, width, depth, thickness] of [[60, 40, 60, 0.3], [300, 60, 80, 0.5], [90, 90, 200, 1.5], [250, 180, 220, 3]]) {
            const r = generateDieline(box({ length, width, depth, thickness }));
            const ids = r.panels.map((p) => p.id);
            expect(new Set(ids).size).toBe(ids.length);
            for (const p of r.panels) {
                expect(p.polygon.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)), p.id).toBe(true);
                if (p.parentId) expect(ids).toContain(p.parentId);
            }
        }
    });
});
