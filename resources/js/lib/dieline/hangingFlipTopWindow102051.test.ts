import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import type { BoxParams, Pt } from '@/types/design';
import info from '../../fixtures/dielines/hanging-flip-top-window-box-102051-pacdora-info.json';
import sizes from '../../fixtures/dielines/hanging-flip-top-window-box-102051-pacdora-sizes.json';
import { dielineToDxf } from '../export/dxf';
import { boxStock, paperRange } from '../three/boxStock';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, nodeFoldAngleDeg, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { catalogueCaliper, drawingForMaterial, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups } from './flaps';
import { bounds, pointInPolygon } from './geometry';
import { generateDieline, validateParams } from './index';
import { furthestFrom, ourPiece, pacdoraReading, type Line } from './pacdoraReading';
import { hangingFlipTopWindow102051Details } from './styles/hangingFlipTopWindow102051Profile';
import { hangingFlipTopWindowDrawing } from './styles/hangingFlipTopWindowDrawing';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 102051, hanging flip-top window box. Every expected number in this file is Pacdora's: its own DXF exports
 * (fixtures/dielines/hanging-flip-top-window-box-102051-*-reference.dxf, five files at 0.5 mm), its editor's drawing
 * and Info panel on 18 stocks (…-pacdora-info.json) and the lead's hand readings of three more sizes, taken after the
 * rules were written (…-pacdora-sizes.json). What is measured is measured off those, never off our own drawing.
 */
const dir = 'resources/js/fixtures/dielines/';
const files = readdirSync(dir).filter((f) => /^hanging-flip-top-window-box-102051-.*-reference\.dxf$/.test(f)).sort();
type Layer = { status: string; referenceToCandidate: { maxMm: number; at: unknown }; candidateToReference: { maxMm: number; at: unknown } };
const TOL = 0.02;
// Other work shares the machine: the comparisons are slow under load, not wrong.
vi.setConfig({ testTimeout: 120_000 });

const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'hanging-flip-top-window', length: 120, width: 20, depth: 160, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
/**
 * The size drawn in a file. The file named 90x25x200 holds a box 120 high: 200 was typed at 90 long and Pacdora's
 * export came out 120 high. Its drawing is the reference; why the height came out so is not known (the lead's
 * readings of 70 × 40 × 110 and 100 × 30 × 140 are whole, so it is no limit of four thirds of the length).
 */
const DRAWN: Record<string, [number, number, number]> = { '90x25x200': [90, 25, 120] };
const tagOf = (file: string) => /102051-([\d.x]+)-/.exec(file)![1];
const sizeOf = (file: string): [number, number, number] => DRAWN[tagOf(file)] ?? (tagOf(file).split('x').map(Number) as [number, number, number]);
const paramsOf = (file: string) => {
    const [length, width, depth] = sizeOf(file);
    return box({ length, width, depth, thickness: Number(/-([\d.]+)mm-reference/.exec(file)![1]) });
};
const slugOf = (stock: string) => stock.replace(/^([nfeb])-flute$/, 'corrugated-$1');
/** Straight pieces of SVG paths, curves and rounds finely cut. */
const pathLines = (paths: string[]): Line[] => paths.filter(Boolean).flatMap((d) => svgPathToPolylines(d, { precise: true, arcSegments: 256 })).flatMap(({ pts, closed }) => (closed ? [...pts, pts[0]] : pts).slice(1).map((b, i): Line => [(closed ? [...pts, pts[0]] : pts)[i], b]).filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-7));
const total = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const gap = (from: Line[], to: Line[]) => furthestFrom(from, to).gap;
const both = (a: Line[], b: Line[]) => Math.max(gap(a, b), gap(b, a));
const dot = (p: Pt): Line[] => [[p, p]];

describe('Pacdora 102051: every DXF export, both ways, at 0.02 mm', () => {
    it('has the five reference files', () => {
        expect(files.map(tagOf)).toEqual(['120x20x160', '150x20x160', '150x35x160', '150x35x200', '90x25x200']);
    });

    it.each(files)('%s', { timeout: 120_000 }, (file) => {
        const result = compareDielineDxf(readFileSync(dir + file, 'utf8'), dielineToDxf(generateDieline(paramsOf(file))), TOL);
        const layers = result.layers as Record<string, Layer>;
        // 'sampled match' is both ways: no reference line is missing and no line of ours is extra.
        for (const layer of ['cut', 'crease', 'bleed'] as const) expect.soft(layers[layer].status, `${layer} ${JSON.stringify(layers[layer])}`).toBe('sampled match');
        if (process.env.REPORT_102051) {
            const worst = (l: Layer) => Math.max(l.referenceToCandidate.maxMm, l.candidateToReference.maxMm).toFixed(4);
            console.log(`REPORT ${tagOf(file)} | ${worst(layers.cut)} | ${worst(layers.crease)} | ${worst(layers.bleed)} | ${['cut', 'crease', 'bleed'].every((l) => layers[l].status === 'sampled match') ? 'match' : 'DIFFERS'}`);
        }
    });

    it('fails on a wrong size, a wrong board and the height in the 90 × 25 file\'s name', () => {
        const reference = readFileSync(dir + files[0], 'utf8');
        const status = (params: BoxParams, text = reference) => (compareDielineDxf(text, dielineToDxf(generateDieline(params)), TOL).layers as Record<string, Layer>).cut.status;
        expect(status(box())).toBe('sampled match');
        for (const wrong of [box({ length: 120.5 }), box({ width: 20.5 }), box({ depth: 160.5 }), box({ thickness: 0.46 })]) expect(status(wrong)).not.toBe('sampled match');
        const tall = files.find((f) => tagOf(f) === '90x25x200')!;
        expect(status(box({ length: 90, width: 25, depth: 200 }), readFileSync(dir + tall, 'utf8'))).not.toBe('sampled match');
    });
});

