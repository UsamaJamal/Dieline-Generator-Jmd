import { describe, expect, it } from 'vitest';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, FlapKey, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import reference from './reference/auto-lock-lid-161130.json';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups, resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 161130, Manufacture 80.6 × 80.6 × 160.8 mm in 350 g white (0.5 mm). The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'auto-lock-lid', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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
    [80.6, 80.6, 160.8, 0.5, 414.3, 526.58, 3036.84, 2710.19],
    [120, 80.6, 160.8, 0.5, 493.1, 526.58, 3401.23, 3104.19],
    [120, 100, 160.8, 0.5, 531.9, 561.68, 3672.88, 3321.62],
    [120, 100, 120, 0.5, 511.5, 476, 3395.44, 3076.82],
];
/** The default size in Pacdora's other boards: board, sheet W × H, cut, crease, inner and outer size. */
const BOARDS: [string, number, number, number, number, number, number[], number[]][] = [
    ['art-200g', 0.2, 414.6, 527.18, 3041.83, 2722.19, [80.4, 80.4, 160.5], [80.8, 80.8, 161.2]],
    ['white-250g', 0.35, 414.45, 526.88, 3039.22, 2716.19, [80.2, 80.2, 160.25], [80.9, 80.9, 161.45]],
    ['kraft-350g', 0.46, 414.34, 526.66, 3037.51, 2711.79, [80, 80, 160.04], [80.92, 80.92, 161.58]],
    ['white-350g', 0.5, 414.3, 526.58, 3036.84, 2710.19, [80, 80, 160], [81, 81, 161.7]],
    ['white-400g', 0.55, 414.25, 526.48, 3034.82, 2708.19, [79.9, 79.9, 159.9], [81, 81, 161.75]],
    ['corrugated-n', 1, 413.3, 525.58, 3025.28, 2689.19, [79.6, 79.6, 159.3], [81.6, 81.6, 162.8]],
    ['corrugated-f', 1.2, 413.3, 525.58, 3025.28, 2689.19, [79.6, 79.6, 159.3], [82, 82, 163.2]],
];

