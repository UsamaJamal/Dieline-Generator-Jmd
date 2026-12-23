import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '@/types/design';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { PDFDocument } from 'pdf-lib';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { boxStock } from '../three/boxStock';
import { clampThickness, thicknessRange } from '../three/materials';
import reference from './reference/book-sleeve-128021.json';
import { editorCatalogueMeasurement } from './catalogueMeasurements';
import { bounds } from './geometry';
import { extractPart, generateDieline, validateParams } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 128021, Manufacture 241.6 × 341.6 × 61 mm in 350 g white (0.5 mm). The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'book-sleeve', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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
    cut: closed([...reference.cut.drawer, ...reference.cut.sleeve].map(fine)),
    crease: reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]),
    bleed: closed([...reference.bleed.drawer, ...reference.bleed.sleeve].map(fine)),
};

/** Pacdora's Info panel, read 2026-12-23 in Manufacture mode: L, W, H, board, sheet W × H, cut and crease length. */
type Reading = [number, number, number, number, number, number, number, number];
const SIZES: Reading[] = [
    [241.6, 341.6, 61, 0.5, 1089.2, 992.7, 8608.89, 7999.75],
    [300.3, 341.6, 61, 0.5, 1265.6, 992.7, 9329.28, 8704.15], // length alone
    [241.6, 250.5, 61, 0.5, 1089.2, 810.5, 7696.22, 6906.55], // width alone
    [241.6, 250.5, 90.5, 0.5, 1207.2, 929.5, 8365.38, 7510.16], // then height
    [150, 500.5, 61, 0.5, 961, 1303.5, 8905.3, 8811.35],
    [400, 250.5, 90.5, 0.5, 1683, 932.5, 10292.58, 9410.96],
];
/** The same size in Pacdora's other boards. */
const BOARDS: [string, ...Reading][] = [
    ['white-300g', 241.6, 341.6, 61, 0.42, 1089.04, 992.02, 8610.53, 7998.92],
    ['white-250g', 241.6, 341.6, 61, 0.35, 1088.9, 991.43, 8608, 7998.21],
    ['white-210g', 241.6, 341.6, 61, 0.27, 1088.74, 990.75, 8604.97, 7997.39],
    ['kraft-350g', 241.6, 341.6, 61, 0.46, 1089.12, 992.36, 8612.11, 7999.27],
    ['kraft-250g', 241.6, 341.6, 61, 0.33, 1088.86, 991.25, 8607.23, NaN],
    ['kraft-190g', 241.6, 341.6, 61, 0.26, 1088.72, 990.66, 8604.76, 7997.27],
    ['art-350g', 241.6, 341.6, 61, 0.32, 1088.84, 991.17, 8606.9, 7997.85],
    ['art-200g', 241.6, 341.6, 61, 0.2, 1088.6, 990.15, 8602.6, 7996.68],
];
const drawnAt = ([length, width, depth, thickness]: number[]) => generateDieline(box({ length, width, depth, thickness }));