/** A reference DXF's cut points and fold lines, from the sheet's top left corner, y down, mm. */
function readDxf(text: string) {
    const rows = text.split(/\r?\n/);
    const pairs: [number, string][] = [];
    for (let i = 0; i + 1 < rows.length; i += 2) pairs.push([Number(rows[i].trim()), rows[i + 1].trim()]);
    const start = pairs.findIndex(([code, value], i) => code === 2 && value === 'ENTITIES' && pairs[i - 1]?.[1] === 'SECTION');
    const entities: { kind: string; layer: string; n: Record<number, number[]> }[] = [];
    for (let i = start + 1; i < pairs.length; i++) {
        const [code, value] = pairs[i];
        if (code === 0) {
            if (value === 'ENDSEC') break;
            entities.push({ kind: value, layer: '', n: {} });
        } else if (code === 8) entities.at(-1)!.layer = value;
        else (entities.at(-1)!.n[code] ??= []).push(Number(value));
    }
    const drawn = entities.filter((e) => e.layer === 'cuts' || e.layer === 'folds');
    const unknown = drawn.filter((e) => !['LINE', 'ARC', 'SPLINE'].includes(e.kind) || (e.kind === 'SPLINE' && e.n[10].length !== 3)).map((e) => `${e.kind} on ${e.layer}`);
    if (unknown.length) throw new Error(`Unread DXF entities: ${[...new Set(unknown)].join(', ')}`);
    const cut: Pt[] = [];
    const folds: Line[] = [];
    for (const e of drawn) {
        const pts: Pt[] = [];
        if (e.kind === 'LINE') pts.push({ x: e.n[10][0], y: e.n[20][0] }, { x: e.n[11][0], y: e.n[21][0] });
        else if (e.kind === 'ARC') {
            const sweep = ((e.n[51][0] - e.n[50][0]) % 360 + 360) % 360 || 360;
            for (let k = 0; k <= 64; k++) {
                const at = ((e.n[50][0] + (sweep * k) / 64) * Math.PI) / 180;
                pts.push({ x: e.n[10][0] + e.n[40][0] * Math.cos(at), y: e.n[20][0] + e.n[40][0] * Math.sin(at) });
            }
        } else {
            // Three control points: one quadratic curve.
            const [a, q, b] = [0, 1, 2].map((k) => ({ x: e.n[10][k], y: e.n[20][k] }));
            for (let k = 0; k <= 32; k++) {
                const u = k / 32;
                pts.push({ x: (1 - u) ** 2 * a.x + 2 * u * (1 - u) * q.x + u * u * b.x, y: (1 - u) ** 2 * a.y + 2 * u * (1 - u) * q.y + u * u * b.y });
            }
        }
        if (e.layer === 'cuts') cut.push(...pts);
        else folds.push([pts[0], pts[1]]);
    }
    const [left, top] = [Math.min(...cut.map((p) => p.x)), Math.max(...cut.map((p) => p.y))];
    const place = (p: Pt): Pt => ({ x: p.x - left, y: top - p.y });
    return { cut: cut.map(place), folds: folds.map(([a, b]): Line => [place(a), place(b)]) };
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Every part's size, taken off a drawing's cut points and fold lines alone (Pacdora's file, or ours for the same
 * numbers): which fold is which follows from where it lies, not from any name.
 */
function measure(cut: Pt[], folds: Line[], t: number) {
    const upright = folds.filter(([a, b]) => near(a.x, b.x)), level = folds.filter(([a, b]) => near(a.y, b.y));
    const xs = [...new Set(upright.map(([a]) => r3(a.x)))].sort((a, b) => a - b);
    const [xF, xFR, xH, xHR, xR3, xR1] = xs;
    const xEnd = Math.max(...cut.map((p) => p.x));
    const yB = Math.max(...level.map(([a]) => a.y));
    const yT = Math.min(...upright.filter(([a]) => near(a.x, xH)).flatMap(([a, b]) => [a.y, b.y]));
    const span = ([a, b]: Line) => Math.abs(b.x - a.x);
    const tongueFold = level.filter(([a]) => a.y < yT - 1 && a.x < xFR + 1).sort((p, q) => p[0].y - q[0].y)[0];
    const hangFold = level.find(([a]) => a.y < yT - 1 && a.x > xH)!;
    const yFlap = tongueFold[0].y, yHang = hangFold[0].y;
    const inBox = (x0: number, x1: number, y0: number, y1: number) => cut.filter((p) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1);
    const ys = (pts: Pt[]) => pts.map((p) => p.y), xsOf = (pts: Pt[]) => pts.map((p) => p.x);
    const window = inBox(xF + 1, xFR - 2, yT + 1, yB - 1);
    // Below the tongue's two nicks (a board long), above the front's top crease.
    const slit = inBox(xF + 1, xFR - 1, yFlap + t + 0.3, yT - t - 0.3);
    const hole = inBox(xH + 1, xHR - 1, Math.min(...ys(inBox(xH + 1, xHR - 1, -1, yHang))) + 0.5, yHang - 0.5).filter((p) => Math.abs(p.x - (xH + xHR) / 2) < span(hangFold) / 2 - 3.5);
    const dust = inBox(xFR + 0.9, xH - 0.9, -1, yT - 0.01);
    const yDust = Math.min(...ys(dust));
    const end = dust.filter((p) => near(p.y, yDust));
    const lock = inBox(xR1 + 0.01, xEnd - 1, yT + 5, yB - 5);
    const wide = (pts: Pt[]) => Math.max(...xsOf(pts)) - Math.min(...xsOf(pts)), high = (pts: Pt[]) => Math.max(...ys(pts)) - Math.min(...ys(pts));
    const out = {
        length: xFR - xF, width: xH - xFR, height: yB - (yT - t), back: xHR - xH, secondSide: xR3 - xHR, cover: xR1 - xR3, lining: xEnd - xR1,
        glue: xF,
        tongue: yFlap - Math.min(...ys(inBox(xF, xFR, -1, yFlap))), tongueBase: span(tongueFold),
        topFlap: yT - t - yFlap,
        hangFlap: yT - yHang, hangWidth: span(hangFold), hangHeight: yHang - Math.min(...ys(inBox(xH, xHR, -1, yHang))),
        holeWidth: wide(hole), holeHeight: high(hole),
        slitLength: wide(slit), slitWidth: high(slit),
        windowWidth: wide(window), windowHeight: high(window), windowLeft: Math.min(...xsOf(window)) - xF, windowTop: Math.min(...ys(window)) - (yT - t),
        dustLength: yT - yDust, dustNotch: Math.max(yDust, ...ys(dust.filter((p) => p.x > Math.min(...xsOf(end)) + 0.01 && p.x < Math.max(...xsOf(end)) - 0.01))) - yDust,
        // A dust flap's end, between its leaning sides.
        dustEnd: wide(end),
        lockTab: Math.max(...xsOf(lock)) - xR1, lockTabWidth: high(lock),
        bottomFront: Math.max(...ys(inBox(xF, xFR, yB, 1e9))) - yB, bottomSide: Math.max(...ys(inBox(xFR + 1, xH - 1, yB, 1e9))) - yB,
        bottomBack: Math.max(...ys(inBox(xH + 1, xHR - 1, yB, 1e9))) - yB, bottomSecondSide: Math.max(...ys(inBox(xHR + 1, xR3, yB, 1e9))) - yB,
        sheetWidth: xEnd, sheetHeight: Math.max(...ys(cut)),
        cutPoints: 0,
    };
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, r3(v)])) as typeof out;
}