describe('box with lid and auto lock bottom vs Pacdora 161130', { timeout: 60_000 }, () => {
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
        const off = (from: Line[], to: Line[]) => furthest(from.flatMap((l) => l.slice(1).map((b, i) => [l[i], b])).filter(([a, b]) => Math.max(a.y, b.y) < 270 || Math.min(a.x, b.x) > 91.5), to).off;
        // 0.1 mm all round but for one corner outside the sheet, beside the last wall's rim fold: 0.37 mm there.
        expect(off(REFERENCE.bleed, drawn.bleed)).toBeLessThan(0.4);
        expect(off(drawn.bleed, REFERENCE.bleed)).toBeLessThan(0.4);
    });

    it.each(SIZES)('%d × %d × %d in %d mm: sheet, cut and crease', (length, width, depth, thickness, w, h, cut, crease) => {
        const r = generateDieline(box({ length, width, depth, thickness }));
        expect(r.overallSize.width).toBeCloseTo(w, 2);
        expect(r.overallSize.height).toBeCloseTo(h, 2);
        expect(Math.abs(total(lines(r.creasePaths)) - crease)).toBeLessThan(0.05);
        // Pacdora's corner flaps are 0.4 × the length and overlap the lid's end flaps on the sheet, which cannot be cut
        // from one piece: ours stop short of them. Each of the four has two edges that much shorter.
        const shorter = Math.floor(length * 0.4) - resolveFlaps(box({ length, width, depth, thickness })).lidCornerFlap;
        expect(Math.abs(total(closed([r.cutPath])) + 8 * shorter - cut)).toBeLessThan(0.3);
        expect(shorter > 0).toBe(length === 120);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, w, h, cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect(r.overallSize.width).toBeCloseTo(w, 2);
        expect(r.overallSize.height).toBeCloseTo(h, 2);
        expect(Math.abs(total(closed([r.cutPath])) - cut)).toBeLessThan(1.9);
        expect(Math.abs(total(lines(r.creasePaths)) - crease)).toBeLessThan(0.05);
        for (const [ours, theirs] of [[r.sizes!.inner!, inner], [r.sizes!.outer!, outer]] as const) {
            expect(Math.max(Math.abs(ours.length - theirs[0]), Math.abs(ours.width - theirs[1]), Math.abs(ours.depth - theirs[2]))).toBeLessThan(0.006);
        }
    });

    it('greys the boards Pacdora greys', () => {
        for (const slug of ['kraft-120g', 'corrugated-e', 'corrugated-b', 'corrugated-c']) expect(boxStock(box(), slug), slug).toBe('greyed');
    });

    it("has Pacdora's Details: names, codes and values", () => {
        const values = (params: BoxParams) => {
            const fields = flapFields(params);
            return flapGroups(params).map((g) => [g.label, fields[g.size].value, ...g.more.map((f) => `${f.code} ${fields[f.key].value}`)]);
        };
        expect(values(box())).toEqual([
            ['Side panel glue flaps', 16, 'GT 15'],
            ['Auto-lock bottom', 24, 'BT 5', 'BY1 4', 'BR1 4', 'BX1 2', 'BX2 8', 'BT2 20', 'BR 0.5', 'RY 0.3', 'R 1.5'],
            ['Lid corner flaps', 32, 'NX 2.5', 'NY 2.5', 'R1 0.5'],
            ['Lid fold-in tuck flap', 10, 'CT 15'],
            ['Body rim fold length', 16.1],
            ['Lid end flap length', 34],
            ['Lid height', 40.2],
            ['Fold offset', 0.5],
            ['Part spacing', 20],
            ['Bleed', 3],
        ]);
    });

    it('draws every size of Details, and puts it on the sheet', () => {
        const keys = flapGroups(box()).flatMap((g) => [g.size, ...g.more.map((f) => f.key)]);
        const places = boxFlapPlaces(result, box(), 5, () => 4);
        for (const key of keys) {
            expect(places[key]?.(), key).toBeTruthy();
            const { min, max } = flapFields(box())[key];
            for (const value of [min, max]) {
                const r = generateDieline(box({ flapSizes: { [key]: value } as Partial<Record<FlapKey, number>> }));
                expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y))), `${key} ${value}`).toBe(true);
                expect([r.cutPath, r.bleedPath].join() !== [result.cutPath, result.bleedPath].join() || value === flapFields(box())[key].value, `${key} ${value}`).toBe(true);
            }
        }
    });

    it('opens on 350 g white in manufacture size, with its three arrows', () => {
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), 'box-with-lid-auto-lock-bottom')?.material).toBe('white-350g');
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([80.6, 80.6, 160.8]);
        }
    });

    it('puts the closed lid over the standing box', () => {
        const pieces = buildAssembly('auto-lock-lid', result, 1, 0.5);
        expect(pieces.map((p) => p.key)).toEqual(['base', 'lid']);
        expect(pieces.every((p) => p.position.every(Number.isFinite))).toBe(true);
    });

    it('gives the lid and the box each their own overall size, the lid\'s width above it, as Pacdora draws them', () => {
        const specs = buildOverallDimensionSpecs(result);
        expect(specs.map((d) => [d.orientation, Math.round(d.valueMm * 100) / 100])).toEqual([['horizontal', 265.4], ['vertical', 265.4], ['horizontal', 337.9], ['vertical', 241.18]]);
        expect(specs[0].y1).toBeLessThan(0);
        expect(specs[2].y1).toBeGreaterThan(result.overallSize.height);
    });

    it('keeps sound panels at small, long and thick sizes', () => {
        for (const [length, width, depth, thickness] of [[40, 40, 60, 0.3], [300, 60, 80, 0.5], [60, 150, 200, 1], [250, 180, 220, 1.2]]) {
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
