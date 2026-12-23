import { describe, expect, it } from 'vitest';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, FlapKey, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import { materialFor } from '../three/materials';
import reference from './reference/finger-lid-160161.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups } from './flaps';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 160161, Manufacture 361 × 261 × 52 mm in 1.5 mm E-flute. The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'finger-lid-base', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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

/** Pacdora's Info panel at the default size, read 2026-12-23: board, sheet W × H, cut, crease, inner and outer length and height. */
const BOARDS: [string, number, number, number, number, number, number[], number[]][] = [
    ['corrugated-n', 1, 1242.5, 519.5, 6149.78, 10756, [354, 51], [370.5, 55]],
    ['corrugated-f', 1.2, 1249.7, 525.1, 6192.15, 10762.4, [351.6, 51], [373.3, 55.8]],
    ['corrugated-e', 1.4, 1250.9, 526.7, 6200.04, 10768.8, [351.2, 51], [374.1, 56.6]],
    ['corrugated-e', 1.5, 1258, 532, 6252.13, 10772, [350, 50], [376, 56]],
    ['corrugated-e', 1.8, 1259.8, 534.4, 6263.78, 10781.6, [349.4, 50], [377.2, 57.2]],
    ['corrugated-e', 2, 1267, 540, 6306.03, 10788, [347, 50], [380, 58]],
    ['corrugated-b', 2.7, 1283.7, 554.1, 6418.31, 10810.4, [342.6, 49], [386.3, 59.8]],
    ['corrugated-b', 3, 1292, 561, 6477.55, 10820, [341, 48], [389, 60]],
    ['corrugated-c', 3.7, 1308.2, 574.6, 6573.52, 10842.4, [335.6, 48], [395.8, 62.8]],
    ['corrugated-c', 4, 1316.5, 581.5, 6632.67, 10852, [334, 47], [398.5, 63]],
    ['corrugated-be', 4, 1316.5, 581.5, 6632.67, 10852, [334, 47], [398.5, 63]],
    ['corrugated-a', 5, 1341, 602, 6787.83, 10884, [327, 46], [408, 66]],
];
/** Details, read per flute: slot, its R and NY, tray corner and end flap, lid corner and end flap, shoulder, offset. */
const DETAILS: [string, number, number[]][] = [
    ['F', 1.2, [3, 0.5, 3, 52.5, 51.3, 54.9, 53.7, 4, 0.5]],
    ['E', 1.5, [3, 1, 3, 53, 51.5, 56, 54.5, 5, 1]],
    ['E', 2, [3, 1, 3, 53, 51, 57, 55, 6, 1]],
    ['B', 3, [3, 1.5, 0, 54, 51, 60, 57, 9, 2]],
    ['C', 4, [3, 1.5, 0, 54.5, 50.5, 62.5, 58.5, 12, 2.5]],
    ['A', 5, [3, 1.5, 0, 55, 50, 65, 60, 15, 3]],
];

describe('box with lid and finger holes vs Pacdora 160161', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.05], ['crease', 0.01], ['bleed', 0.1]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, w, h, cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect(r.overallSize.width).toBeCloseTo(w, 2);
        expect(r.overallSize.height).toBeCloseTo(h, 2);
        expect(Math.abs(total(closed([r.cutPath])) - cut)).toBeLessThan(0.4);
        expect(Math.abs(total(lines(r.creasePaths)) - crease)).toBeLessThan(0.05);
        for (const [ours, [length, height]] of [[r.sizes!.inner!, inner], [r.sizes!.outer!, outer]] as const) {
            expect([ours.length, ours.width, ours.depth]).toEqual([length, Math.round((length - 100) * 100) / 100, height]);
        }
    });

    it('takes every single flute and no paperboard', () => {
        for (const slug of ['white-210g', 'white-400g', 'white-custom', 'kraft-120g', 'kraft-350g', 'kraft-custom', 'art-350g', 'art-custom']) expect(boxStock(box(), slug), slug).toBe('greyed');
        expect(boxStock(box(), 'corrugated-custom')).toBe('on');
        expect(['n', 'f', 'e', 'b', 'c', 'be', 'a', 'custom'].map((f) => catalogueCaliper(box(), `corrugated-${f}`))).toEqual([1, 1.2, 1.5, 3, 4, 4, 5, 1.5]);
        expect(materialFor(box(), 'white-350g')).toBe('corrugated-e');
    });

    it("has Pacdora's Details: names, codes and values", () => {
        const fields = flapFields(box());
        expect(flapGroups(box()).map((g) => [g.label, fields[g.size].value, ...g.more.map((f) => `${f.code} ${fields[f.key].value}`)])).toEqual([
            ['Shared tray and lid slots', 3, 'R 1', 'NY 3'],
            ['Tray corner flap length', 53],
            ['Tray end flap length', 51.5],
            ['Lid corner flap length', 56],
            ['Lid end flap length', 54.5],
            ['Shared tray and lid fold shoulder width', 5],
            ['Tray fold-in tuck flap width', 15],
            ['Lid fold-in tuck flap length', 15],
            ['Lid thumb notch radius', 7.5],
            ['Fold-line offset', 1],
            ['Part spacing', 20],
            ['Bleed', 5],
        ]);
    });

    it.each(DETAILS)('%s-flute, %d mm: the flaps follow the board as on Pacdora', (_, thickness, values) => {
        const fields = flapFields(box({ thickness }));
        const keys: FlapKey[] = ['slot', 'slotRadius', 'slotDepth', 'cornerFlap', 'endFlap', 'lidCornerFlap', 'lidEndFlap', 'shoulder', 'foldOffset'];
        expect(keys.map((key) => fields[key].value)).toEqual(values);
    });

    it('draws every size of Details, and puts it on the sheet', () => {
        const keys = flapGroups(box()).flatMap((g) => [g.size, ...g.more.map((f) => f.key)]);
        const places = boxFlapPlaces(result, box(), 5, () => 4);
        for (const key of keys) {
            expect(places[key]?.(), key).toBeTruthy();
            const { min, max, value: own } = flapFields(box())[key];
            for (const value of [min, max]) {
                const r = generateDieline(box({ flapSizes: { [key]: value } as Partial<Record<FlapKey, number>> }));
                expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y))), `${key} ${value}`).toBe(true);
                expect([r.cutPath, r.bleedPath].join() !== [result.cutPath, result.bleedPath].join() || value === own, `${key} ${value}`).toBe(true);
            }
        }
    });

    it('opens on E-flute in manufacture size, with its three arrows', () => {
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), 'box-with-lid-finger-buckles')?.material).toBe('corrugated-e');
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([361, 261, 52]);
        }
    });

    it('puts the closed lid over the base', () => {
        const pieces = buildAssembly('finger-lid-base', result, 1, 1.5);
        expect(pieces.map((p) => p.key)).toEqual(['base', 'lid']);
        expect(pieces.every((p) => p.position.every(Number.isFinite))).toBe(true);
    });

    it('keeps sound panels at small, long and thick sizes', () => {
        for (const [length, width, depth, thickness] of [[80, 80, 25, 1], [500, 150, 80, 1.5], [150, 120, 120, 3], [600, 450, 100, 5]]) {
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