describe('Pacdora 102051: every flap, tab, tongue and slot, measured off each DXF', () => {
    const measured = files.map((file) => [tagOf(file), file, measure(readDxf(readFileSync(dir + file, 'utf8')).cut, readDxf(readFileSync(dir + file, 'utf8')).folds, 0.5)] as const);

    it.each(measured)('%s: our rules give the sizes measured in Pacdora\'s file', (_, file, theirs) => {
        const [L, W, H] = sizeOf(file);
        const { rules, board } = hangingFlipTopWindow102051Details(paramsOf(file));
        const t = 0.5, extra = board.relief.r - 0.5;
        // The walls and the sheet, from the Manufacture size and the board.
        expect.soft([theirs.length, theirs.width, theirs.height, theirs.back, theirs.secondSide, theirs.cover, theirs.lining]).toEqual([L, W, H, L, W + 2 * t, L - t, L - 2 * t]);
        expect.soft([theirs.topFlap, theirs.hangFlap]).toEqual([W - t, W / 2]);
        // Each rule's value against the file's own measure.
        const ours = {
            glue: rules.glue, tongue: rules.tongue, tongueBase: rules.tongueBase,
            hangWidth: rules.hangW, hangHeight: rules.hangH, holeWidth: rules.holeSpan + 6, holeHeight: 3 + 6,
            slitLength: rules.hangW + 2 * rules.slitR, slitWidth: 2 * rules.slitR,
            windowWidth: rules.windowW, windowHeight: rules.windowH, windowLeft: (L - rules.windowW) / 2, windowTop: (H - rules.windowH) / 2,
            dustLength: rules.dustLength, dustNotch: rules.notch, dustEnd: W - 2 * (rules.dustInset + rules.dustTaper),
            lockTab: rules.lockTab, lockTabWidth: 33,
            bottomFront: rules.bottom, bottomBack: rules.bottom, bottomSide: rules.bottomSide + extra, bottomSecondSide: rules.bottomSide + extra,
        };
        for (const [key, value] of Object.entries(ours)) expect.soft(theirs[key as keyof typeof theirs], key).toBeCloseTo(value, 3);
        // And our drawing measures the same, part for part, by the same reading.
        const mine = generateDieline(paramsOf(file));
        const cutPoints = pathLines([mine.cutPath]).flat();
        expect(measure(cutPoints, pathLines(mine.creasePaths), t)).toEqual(theirs);
    });

    it('reads the sizes the rules were found on', () => {
        const by = Object.fromEntries(measured.map(([tag, , m]) => [tag, m]));
        const row = (key: keyof (typeof measured)[0][2]) => ['120x20x160', '150x20x160', '150x35x160', '150x35x200', '90x25x200'].map((tag) => by[tag][key]);
        expect(row('glue')).toEqual([16, 16, 16, 16, 13]);
        expect(row('tongue')).toEqual([16, 16, 16, 20, 12]);
        expect(row('tongueBase')).toEqual([40, 40, 40, 40, 40]);
        expect(row('hangWidth')).toEqual([45, 45, 45, 45, 45]);
        expect(row('hangHeight')).toEqual([24, 24, 24, 24, 24]);
        expect(row('windowWidth')).toEqual([80, 100, 100, 100, 60]);
        expect(row('windowHeight')).toEqual([107, 107, 107, 133, 80]);
        expect(row('slitWidth')).toEqual([1.5, 1.5, 1.5, 1.5, 1]);
        expect(row('dustLength')).toEqual([20, 20, 35, 35, 25]);
        expect(row('dustNotch')).toEqual([0, 0, 0, 0, 3]);
        expect(row('lockTab')).toEqual([13, 13, 20, 20, 17]);
        expect(row('bottomFront')).toEqual([15, 15, 28.5, 28.5, 19]);
        expect(row('bottomSide')).toEqual([17, 17, 31.5, 31.5, 21.5]);
        expect(row('sheetWidth')).toEqual([535.5, 655.5, 685.5, 685.5, 422.5]);
    });
});

