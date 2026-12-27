import { describe, expect, it } from 'vitest';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, FlapKey, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import reference from './reference/fefco-0416-151110.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups, resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 151110, Manufacture 155 × 155 × 52 mm in 1.5 mm E-flute. The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'one-piece-folder', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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

/** Pacdora's Info panel at the default size, read 2026-12-23: board, sheet width, cut, crease, inner and outer length and height. */
const BOARDS: [string, number, number, number, number, number[], number[]][] = [
    ['art-200g', 0.2, 450, 2118.27, 1599.4, [154.4, 51.8], [155.2, 52.2]],
    ['kraft-190g', 0.26, 450, 2118.14, 1598.46, [154.18, 51.7], [155.22, 52.22]],
    ['white-210g', 0.27, 450, 2117.83, 1598.41, [154.16, 51.7], [155.24, 52.24]],
    ['white-250g', 0.35, 450, 2117.12, 1597.37, [153.9, 51.6], [155.3, 52.3]],
    ['white-300g', 0.42, 450, 2116.71, 1596.38, [153.66, 51.5], [155.34, 52.34]],
    ['white-350g', 0.5, 450, 2116, 1595.34, [153.4, 51.4], [155.4, 52.4]],
    ['white-400g', 0.55, 450, 2114.54, 1595.11, [153.2, 51.3], [155.4, 52.4]],
    ['corrugated-n', 1, 414, 1954.54, 1437.35, [152, 51], [156, 53]],
    ['corrugated-f', 1.2, 414, 1952.57, 1435.14, [151.6, 51], [156.4, 53.4]],
    ['corrugated-e', 1.5, 414, 1949.54, 1432.02, [150, 50], [156, 53]],
    ['corrugated-b', 3, 414, 1942.25, 1423.06, [145, 48], [157, 54]],
];

describe('one piece folder vs Pacdora 151110', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra. Pacdora's base creases run 0.3 mm past its corners, over the cut.
    it.each([['cut', 0.05], ['crease', 0.31], ['bleed', 0.15]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, w, cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect([r.overallSize.width, r.overallSize.height]).toEqual([w, 259]);
        expect(Math.abs(total(closed([r.cutPath])) - cut)).toBeLessThan(0.8);
        // Pacdora's base creases also run past the base's corners, to the edge of the relief circle, and in paper its strip's crease goes the half lid's full width: 0.5 mm more at each end.
        const f = resolveFlaps(box({ thickness }));
        expect(Math.abs(total(lines(r.creasePaths)) + 4 * (f.relief - f.foldOffset) + (w === 450 ? 1 : 0) - crease)).toBeLessThan(0.1);
        for (const [ours, [length, height]] of [[r.sizes!.inner!, inner], [r.sizes!.outer!, outer]] as const) {
            expect([ours.length, ours.width, ours.depth]).toEqual([length, length, height]);
        }
    });

    it('has the locking tab and the tuck strip in paperboard only', () => {
        const ids = (thickness: number) => generateDieline(box({ thickness })).panels.map((p) => p.id).filter((id) => ['lock-tab', 'tuck-strip'].includes(id));
        expect(ids(0.5)).toEqual(['lock-tab', 'tuck-strip']);
        expect(ids(1)).toEqual([]);
    });

    it('offers the boards Pacdora does, at its thickness', () => {
        for (const slug of ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a']) expect(boxStock(box(), slug), slug).toBe('greyed');
        expect(['n', 'f', 'e', 'b'].map((f) => catalogueCaliper(box(), `corrugated-${f}`))).toEqual([1, 1.2, 1.5, 3]);
        expect(editorCatalogueMeasurement(box(), 'fefco-0416-one-piece-folder')?.material).toBe('corrugated-e');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it("has Pacdora's groups and sizes, each with a place on the sheet", () => {
        expect(flapGroups(box()).map((g) => g.label)).toEqual(['Tuck flap', 'Corner flaps', 'Support tabs', 'Locking tabs and slots', 'Fold offset', 'Bleed']);
        const read = (thickness: number, keys: FlapKey[]) => { const f = flapFields(box({ thickness })); return keys.map((k) => f[k].value); };
        const keys: FlapKey[] = ['cornerFlap', 'lidDepth', 'relief', 'sideTab', 'tabAngle', 'cornerRadius', 'foldOffset', 'bleed'];
        expect(read(1.5, keys)).toEqual([39, 77.5, 1.8, 50.5, 30, 6, 1.5, 5]);
        expect(read(3, keys)).toEqual([39, 77.5, 3, 49, 30, 6, 2, 5]);
        expect(read(0.5, [...keys, 'closure', 'closureRadius', 'lockLength', 'tab', 'lockTab', 'tongueTip', 'slotLength', 'slotHeight'])).toEqual([39, 77.5, 0.65, 51.5, 30, 6, 0.5, 5, 19, 9.5, 17, 39, 43, 35, 43, 3]);
        const paper = box({ thickness: 0.5 });
        const places = boxFlapPlaces(generateDieline(paper), paper, 5, () => 5);
        for (const g of flapGroups(paper)) for (const key of [g.size, ...g.more.map((m) => m.key)]) expect(places[key]?.(), key).toBeTruthy();
    });

    it('changes the sheet with each size, and stays whole at its ends and at other box sizes', () => {
        const base = box({ thickness: 0.5 });
        const fields = flapFields(base);
        const before = generateDieline(base);
        for (const g of flapGroups(base)) {
            for (const key of [g.size, ...g.more.map((m) => m.key)]) {
                const { min, max, value } = fields[key];
                expect(value, key).toBeGreaterThanOrEqual(min);
                expect(value, key).toBeLessThanOrEqual(max);
                const ends = [min, max].map((v) => generateDieline({ ...base, flapSizes: { [key]: v } }));
                expect(ends.some((r) => r.cutPath !== before.cutPath || r.bleedPath !== before.bleedPath), key).toBe(true);
            }
        }
        for (const [length, width, depth] of [[60, 60, 20], [400, 300, 100], [300, 120, 40], [100, 250, 60]]) {
            for (const thickness of [0.35, 1.5, 3]) {
                const r = generateDieline(box({ length, width, depth, thickness }));
                expect(r.panels.every((p) => p.polygon.length > 2 && p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
            }
        }
    });

    it('marks length, width and height where Pacdora does, and folds', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box()).map((d) => d.valueMm)).toEqual([155, 155, 52]);
        for (const thickness of [0.5, 1.5]) for (const p of [0, 0.5, 1]) expect(buildAssembly('one-piece-folder', generateDieline(box({ thickness })), p, thickness).length).toBeGreaterThan(0);
    });
});