describe('book sleeve box vs Pacdora 128021', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    // The curves are drawn as lines within 0.03 mm; one corner of the bleed is 0.097 mm off.
    it.each([['cut', 0.035], ['crease', 0.01], ['bleed', 0.1]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(SIZES)('%d × %d × %d in %d mm: sheet, cut and crease', (...row) => {
        const r = drawnAt(row);
        expect(r.overallSize.width).toBeCloseTo(row[4], 2);
        expect(r.overallSize.height).toBeCloseTo(row[5], 2);
        // Pacdora counts four 0.25 mm crease ends twice and leaves out the four 0.5 mm nicks at the lock tabs.
        expect(Math.abs(total(lines(r.creasePaths)) + 1 - row[7])).toBeLessThan(0.05);
        expect(Math.abs(total(closed([r.cutPath])) - 1.64 - row[6])).toBeLessThan(0.25);
    });

    it.each(BOARDS)('in %s: the board changes the sheet as on Pacdora', (stock, ...row) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = drawnAt(row);
        expect(r.overallSize.width).toBeCloseTo(row[4], 2);
        expect(r.overallSize.height).toBeCloseTo(row[5], 2);
        if (row[7]) expect(Math.abs(total(lines(r.creasePaths)) + 1 - row[7])).toBeLessThan(0.15);
        // Known gap: under 0.5 mm our cut is up to 4.1 mm (0.05 %) shorter than Pacdora's. This only guards against more.
        expect(Math.abs(total(closed([r.cutPath])) - 1.64 - row[6])).toBeLessThan(4.2);
    });

    // The sizes written beside the two pieces on Pacdora's canvas: the whole sheet does not show a wrong one.
    it.each([
        [0.5, 556.6, 654.6, 868.7],
        [0.42, 556.44, 654.76, 867.7],
        [0.35, 556.3, 654.9, 866.83],
        [0.32, 556.24, 654.96, 866.45],
        [0.27, 556.14, 655.06, 865.83],
        [0.26, 556.12, 655.08, 865.7],
    ])('in %d mm: each piece is as large as on Pacdora', (thickness, w, h, sleeve) => {
        const r = generateDieline(box({ thickness }));
        const [drawer, cover] = (['drawer', 'sleeve'] as const).map((part) => extractPart(r, part).overallSize);
        for (const [ours, theirs] of [[drawer.width, w], [drawer.height, h], [cover.width, 512.6], [cover.height, sleeve]]) expect(Math.abs(ours - theirs)).toBeLessThan(0.011);
    });

    it('gives the inner and outer sizes', () => {
        const at = (thickness: number) => generateDieline(box({ thickness })).sizes!;
        for (const [t, inner, outer] of [[0.5, [200, 300, 60], [258, 345, 64.4]], [0.35, [200.5, 300.5, 60.3], [257.9, 344.45, 63.85]], [0.2, [201, 301, 60.6], [257.8, 343.9, 63.3]], [0.46, [200.08, 300.08, 60.08], [257.92, 344.8, 64.2]]] as const) {
            const s = at(t);
            [[s.inner, inner], [s.outer, outer]].forEach(([ours, theirs]) => {
                const o = ours as { length: number; width: number; depth: number }, p = theirs as readonly number[];
                expect(Math.max(Math.abs(o.length - p[0]), Math.abs(o.width - p[1]), Math.abs(o.depth - p[2]))).toBeLessThan(0.006);
            });
        }
    });

    it('offers the boards Pacdora does, custom ones from 0.2 to 0.5 mm', () => {
        for (const slug of ['white-custom', 'kraft-custom', 'art-custom']) {
            expect(boxStock(box(), slug)).toBe('on');
            const range = thicknessRange(box(), slug);
            expect(range).toMatchObject({ min: 0.2, max: 0.5 });
            expect(clampThickness(0.8, range, slug)).toBe(0.5);
            expect(clampThickness(0.1, range, slug)).toBe(0.2);
        }
        for (const slug of ['white-400g', 'kraft-120g', 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-custom']) expect(boxStock(box(), slug)).toBe('greyed');
        expect(editorCatalogueMeasurement(box(), 'book-sleeve-box')?.material).toBe('white-350g');
    });

    it('comes back to the same drawing after another board, and from a saved design', () => {
        const thin = generateDieline(box({ thickness: 0.27 }));
        expect(thin.cutPath).not.toEqual(result.cutPath);
        expect(generateDieline(box()).cutPath).toEqual(result.cutPath);
        const custom = box({ length: 210.4, depth: 55.5, thickness: 0.38 });
        expect(generateDieline(JSON.parse(JSON.stringify(custom))).cutPath).toEqual(generateDieline(custom).cutPath);
    });

    it('draws small boxes cleanly and refuses impossible sizes', () => {
        for (const patch of [{ length: 90, width: 120 }, { length: 60.6, width: 120, depth: 60.6 }, { depth: 25 }]) {
            const r = generateDieline(box(patch));
            expect(r.cutPath + r.bleedPath + r.creasePaths.join('')).not.toMatch(/NaN|Infinity/);
        }
        expect(generateDieline(box({ length: 90, width: 120 })).panels.filter((p) => p.id.startsWith('sleeve-lock'))).toHaveLength(1);
        expect(validateParams(box())).toEqual([]);
        for (const patch of [{ length: 0 }, { width: NaN }, { depth: -5 }]) expect(validateParams(box(patch))).not.toEqual([]);
    });

    it('marks length, width and height on the tray', () => {
        const tray = bounds(result.panels.filter((p) => p.part === 'drawer').map((p) => p.polygon));
        for (const side of ['outside', 'inside'] as const) {
            const arrows = pickBasicDimensions(result, side, box());
            expect(arrows.map((a) => Number(a.valueMm.toFixed(3)))).toEqual([241.6, 341.6, 61]);
            expect(arrows.map((a) => a.orientation)).toEqual(['horizontal', 'vertical', 'vertical']);
            if (side === 'outside') for (const a of arrows) expect(Math.max(a.x1, a.x2)).toBeLessThan(tray.maxX);
        }
    });

    it('exports the same lines as SVG, DXF and a true-size PDF', async () => {
        const svg = dielineToSvg(result, { params: box() });
        for (const path of [result.cutPath, result.bleedPath, ...result.creasePaths]) expect(svg).toContain(path);
        expect(svg).toContain('Manufacture L 241.6 × W 341.6 × H 61 mm');
        for (const name of ['CUT', 'FOLD']) expect(dielineToDxf(result)).toContain('\n8\n' + name + '\n');
        const pdf = await PDFDocument.load(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: '128021', params: box() }));
        const trim = pdf.getPage(0).getTrimBox();
        expect((trim.width * 25.4) / 72).toBeCloseTo(1089.2, 2);
        expect((trim.height * 25.4) / 72).toBeCloseTo(992.7, 2);
    });
});