/** Pacdora's editor drawing of one stock: cut paths, fold lines and the print edge, in the cut's own frame. */
function shown(svg: string) {
    const tags = svg.match(/<(?:path|line)\b[^>]*>/g) ?? [];
    const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '';
    const paths = (stroke: string) => tags.filter((tag) => tag.startsWith('<path') && attr(tag, 'stroke') === stroke);
    const edge = paths('#46ba00');
    const bleed = Number(/translate\(-([\d.]+)/.exec(attr(edge[0], 'transform'))![1]);
    return {
        cut: pathLines(paths('#2028b0').map((tag) => attr(tag, 'd'))),
        crease: tags.filter((tag) => tag.startsWith('<line') && attr(tag, 'stroke') === '#fa0000').map((tag): Line => [{ x: Number(attr(tag, 'x1')), y: Number(attr(tag, 'y1')) }, { x: Number(attr(tag, 'x2')), y: Number(attr(tag, 'y2')) }]),
        edge: pathLines(edge.map((tag) => attr(tag, 'd'))).map(([a, b]): Line => [{ x: a.x - bleed, y: a.y - bleed }, { x: b.x - bleed, y: b.y - bleed }]),
        bleed, cuts: paths('#2028b0').length, edges: edge.length,
    };
}

describe('Pacdora 102051: the editor drawing and Info panel on 18 stocks at 120 × 20 × 160', () => {
    const stocks = Object.entries(info.entries).map(([name, row]) => [slugOf(name), row] as const);
    // The deployed material library's calipers (N and F are 0.8 and 0.9 there: this box sets its own).
    const library: Record<string, number> = { 'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55, 'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'art-200g': 0.2, 'art-350g': 0.32, 'corrugated-n': 0.8, 'corrugated-f': 0.9, 'corrugated-e': 1.5, 'corrugated-b': 3 };

    it('has 18 stocks, one drawing each', () => {
        expect(stocks).toHaveLength(18);
        for (const [, row] of stocks) expect(row.svgs).toHaveLength(1);
        expect(info.input).toEqual([120, 20, 160]);
    });

    it.each(stocks)('%s: cut, crease and print edge within 0.02 mm both ways', (slug, row) => {
        const theirs = shown(row.svgs[0]);
        expect([theirs.cuts, theirs.edges, theirs.crease.length]).toEqual([5, 1, 20]);
        const r = generateDieline(box({ thickness: row.t, flapSizes: { bleed: theirs.bleed } }));
        const [cut, crease, edge] = [pathLines([r.cutPath]), pathLines(r.creasePaths), pathLines([r.bleedPath!])];
        expect.soft(r.creasePaths, 'crease count').toHaveLength(20);
        expect.soft(both(theirs.cut, cut), 'cut').toBeLessThan(TOL);
        expect.soft(both(theirs.crease, crease), 'crease').toBeLessThan(TOL);
        expect.soft(both(theirs.edge, edge), 'print edge').toBeLessThan(TOL);
        if (process.env.REPORT_102051) console.log(`REPORT ${slug} ${row.t} | ${both(theirs.cut, cut).toFixed(4)} | ${both(theirs.crease, crease).toFixed(4)} | ${both(theirs.edge, edge).toFixed(4)} | cut length ${(total(cut) - row.cutLength).toFixed(3)} theirs drawn ${(total(theirs.cut) - row.cutLength).toFixed(3)} crease ${(total(crease) - row.creaseLength).toFixed(3)}`);
    });

    it('shows a 3 mm print edge on the stock the page opens with and 5 mm on the other 17; ours opens at 3 mm on paperboard and 5 mm on flute', () => {
        expect(stocks.filter(([, row]) => shown(row.svgs[0]).bleed === 3).map(([slug]) => slug)).toEqual(['white-350g']);
        expect(stocks.filter(([, row]) => shown(row.svgs[0]).bleed !== 3).map(([, row]) => shown(row.svgs[0]).bleed)).toEqual(Array(17).fill(5));
        expect([generateDieline(box()).bleed, generateDieline(box({ thickness: 1 })).bleed, generateDieline(box({ thickness: 0.27 })).bleed]).toEqual([3, 5, 3]);
    });

    it('fails when a stock is drawn at another stock\'s thickness', () => {
        const theirs = shown(info.entries['kraft-350g'].svgs[0]);
        expect(both(theirs.cut, pathLines([generateDieline(box({ thickness: 0.46 })).cutPath]))).toBeLessThan(TOL);
        expect(both(theirs.cut, pathLines([generateDieline(box({ thickness: 0.5 })).cutPath]))).toBeGreaterThan(TOL);
        expect(both(shown(info.entries['b-flute'].svgs[0]).cut, pathLines([generateDieline(box({ thickness: 1.5 })).cutPath]))).toBeGreaterThan(1);
    });

    it.each(stocks)('%s: thickness, design area, inside, outside and crease length; cut length as the drawing adds up', (slug, row) => {
        expect(boxStock(box(), slug), 'on in the menu').toBe('on');
        // As the editor does it: the stock's own thickness, then the drawing for that stock.
        const thickness = catalogueCaliper(box(), slug, library[slug]);
        expect(thickness, 'thickness').toBe(row.t);
        const r = generateDieline(drawingForMaterial(box({ thickness: thickness! }), slug));
        expect([r.overallSize.width, r.overallSize.height].map((v) => Math.round(v * 100) / 100), 'sheet').toEqual([row.pieces[0].w, row.pieces[0].h]);
        expect(formatSheetStatSize('hanging-flip-top-window-box', r.overallSize), 'design area').toBe(`${row.designArea[0]} × ${row.designArea[1]}`);
        expect([r.sizes!.inner!.length, r.sizes!.inner!.width, r.sizes!.inner!.depth], 'inside').toEqual(row.inner);
        expect([r.sizes!.outer!.length, r.sizes!.outer!.width, r.sizes!.outer!.depth], 'outside').toEqual(row.outer);
        expect([r.sizes!.knife!.length, r.sizes!.knife!.width, r.sizes!.knife!.depth], 'manufacture').toEqual(info.input);
        expect.soft(Math.abs(total(pathLines(r.creasePaths)) - row.creaseLength), 'crease length').toBeLessThan(0.01);
        // Known difference of Pacdora's own: its Info cut length is not what the cut lines of its own drawing add up
        // to (0.16 to 0.47 mm less on 16 stocks, 0.29 mm more at 0.2 mm). Ours adds up as its drawing does.
        const drawn = total(shown(row.svgs[0]).cut);
        expect.soft(Math.abs(total(pathLines([r.cutPath])) - drawn), 'cut length, against the lines of the drawing').toBeLessThan(0.01);
        expect.soft(Math.abs(drawn - row.cutLength), 'the Info figure against its own drawing').toBeLessThan(0.5);
    });

    it('greys out what Pacdora greys out, and shows nothing it does not have', () => {
        expect(info.disabled).toEqual(['120g kraft paperboard(0.14mm)', 'C-flute', 'BE-flute', 'A-flute', 'BB-flute', 'BC-flute', 'AB-flute', 'AC-flute', 'AA-flute', 'BCB-flute', 'BAC-flute', 'BAA-flute', 'ACA-flute', 'AAA-flute']);
        for (const slug of ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a']) expect(boxStock(box(), slug), slug).toBe('greyed');
        // The double and triple wall grades are greyed on Pacdora; our menu leaves them out. Either way they cannot be picked.
        for (const slug of ['bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa']) expect(boxStock(box(), `corrugated-${slug}`), slug).toBe('none');
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom', 'white-custom', 'kraft-custom', 'art-custom']) expect(boxStock(box(), slug), slug).toBe('on');
    });

    it('opens on 350 g white, is sized by Manufacture and has no Flap Details', () => {
        expect(info.defaultStock).toBe('white-350g');
        expect(editorCatalogueMeasurement(box(), 'hanging-flip-top-window-box')?.material).toBe('white-350g');
        expect(info.mode).toBe('manufacture');
        expect(isManufactureTemplate(box())).toBe(true);
        expect(info.details).toBeNull();
        expect(flapGroups(box())).toEqual([]);
        expect(validateParams(box())).toEqual([]);
        expect(paperRange(box(), 'white-custom')).toEqual(paperRange(box({ style: 'tuck-end-handle' }), 'white-custom'));
    });
});

describe('Pacdora 102051: three more sizes, read by the lead after the rules were written', () => {
    const entries = sizes.entries.map((entry) => [`${entry.input.slice(0, 3).join(' × ')} at ${entry.input[3]} mm (${entry.stock})`, entry] as const);

    it('has 70 × 40 × 110 and 220 × 50 × 280 on 350 g white and 100 × 30 × 140 on B flute', () => {
        expect(sizes.entries.map((entry) => entry.input.join())).toEqual(['100,30,140,3', '220,50,280,0.5', '70,40,110,0.5']);
    });

    it.each(entries)('%s: every line read lies on ours, and ours on it', (_, entry) => {
        const [L, W, H, t] = entry.input;
        const params = box({ length: L, width: W, depth: H, thickness: t });
        const theirs = pacdoraReading(Object.values(entry.pieces)[0]);
        const ours = ourPiece(generateDieline(params));
        const drawing = hangingFlipTopWindowDrawing(L, W, H, hangingFlipTopWindow102051Details(params).board);
        const far = (pick: (p: Pt) => number) => Math.max(...theirs.cut.flat().map(pick));
        expect([far((p) => p.x), far((p) => p.y)].map(r3), 'sheet').toEqual(ours.size.map(r3));
        // Folds, both ways (the page writes none as a tick here).
        expect(theirs.crease).toHaveLength(20);
        expect(both(theirs.crease, ours.crease), 'creases').toBeLessThan(TOL);
        // Rounds of the cut (arcs): both ends on our cut, and the arc itself.
        const arcs = theirs.cut.slice(theirs.straight.length);
        expect(theirs.cut.slice(0, theirs.straight.length)).toEqual(theirs.straight);
        expect(gap(arcs, ours.cut), 'arcs').toBeLessThan(TOL);
        // The reading left the page's curve commands (Q: our round corners) out, and wrote the straight cut after each
        // from where the cut before it ended. So a straight cut either lies on ours whole, or starts at the start
        // of one of our round corners and lies on ours once it starts at that corner's end instead.
        const rounds = drawing.rounds.flatMap(([a, , b]) => [[a, b], [b, a]] as [Pt, Pt][]);
        const skipped = theirs.straight.filter((line) => gap([line], ours.cut) >= TOL);
        for (const [from, to] of skipped) {
            const round = rounds.find(([a]) => Math.hypot(a.x - from.x, a.y - from.y) < TOL);
            expect(round, `cut from ${from.x},${from.y} to ${to.x},${to.y} is not ours`).toBeDefined();
            expect(gap([[round![1], to]], ours.cut), `cut after the round at ${from.x},${from.y}`).toBeLessThan(TOL);
        }
        // One such cut for every round corner we draw, and none left over.
        expect(skipped).toHaveLength(drawing.rounds.length);
        expect(drawing.rounds).toHaveLength(W > 20 ? 18 : 12);
        // Ours on theirs: every point of our cut lies on a line they read, or on one of our round corners.
        const curve = drawing.rounds.flatMap(([a, q, b]) => Array.from({ length: 64 }, (_, k): Line => {
            const at = (u: number): Pt => ({ x: (1 - u) ** 2 * a.x + 2 * u * (1 - u) * q.x + u * u * b.x, y: (1 - u) ** 2 * a.y + 2 * u * (1 - u) * q.y + u * u * b.y });
            return [at(k / 64), at((k + 1) / 64)];
        }));
        const read = [...theirs.straight.filter((line) => !skipped.includes(line)), ...arcs, ...skipped.map(([from, to]): Line => [rounds.find(([a]) => Math.hypot(a.x - from.x, a.y - from.y) < TOL)![1], to])];
        expect(gap(ours.cut, [...read, ...curve]), 'our cut').toBeLessThan(TOL);
        // The round corners themselves were not read: their radius is held only by where the straight cuts end.
        for (const [a, , b] of drawing.rounds) expect(Math.min(gap(dot(a), read), gap(dot(b), read))).toBeLessThan(TOL);
    });

    it('fails on a wrong size or board, and on the rules as they stood before these readings', () => {
        const entry = sizes.entries.find((e) => e.input.join() === '70,40,110,0.5')!;
        const theirs = pacdoraReading(Object.values(entry.pieces)[0]);
        const creases = (over: Partial<BoxParams>) => both(theirs.crease, ourPiece(generateDieline(box({ length: 70, width: 40, depth: 110, ...over }))).crease);
        expect(creases({})).toBeLessThan(TOL);
        for (const wrong of [{ length: 71 }, { width: 39 }, { depth: 111 }, { thickness: 0.46 }]) expect(creases(wrong)).toBeGreaterThan(TOL);
        // Before: a glue flap of a seventh of the length (10 here), a height held to four thirds of the length (93.3).
        const { rules } = hangingFlipTopWindow102051Details(box({ length: 70, width: 40, depth: 110 }));
        expect([rules.glue, rules.dustLength, rules.dustInset, rules.notch, rules.notchR, rules.slitR, rules.bottom, rules.bottomSide, rules.bottomR, rules.tongueBase, rules.tongueEnd]).toEqual([13, 24, 3.5, 13, 1.5, 0.75, 32, 34, 3, 35, 28]);
        const wide = hangingFlipTopWindow102051Details(box({ length: 220, width: 50, depth: 280 })).rules;
        expect([wide.glue, wide.tongue, wide.tongueR, wide.hangW, wide.hangH, wide.holeSpan, wide.dustInset, wide.notch, wide.bottom, wide.bottomSide, wide.bottomR]).toEqual([19, 25, 5, 82.5, 27.5, 49, 3.5, 0, 39, 44, 4]);
        const flute = hangingFlipTopWindow102051Details(box({ length: 100, width: 30, depth: 140, thickness: 3 })).rules;
        expect([flute.glue, flute.tongue, flute.dustInset, flute.dustRelief, flute.notch, flute.slitR, flute.bottom, flute.bottomSide, flute.bottomR]).toEqual([16, 14, 6, 3, 0, 3, 22.5, 26, 2]);
    });
});

describe('Pacdora 102051: size arrows', () => {
    it('marks 120 across the front, 20 across the first side and 160 down the front, where Pacdora has them', () => {
        const result = generateDieline(box());
        const piece = (id: string) => result.panels.find((p) => p.id === id)!;
        for (const side of ['outside', 'inside'] as const) {
            const dims = pickBasicDimensions(result, side, box());
            expect(dims.map((d) => Math.round(d.valueMm * 100) / 100)).toEqual(info.input);
            expect(dims.map((d) => d.orientation)).toEqual(['horizontal', 'horizontal', 'vertical']);
        }
        const [length, width, height] = pickBasicDimensions(result, 'outside', box());
        // Pacdora's arrows (its drawing of the default box): 120 from x 16 to 136 at y 75.5, 160 at x 106 from y 35.5
        // to 195.5, 20 from x 136 at y 155.625.
        expect([length.x1, length.x2, length.y1]).toEqual([16, 136, 75.5]);
        expect([height.x1, height.y1, height.y2]).toEqual([106, 35.5, 195.5]);
        expect([width.x1, width.x2, width.y1]).toEqual([136, 156, 155.625]);
        // Each lies on its own piece, clear of the window for the two that Pacdora keeps clear of it.
        const inside = (id: string, p: Pt) => pointInPolygon(p, piece(id).polygon);
        for (const u of [0.05, 0.5, 0.95]) {
            expect(inside('front', { x: length.x1 + (length.x2 - length.x1) * u, y: length.y1 })).toBe(true);
            expect(inside('front', { x: height.x1, y: height.y1 + (height.y2 - height.y1) * u })).toBe(true);
            expect(inside('side-1', { x: width.x1 + (width.x2 - width.x1) * u, y: width.y1 })).toBe(true);
        }
        const front = bounds([piece('front').polygon]);
        expect([front.minX, front.maxX, front.minY, front.maxY]).toEqual([16, 136, 35.5, 195.5]);
    });

    it('keeps them on their pieces at the other reference sizes', () => {
        for (const file of files) {
            const params = paramsOf(file), result = generateDieline(params);
            const [L, W, H] = sizeOf(file);
            const dims = pickBasicDimensions(result, 'outside', params);
            expect(dims.map((d) => Math.round(d.valueMm * 100) / 100), file).toEqual([L, W, H]);
            for (const d of dims) {
                const id = d === dims[1] ? 'side-1' : 'front';
                for (const u of [0.02, 0.5, 0.98]) expect(pointInPolygon({ x: d.x1 + (d.x2 - d.x1) * u, y: d.y1 + (d.y2 - d.y1) * u }, result.panels.find((p) => p.id === id)!.polygon), `${file} ${id}`).toBe(true);
            }
        }
    });
});

describe('Pacdora 102051: folding', () => {
    type Case = [L: number, W: number, H: number, t: number];
    const STEP = 0.002;
    const clashes = (L: number, W: number, H: number, t: number) => foldClashes(generateDieline(box({ length: L, width: W, depth: H, thickness: t })).panels, STEP);
    const paper = [...new Set(files.map((f) => sizeOf(f).join()))].map((s) => [...s.split(',').map(Number), 0.5] as Case);
    const more: Case[] = [
        // The default size on every board up to E flute.
        [120, 20, 160, 0.2], [120, 20, 160, 1], [120, 20, 160, 1.2], [120, 20, 160, 1.5],
        // The lock tab swings in beside the first side on a short cover.
        [60, 40, 110, 0.5], [70, 40, 110, 0.5], [70, 40, 110, 1.5], [80, 40, 110, 1],
        // The dust flaps reach the hang tab.
        [51, 21, 22, 0.5], [70, 30, 110, 0.5], [70, 30, 110, 1.5],
        // The hang tab is higher than the box is wide; with the top flap swung out as well.
        [500, 40, 300, 0.5], [1000, 60, 200, 1.5],
        // The tongue is nearly as long as the box is wide.
        [125, 31, 500, 0.2], [250, 30, 250, 1.5],
        // The glue flap is nearly as wide as the side it goes behind.
        [400, 60, 160, 0.5],
        // Wide, square and large.
        [220, 50, 280, 0.5], [400, 100, 160, 1.5], [300, 300, 300, 1.2], [1000, 1000, 1000, 1.5],
    ];

    it.each([...paper, ...more])('%s × %s × %s at %s mm closes without one panel passing through another', { timeout: 300_000 }, (L, W, H, t) => {
        expect(summariseClashes(clashes(L, W, H, t))).toEqual([]);
    });

    // Known difference: over 1.5 mm three parts of Pacdora's drawing are wider than the place they go into, by more
    // than the checker's 1.5 mm, so that real board has to give way there: the lock tab's neck in the lock slot, the
    // tongue's shoulders in the tuck slot, and the second dust flap's foot, which stands two boards out past the front.
    // Nothing else may touch, and none of the three by more than the board's own thickness.
    it.each<Case>([[120, 20, 160, 2], [120, 20, 160, 3], [100, 30, 140, 3], [70, 40, 110, 2.5], [400, 100, 160, 4]])('known difference: %s × %s × %s at %s mm touches at its two locks and the second dust flap\'s foot only, by a board at most', { timeout: 300_000 }, (L, W, H, t) => {
        const found = clashes(L, W, H, t);
        expect([...new Set(found.map((c) => `${c.a} × ${c.b}`))].sort()).toEqual(['front × dust-2', 'front × lock-tab', 'hang-flap × tongue']);
        expect(Math.max(...found.map((c) => c.depth))).toBeLessThanOrEqual(t + 1e-6);
    });

    it('draws a box whose lock slot is just two boards long (24 high at 4 mm)', () => {
        const side = generateDieline(box({ length: 300, width: 140, depth: 24, thickness: 4 })).panels.find((p) => p.id === 'side-1')!;
        expect(side.slits).toHaveLength(2);
    });

    it('70 × 30 × 110: the hang tab stays in line with its flap until the dust flaps are down, and is through the slit before the top flap closes', () => {
        const nodes = new Map<string, FoldNode>();
        const walk = (node: FoldNode) => { nodes.set(node.panel.id, node); node.children.forEach(walk); };
        buildFoldTree(generateDieline(box({ length: 70, width: 30, depth: 110 })).panels).forEach(walk);
        const at = (id: string, progress: number) => nodeFoldAngleDeg(nodes.get(id)!, progress);
        expect(['hang-tab', 'hang-flap', 'dust-1', 'dust-2', 'top', 'cover'].map((id) => Math.abs(at(id, 0.5)))).toEqual([0, 0, 0, 0, 0, 0]);
        expect(Math.abs(at('hang-tab', 0.64))).toBe(0);
        expect([at('dust-1', 0.7), at('dust-2', 0.7), at('top', 0.75)]).toEqual([90, 90, 0]);
        expect(Math.abs(at('hang-tab', 0.75))).toBeGreaterThan(85);
    });

    it.each([[120, 20, 160], [400, 100, 160]])('%s × %s × %s: half way the bottom is shut and the top, its dust flaps and the cover are still open; the top stands at three quarters, as seen on Pacdora (28 December 2026)', (L, W, H) => {
        const nodes = new Map<string, FoldNode>();
        const walk = (node: FoldNode) => { nodes.set(node.panel.id, node); node.children.forEach(walk); };
        buildFoldTree(generateDieline(box({ length: L, width: W, depth: H })).panels).forEach(walk);
        const at = (id: string, progress: number) => nodeFoldAngleDeg(nodes.get(id)!, progress);
        for (const id of ['side-1', 'back', 'side-2', 'glue', 'bottom-side-1', 'bottom-side-2', 'bottom-back', 'bottom-front']) expect(at(id, 0.5), id).toBe(at(id, 1));
        for (const id of ['dust-1', 'dust-2', 'top', 'hang-flap', 'cover']) expect(at(id, 0.5), id).toBe(0);
        expect([at('top', 0.75), at('cover', 0.75), at('dust-1', 0.75)]).toEqual([0, 0, 90]);
    });

    it('shuts as a tube with the hang tab standing above the top, the cover over the front, to within a board of Pacdora\'s outside size', () => {
        const result = generateDieline(box());
        const shut = panelMatrices(buildFoldTree(result.panels), 1);
        const box3 = (ids: string[]) => {
            const pts = result.panels.filter((p) => ids.includes(p.id)).flatMap((p) => p.polygon.map((q) => toWorld(q).applyMatrix4(shut.get(p.id)!)));
            return (['x', 'y', 'z'] as const).map((k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))]);
        };
        const all = result.panels.map((p) => p.id);
        const body = box3(all.filter((id) => id !== 'hang-tab'));
        // Board centre to board centre, plus one board, against Pacdora's 120.4 × 21.4 × 160.9.
        const outer = info.entries['white-350g'].outer;
        const size = body.map(([lo, hi]) => hi - lo + 0.5).sort((a, b) => a - b);
        [...outer].sort((a, b) => a - b).forEach((want, i) => expect(Math.abs(size[i] - want), `axis ${i}`).toBeLessThanOrEqual(0.5));
        // The hang tab stands 24 above the walls' top crease, in the middle of the box's depth.
        const [tab, top, front, cover, lining, back, lock, tongue] = ['hang-tab', 'top', 'front', 'cover', 'lining', 'back', 'lock-tab', 'tongue'].map((id) => box3([id]));
        const axis = [0, 1, 2].find((k) => tab[k][1] - tab[k][0] > 23.9 && tab[k][1] - tab[k][0] < 24.1 && top[k][1] - top[k][0] < 0.01)!;
        expect(axis, 'the tab stands square on the top').toBeDefined();
        const depthAxis = [0, 1, 2].find((k) => k !== axis && front[k][1] - front[k][0] < 0.01)!;
        expect(tab[depthAxis][1] - tab[depthAxis][0]).toBeLessThan(0.01);
        expect(Math.abs(tab[depthAxis][0] - (front[depthAxis][0] + back[depthAxis][0]) / 2)).toBeLessThan(0.01);
        // The cover lies two boards in front of the front, its lining on it, and the lock tab goes in past the front.
        const out = Math.sign(front[depthAxis][0] - back[depthAxis][0]);
        expect((cover[depthAxis][0] - front[depthAxis][0]) * out).toBeCloseTo(1, 6);
        expect(lining[depthAxis][1] - lining[depthAxis][0]).toBeLessThan(0.01);
        expect((lining[depthAxis][0] - cover[depthAxis][0]) * out).toBeCloseTo(0, 6);
        // 13 long at 20 wide, and it starts on the cover, two boards in front of the front.
        expect(lock[depthAxis][1] - lock[depthAxis][0]).toBeCloseTo(13, 6);
        // The tongue hangs down inside the back.
        expect(tongue[depthAxis][1] - tongue[depthAxis][0]).toBeLessThan(0.6);
        expect(Math.abs(tongue[depthAxis][0] - back[depthAxis][0])).toBeLessThan(0.6);
    });
});
