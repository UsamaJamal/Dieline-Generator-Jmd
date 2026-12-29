import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { boxFlapPlaces, type FlapPlace } from '@/components/editor/boxFlapPlaces';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import type { BoxParams, FlapKey, Pt } from '@/types/design';
import info from '../../fixtures/dielines/flip-top-boxes-folio-156260-pacdora-info.json';
import drawings from '../../fixtures/dielines/flip-top-boxes-folio-156260-pacdora-svg.json';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { boxStock } from '../three/boxStock';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { boxKind } from './boxKind';
import { catalogueCaliper, drawingForMaterial, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups, isRadius, resolveFlaps } from './flaps';
import { bounds } from './geometry';
import { generateDieline, validateParams } from './index';
import { flipTopFolioSheet } from './styles/flip-top-folio';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 156260, flip top box, folio. Every expected number in this file is Pacdora's: its own DXF exports
 * (fixtures/dielines/flip-top-boxes-folio-156260-*-reference.dxf, five sizes on E-flute), what this file measures off
 * those exports itself, its Info and Details panels on 21 stocks (…-pacdora-info.json) and the drawing its editor
 * shows on six stocks (…-pacdora-svg.json). Where a number is ours (a limit, a place Pacdora does not draw) the test
 * says so.
 */
const dir = 'resources/js/fixtures/dielines/';
const files = readdirSync(dir).filter((f) => /^flip-top-boxes-folio-156260-.*-reference\.dxf$/.test(f)).sort();
type Layer = { status: string; referenceToCandidate: { maxMm: number; at: unknown }; candidateToReference: { maxMm: number; at: unknown } };

/** Our name for a stock of the two fixture files. */
const slugOf = (stock: string) => (/^[a-z]+-flute$/.test(stock) ? `corrugated-${stock.split('-')[0]}` : stock);
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'flip-top-folio', length: 211, width: 302, depth: 62, thickness: 1.5, unit: 'mm', construction: 'folding', ...over });
/** As the editor does it: the stock's own thickness, then the drawing for that stock. */
const onStock = (slug: string, thickness: number, over: Partial<BoxParams> = {}) => drawingForMaterial(box({ thickness, ...over }), slug);

function paramsOf(file: string): BoxParams {
    const m = /156260-([\d.]+)x([\d.]+)x([\d.]+)-(.+)-([\d.]+)mm-reference/.exec(file)!;
    return box({ length: Number(m[1]), width: Number(m[2]), depth: Number(m[3]), thickness: Number(m[5]), measuredEditorStock: slugOf(m[4]) });
}

const total = (lines: Pt[][]) => lines.reduce((sum, line) => sum + line.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - line[i].x, p.y - line[i].y), 0), 0);
const lines = (paths: string[]): Pt[][] => paths.flatMap((d) => svgPathToPolylines(d, { precise: true })).map((l) => (l.closed ? [...l.pts, l.pts[0]] : l.pts));

/** The furthest any point of `from` (every corner, and every half millimetre along) lies from the lines of `to`. */
function furthest(from: Pt[][], to: Pt[][]): number {
    const segs = to.flatMap((line) => line.slice(1).map((b, i) => [line[i].x, line[i].y, b.x, b.y] as const));
    const off = (x: number, y: number) => {
        let best = Infinity;
        for (const [ax, ay, bx, by] of segs) {
            const [dx, dy] = [bx - ax, by - ay];
            const len = dx * dx + dy * dy;
            const u = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
            const d = (x - ax - u * dx) ** 2 + (y - ay - u * dy) ** 2;
            if (d < best) best = d;
        }
        return Math.sqrt(best);
    };
    let worst = 0;
    for (const line of from) for (let i = 0; i < line.length; i++) {
        worst = Math.max(worst, off(line[i].x, line[i].y));
        if (!i) continue;
        const [a, b] = [line[i - 1], line[i]];
        const n = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 0.5);
        for (let k = 1; k <= n; k++) worst = Math.max(worst, off(a.x + ((b.x - a.x) * k) / (n + 1), a.y + ((b.y - a.y) * k) / (n + 1)));
    }
    return worst;
}

/* ------------------------------------------------------------------------------------------------------------------
 * Reading a Pacdora DXF export here, without the generator: lines and arcs, layer by layer, with the sheet's top
 * left corner at the origin. (The sheet is the same upside down and mirrored, so the file's own direction of y does
 * not matter.)
 * ---------------------------------------------------------------------------------------------------------------- */
type Line = { a: Pt; b: Pt };
type Arc = { c: Pt; r: number; sweep: number };

function readDxf(text: string) {
    const rows = text.split(/\r?\n/);
    const pairs: [number, string][] = [];
    for (let i = 0; i + 1 < rows.length; i += 2) pairs.push([Number(rows[i].trim()), rows[i + 1].trim()]);
    const start = pairs.findIndex(([code, value], i) => code === 2 && value === 'ENTITIES' && pairs[i - 1]?.[1] === 'SECTION');
    const entities: { kind: string; layer: string; n: Record<number, number> }[] = [];
    for (let i = start + 1; i < pairs.length; i++) {
        const [code, value] = pairs[i];
        if (code === 0) {
            if (value === 'ENDSEC') break;
            entities.push({ kind: value, layer: '', n: {} });
        } else if (code === 8) entities.at(-1)!.layer = value;
        else if (!(code in entities.at(-1)!.n)) entities.at(-1)!.n[code] = Number(value);
    }
    // Cut and fold lines are lines and arcs, and none is skipped: any other kind there fails the test. (The print edge
    // has splines; it is not measured here, the comparison above covers it.)
    const unknown = entities.filter((e) => e.layer !== 'bleeds' && e.kind !== 'LINE' && e.kind !== 'ARC').map((e) => `${e.kind} on ${e.layer}`);
    if (unknown.length) throw new Error(`Unread DXF entities: ${[...new Set(unknown)].join(', ')}`);
    const raw = entities.filter((e) => e.layer !== 'bleeds').map((e) => (e.kind === 'LINE'
        ? { layer: e.layer, line: { a: { x: e.n[10], y: e.n[20] }, b: { x: e.n[11], y: e.n[21] } } }
        : { layer: e.layer, arc: { c: { x: e.n[10], y: e.n[20] }, r: e.n[40], from: e.n[50], to: e.n[51] } }));
    // The sheet's own box: the ends of the cut lines and the reach of the cut arcs.
    const reach: Pt[] = [];
    for (const e of raw.filter((q) => q.layer === 'cuts')) {
        if (e.line) reach.push(e.line.a, e.line.b);
        else {
            const { c, r, from, to } = e.arc!;
            const sweep = ((to - from) % 360 + 360) % 360 || 360;
            for (let k = 0; k <= 64; k++) {
                const at = ((from + (sweep * k) / 64) * Math.PI) / 180;
                reach.push({ x: c.x + r * Math.cos(at), y: c.y + r * Math.sin(at) });
            }
        }
    }
    const [left, top] = [Math.min(...reach.map((p) => p.x)), Math.max(...reach.map((p) => p.y))];
    const at = (p: Pt): Pt => ({ x: p.x - left, y: top - p.y });
    const layer = (name: string) => ({
        lines: raw.filter((e) => e.layer === name && e.line).map((e): Line => ({ a: at(e.line!.a), b: at(e.line!.b) })),
        arcs: raw.filter((e) => e.layer === name && e.arc).map((e): Arc => ({ c: at(e.arc!.c), r: e.arc!.r, sweep: ((e.arc!.to - e.arc!.from) % 360 + 360) % 360 || 360 })),
    });
    return {
        layers: [...new Set(entities.map((e) => e.layer))].sort(),
        width: Math.max(...reach.map((p) => p.x)) - left, height: top - Math.min(...reach.map((p) => p.y)),
        cut: layer('cuts'), fold: layer('folds'),
    };
}

/** The named sizes of the box, measured off the lines and arcs of a Pacdora DXF. */
function measureDxf(text: string) {
    const { width, height, cut, fold, layers } = readDxf(text);
    const tol = 1e-4;
    const same = (a: number, b: number) => Math.abs(a - b) < tol;
    const distinct = (values: number[]) => values.sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > tol);
    const one = (values: number[], what: string) => {
        const all = distinct(values);
        if (all.length !== 1) throw new Error(`${what}: expected one value, found ${JSON.stringify(all)}`);
        return all[0];
    };
    const [lo, hi] = [(l: Line) => Math.min(l.a.y, l.b.y), (l: Line) => Math.max(l.a.y, l.b.y)];
    const last = (l: Line) => Math.max(l.a.x, l.b.x);
    const level = (l: Line) => same(l.a.y, l.b.y), upright = (l: Line) => same(l.a.x, l.b.x);
    const leftHalf = (l: Line) => last(l) < width / 2;

    // Creases across: tuck, lid and base crease of the upper end. Creases down, left half: wall creases, base, corner flap, wing.
    const [yT, yL, yB] = distinct(fold.lines.filter(level).map((l) => l.a.y));
    const wallCreases = distinct(fold.lines.filter((l) => upright(l) && leftHalf(l) && lo(l) > yB - tol && hi(l) < height - yB + tol).map((l) => l.a.x));
    const [xSide, xBase] = wallCreases.slice(-2);
    const xEnd = one(fold.lines.filter((l) => upright(l) && leftHalf(l) && lo(l) > yL - tol && hi(l) < yB + tol).map((l) => l.a.x), 'corner flap crease');
    const xLid = one(fold.lines.filter((l) => upright(l) && leftHalf(l) && hi(l) < yL + tol).map((l) => l.a.x), 'wing crease');

    // Corner flap: its outer end is the only upright cut between the lid crease and the base crease left of its crease.
    const flapEnds = cut.lines.filter((l) => upright(l) && l.a.x < xEnd - tol && lo(l) > yL - tol && hi(l) < yB + tol);
    const flapEnd = flapEnds.reduce((a, b) => (b.a.x < a.a.x ? b : a));
    const gapArcs = cut.arcs.filter((a) => a.c.x < width / 2 && a.c.y > hi(flapEnd) - tol && a.c.y < yB + tol && same(a.c.x + a.r, xEnd));
    const rootArcs = cut.arcs.filter((a) => a.c.x < width / 2 && a.c.y < height / 2 && same(a.c.y, yL));
    // The inner wall's end: the first level cut under the base crease line, left of the side wall's crease.
    const steps = cut.lines.filter((l) => level(l) && last(l) < xSide + tol && l.a.y > yB - tol && l.a.y < yB + 15);
    // Slots: their inner ends are the upright cuts just inside the base crease.
    const slots = cut.lines.filter((l) => upright(l) && leftHalf(l) && l.a.x > xBase + tol && l.a.x < xBase + 20 && lo(l) > yB - tol && hi(l) < height - yB + tol)
        .sort((a, b) => lo(a) - lo(b));
    const middles = slots.map((l) => (lo(l) + hi(l)) / 2);
    // Slanted cuts of the upper left quarter: the tuck flap's side above the tuck crease, the wing's edges beside the lid.
    const slanted = cut.lines.filter((l) => !level(l) && !upright(l) && leftHalf(l));
    const longest = (all: Line[]) => all.reduce((a, b) => (Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y) > Math.hypot(a.b.x - a.a.x, a.b.y - a.a.y) ? b : a));
    const tuckSide = longest(slanted.filter((l) => hi(l) < yT + 1));
    const wingEdge = longest(slanted.filter((l) => lo(l) > yT - tol && hi(l) < yL + tol && last(l) < xLid + tol));
    const deg = (rise: number, run: number) => (Math.atan(Math.abs(rise) / Math.abs(run)) * 180) / Math.PI;
    const thumb = cut.arcs.filter((a) => same(a.c.x, width / 2) && a.c.y < height / 2);

    return {
        layers,
        sheet: [width, height],
        creases: { tuck: yT, lid: yL, base: yB, side: xSide, baseLeft: xBase, end: xEnd, wing: xLid, all: fold.lines.length },
        cornerFlap: xEnd - flapEnd.a.x,
        gapHeight: yB - hi(flapEnd),
        gapRadius: one(gapArcs.map((a) => a.r), 'gap radius'),
        gapEnds: gapArcs.length,
        lockCount: slots.length,
        lockSpacing: middles[1] - middles[0],
        slotLength: one(slots.map((l) => hi(l) - lo(l)), 'slot length'),
        slotsAbout: (middles[0] + middles.at(-1)!) / 2 - height / 2,
        innerSetback: Math.min(...steps.map((l) => l.a.y)) - yB,
        lidFlap: yT,
        dustAngle: deg(wingEdge.b.y - wingEdge.a.y, wingEdge.b.x - wingEdge.a.x),
        dustRadius: one(cut.arcs.filter((a) => a.c.x < xLid - 1e-3 && a.c.y > yT + tol && a.c.y < yL - 1e-3).map((a) => a.r), 'wing corner radius'),
        backAngle: deg(tuckSide.b.x - tuckSide.a.x, tuckSide.b.y - tuckSide.a.y),
        tuckRadius: one(cut.arcs.filter((a) => a.c.x < width / 2 && a.c.y < yT - 1).map((a) => a.r), 'tuck corner radius'),
        rootRadius: one(rootArcs.map((a) => a.r), 'radius at the crease'),
        stripTop: lo(flapEnd) - yL,
        thumbRadius: one(thumb.map((a) => a.r), 'thumb radius'),
        thumbDepth: one(thumb.map((a) => a.c.y + a.r), 'thumb depth') - yT,
    };
}

describe('Pacdora 156260: every DXF export, both ways, at 0.02 mm', () => {
    it('has the five reference files', () => {
        expect(files.map((f) => /156260-(.+)-reference/.exec(f)![1])).toEqual([
            '180x350x45-e-flute-1.5mm', '211x302x62-e-flute-1.5mm', '260x302x62-e-flute-1.5mm', '260x350x62-e-flute-1.5mm', '260x350x90-e-flute-1.5mm',
        ]);
    });

    it.each(files)('%s', { timeout: 120_000 }, (file) => {
        const result = compareDielineDxf(readFileSync(dir + file, 'utf8'), dielineToDxf(generateDieline(paramsOf(file))), 0.02);
        const layers = result.layers as Record<string, Layer>;
        // 'sampled match' is both ways: no reference line is missing and no line of ours is extra.
        for (const layer of ['cut', 'crease', 'bleed'] as const) expect.soft(layers[layer].status, `${layer} ${JSON.stringify(layers[layer]).slice(0, 600)}`).toBe('sampled match');
        if (process.env.REPORT_156260) {
            const worst = (l: Layer) => Math.max(l.referenceToCandidate.maxMm, l.candidateToReference.maxMm).toFixed(4);
            console.log(`REPORT ${file} | ${worst(layers.cut)} | ${worst(layers.crease)} | ${worst(layers.bleed)}`);
        }
    });

    it('fails on a size that is 0.1 mm out: the comparison is not a formality', { timeout: 120_000 }, () => {
        const file = files.find((f) => f.includes('156260-211x302x62-'))!;
        const reference = readFileSync(dir + file, 'utf8');
        const status = (params: BoxParams) => {
            const layers = compareDielineDxf(reference, dielineToDxf(generateDieline(params)), 0.02).layers as Record<string, Layer>;
            return [layers.cut.status, layers.crease.status, layers.bleed.status];
        };
        expect(status(paramsOf(file))).toEqual(['sampled match', 'sampled match', 'sampled match']);
        expect(status({ ...paramsOf(file), length: 211.1 })).toEqual(['mismatch', 'mismatch', 'mismatch']);
        expect(status({ ...paramsOf(file), width: 302.1 })).toEqual(['mismatch', 'mismatch', 'mismatch']);
        expect(status({ ...paramsOf(file), depth: 62.1 })).toEqual(['mismatch', 'mismatch', 'mismatch']);
        // One flap 0.1 mm short: the cut and the bleed around it no longer match, the creases still do.
        expect(status({ ...paramsOf(file), flapSizes: { cornerFlap: 130.4 } })).toEqual(['mismatch', 'sampled match', 'mismatch']);
        // The thumb cut is an open cut inside the sheet: only the cut layer has it (its crease lies in the tuck crease's line).
        expect(status({ ...paramsOf(file), flapSizes: { thumbRadius: 7.4 } })).toEqual(['mismatch', 'sampled match', 'sampled match']);
    });
});

describe('Pacdora 156260: flap sizes measured off each DXF export itself', () => {
    it('reads the Details panel\'s own numbers off the default export', () => {
        const got = measureDxf(readFileSync(dir + files.find((f) => f.includes('156260-211x302x62-'))!, 'utf8'));
        expect(got.layers).toEqual(['bleeds', 'cuts', 'folds']);
        const panel = Object.fromEntries(info.details.groups.flatMap((g) => [[g.name, g.value], ...(g.fields ?? []).map((f) => [f.code, f.value])])) as Record<string, number>;
        const near = (value: number, want: number, what: string) => expect(Math.abs(value - want), `${what}: file ${value}, panel ${want}`).toBeLessThan(0.002);
        near(got.cornerFlap, panel['Corner flaps'], 'Corner flaps');
        near(got.gapHeight, panel.NY, 'NY');
        near(got.gapRadius, panel.R, 'R');
        expect(got.lockCount).toBe(panel['Locking tabs and slots']);
        // SP is from the middle of one slot to the middle of the next; a slot is half of it long.
        near(got.lockSpacing, panel.SP, 'SP');
        near(got.slotLength, panel.SP / 2, 'slot length');
        near(got.innerSetback, panel.SX, 'SX');
        near(got.lidFlap, panel['Lid side flaps'], 'Lid side flaps');
        near(got.dustAngle, panel.MT, 'MT');
        near(got.dustRadius, panel.MR, 'MR');
        near(got.backAngle, panel.MT1, 'MT1');
        near(got.tuckRadius, panel.MR1, 'MR1');
        near(got.rootRadius, panel.R1, 'R1');
        near(got.thumbDepth, panel['Thumb cut'], 'Thumb cut');
        near(got.thumbRadius, panel.R3, 'R3');
        near(got.sheet[0], 472, 'sheet width');
        near(got.sheet[1], 848, 'sheet height');
    });

    it.each(files)('%s', (file) => {
        const got = measureDxf(readFileSync(dir + file, 'utf8'));
        const params = paramsOf(file);
        const ours = resolveFlaps(params);
        const { drawing: d } = flipTopFolioSheet(params);
        const sheet = generateDieline(params);
        const near = (value: number, want: number, what: string, tol = 0.002) => expect.soft(Math.abs(value - want), `${what}: Pacdora ${value}, ours ${want}`).toBeLessThan(tol);
        if (process.env.REPORT_156260) console.log(`MEASURED ${file} ${JSON.stringify(got)}`);

        near(got.sheet[0], sheet.overallSize.width, 'sheet width');
        near(got.sheet[1], sheet.overallSize.height, 'sheet height');
        // The creases: the Manufacture size stands between them.
        near(got.creases.tuck, d.y.tuck, 'tuck crease');
        near(got.creases.lid, d.y.lid, 'lid crease');
        near(got.creases.base, d.y.base, 'base crease, across');
        near(got.creases.side, d.x.side, 'side wall crease');
        near(got.creases.baseLeft, d.x.base, 'base crease, down');
        near(got.creases.end, d.x.end, 'corner flap crease');
        near(got.creases.wing, d.x.lid, 'wing crease');
        near(got.sheet[0] - 2 * got.creases.baseLeft, params.length, 'length between the base creases');
        near(got.sheet[1] - 2 * got.creases.base, params.width, 'width between the base creases');
        near(got.creases.base - got.creases.lid, params.depth, 'height of the end strip');
        expect.soft(sheet.creasePaths, 'creases').toHaveLength(got.creases.all);

        // Each size of the Details panel, off the file, against the number our panel shows for this size.
        for (const key of ['cornerFlap', 'gapHeight', 'gapRadius', 'lockSpacing', 'innerSetback', 'lidFlap', 'dustRadius', 'tuckRadius', 'rootRadius', 'thumbDepth', 'thumbRadius'] as const) near(got[key], ours[key], key);
        for (const key of ['dustAngle', 'backAngle'] as const) near(got[key], ours[key], key, 0.005);
        expect.soft(got.lockCount, 'lockCount').toBe(ours.lockCount);
        expect.soft(got.gapEnds, 'both ends of the gap are round').toBe(2);
        near(got.slotLength, ours.lockSpacing / 2, 'slot length');
        near(got.slotsAbout, 0, 'slots about the middle of the wall');
        near(got.stripTop, ours.rootRadius, 'end strip starts R1 under the lid crease');
    });

    it('has the rules a size was not used for: found on 211/260 long, 302/350 wide, 62/90 high, checked on 180 × 350 × 45', () => {
        const got = measureDxf(readFileSync(dir + files.find((f) => f.includes('156260-180x350x45-'))!, 'utf8'));
        // Corner flap 2H + slot + tab = 96.5, lid flap H less a board, three slots at W = 350 with SP 100.
        expect([got.cornerFlap, got.lidFlap, got.lockCount, got.lockSpacing].map((v) => Math.round(v * 1000) / 1000)).toEqual([96.5, 43.5, 3, 100]);
        // The one export where the corner flap stops at half the width less a board: 260 × 350 × 90.
        const deep = measureDxf(readFileSync(dir + files.find((f) => f.includes('156260-260x350x90-'))!, 'utf8'));
        expect(Math.round(deep.cornerFlap * 1000) / 1000).toBe(350 / 2 - 1.5);
    });
});

describe('Pacdora 156260: Info panel and material menu at the default size', () => {
    const stocks = Object.entries(info.stocks).map(([name, row]) => [slugOf(name), row] as const);
    /** The thickness our library has for the stocks that have one of their own. */
    const library: Record<string, number> = { 'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55, 'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'art-200g': 0.2, 'art-350g': 0.32 };

    it('has all 21 stocks Pacdora lets this box be made of', () => {
        expect(stocks).toHaveLength(21);
    });

    it("AB-flute: Pacdora's Info sizes at 600 x 230 x 120", () => {
        const ab = { ...onStock('corrugated-ab', 7), length: 600, width: 230, depth: 120 };
        expect(catalogueCaliper(ab, 'corrugated-ab', 7)).toBe(7);
        const { inner, outer } = generateDieline(ab).sizes!;
        expect([inner!.length, inner!.width, inner!.depth]).toEqual([552, 220, 110]);
        expect([outer!.length, outer!.width, outer!.depth]).toEqual([606, 236, 126]);
    });

    it.each(stocks)('%s: thickness, sheet, crease coordinates, inside, outside, crease and cut length', (slug, row) => {
        expect(boxStock(box(), slug), 'on in the menu').toBe('on');
        const thickness = catalogueCaliper(box(), slug, library[slug]);
        expect(thickness, 'thickness').toBe(row.t);
        const r = generateDieline(onStock(slug, thickness!));
        // The label under the sheet, to the last digit.
        expect(formatSheetStatSize('flip-top-boxes-folio', r.overallSize), 'design area').toBe(`${row.designArea[0]} × ${row.designArea[1]}`);
        const cut = bounds(lines([r.cutPath]));
        expect([cut.minX, cut.minY].map((v) => Math.abs(v) < 1e-6), 'sheet starts at the origin').toEqual([true, true]);
        expect([cut.maxX, cut.maxY].map((v) => Math.round(v * 100) / 100), 'cut lines').toEqual(row.cut);
        // Every x and y a crease line starts or ends at, as Pacdora lists them to 0.01 mm.
        const coords = lines(r.creasePaths).flat().flatMap((p) => [p.x, p.y]).sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 0.004);
        expect(coords, 'crease coordinates').toHaveLength(row.creaseCoords.length);
        coords.forEach((v, i) => expect(Math.abs(v - row.creaseCoords[i]), `crease coordinate ${i}: ours ${v}, Pacdora ${row.creaseCoords[i]}`).toBeLessThan(0.0051));
        expect([r.sizes!.inner!.length, r.sizes!.inner!.width, r.sizes!.inner!.depth], 'inside').toEqual(row.inner);
        expect([r.sizes!.outer!.length, r.sizes!.outer!.width, r.sizes!.outer!.depth], 'outside').toEqual(row.outer);
        expect([r.sizes!.knife!.length, r.sizes!.knife!.width, r.sizes!.knife!.depth], 'manufacture').toEqual(info.input);
        expect(Math.abs(total(lines(r.creasePaths)) - row.creaseLength), 'crease length').toBeLessThan(0.01);
        // Pacdora's cut figure is less than the cut lines of its own DXF add up to (E-flute: 4488.86 against 4489.95 in
        // the file, which is our figure): by 0.96 mm on paperboard up to 1.25 mm on A-flute, on all 21 stocks.
        const more = total(lines([r.cutPath])) - row.cutLength;
        expect(more, 'cut length').toBeGreaterThan(0.96);
        expect(more, 'cut length').toBeLessThan(1.27);
        if (process.env.REPORT_156260) console.log(`STOCK ${slug} | ${row.t} | ${row.cut.join(' × ')} | ${cut.maxX.toFixed(2)} × ${cut.maxY.toFixed(2)} | cut +${more.toFixed(3)} | crease ${(total(lines(r.creasePaths)) - row.creaseLength).toFixed(4)}`);
    });

    it('adds up to the cut and crease length of Pacdora\'s own DXF at every reference size', () => {
        for (const file of files) {
            const { cut, fold } = readDxf(readFileSync(dir + file, 'utf8'));
            const length = (layer: typeof cut) => layer.lines.reduce((sum, l) => sum + Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y), 0) + layer.arcs.reduce((sum, a) => sum + (a.r * a.sweep * Math.PI) / 180, 0);
            const r = generateDieline(paramsOf(file));
            expect(Math.abs(total(lines([r.cutPath])) - length(cut)), `${file} cut`).toBeLessThan(0.01);
            expect(Math.abs(total(lines(r.creasePaths)) - length(fold)), `${file} crease`).toBeLessThan(0.001);
            // The Info panel's figure for the default is 1.09 mm less than its own file adds up to.
            if (file.includes('156260-211x302x62-')) expect(length(cut) - info.stocks['e-flute'].cutLength).toBeCloseTo(1.09, 2);
        }
    });

    it('greys out what Pacdora greys out, and shows nothing it does not have', () => {
        expect(info.disabled).toEqual(['120g kraft paperboard(0.14mm)', 'BB-flute', 'BC-flute', 'AB-flute', 'AC-flute', 'AA-flute', 'BCB-flute', 'BAC-flute', 'BAA-flute', 'ACA-flute', 'AAA-flute']);
        expect(boxStock(box(), 'kraft-120g')).toBe('greyed');
        // The double and triple wall grades are greyed on Pacdora; our menu leaves them out. Either way they cannot be picked.
        for (const slug of ['bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa']) expect(boxStock(box(), `corrugated-${slug}`), slug).toBe('none');
        const on = ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom'];
        expect(stocks.map(([slug]) => slug).sort()).toEqual([...on].sort());
    });

    it('opens on 1.5 mm E-flute, is sized by Manufacture and folds as a tray', () => {
        expect(info.defaultStock).toBe('e-flute');
        expect(editorCatalogueMeasurement(box(), 'flip-top-boxes-folio')?.material).toBe('corrugated-e');
        expect(info.mode).toBe('manufacture');
        expect(isManufactureTemplate(box())).toBe(true);
        expect(boxKind(box())).toBe('tray');
        expect(validateParams(box())).toEqual([]);
    });
});

describe('Pacdora 156260: the drawing its editor shows, on six stocks', () => {
    const attr = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];
    function shown(svg: string) {
        const tags = svg.match(/<(path|line|text)\b[^>]*>/g) ?? [];
        const paths = (stroke: string) => tags.filter((t) => t.startsWith('<path') && attr(t, 'stroke') === stroke).map((t) => attr(t, 'd')!);
        return {
            cut: lines(paths('#2028b0')),
            // Where a line of the cut starts and ends: after M and L, and the end of each curve.
            corners: paths('#2028b0').flatMap((d) => [...d.matchAll(/(?:[ML]|Q\s*[-\d.e]+[ ,]+[-\d.e]+[ ,]+)\s*([-\d.e]+)[ ,]+([-\d.e]+)/g)].map((m): Pt => ({ x: Number(m[1]), y: Number(m[2]) }))),
            crease: tags.filter((t) => t.startsWith('<line') && attr(t, 'stroke') === '#fa0000').map((t) => ['x1', 'y1', 'x2', 'y2'].map((k) => Number(attr(t, k)))),
            // The print edge is drawn moved up and left by the bleed.
            bleed: lines(paths('#46ba00')).map((line) => line.map((p) => ({ x: p.x - 5, y: p.y - 5 }))),
            faces: Object.fromEntries(tags.filter((t) => attr(t, 'id')?.startsWith('knifeFace_')).map((t) => [attr(t, 'id')!.slice(10), bounds(lines([attr(t, 'd')!]))])),
            // The three size numbers, each at the middle of its arrow.
            sizes: tags.filter((t) => t.startsWith('<text') && /rotate\(0\) scale\(1, 1\)/.test(t)).map((t) => /translate\(([-\d.]+), ([-\d.]+)\)/.exec(t)!.slice(1).map(Number)),
        };
    }
    /** Pacdora's faces and ours. On paperboard Pacdora has no rim face, and its inner wall includes the tabs. */
    const FACES: Record<string, string[]> = {
        B: ['base'], H: ['end-top'], HL: ['corner-top-left'], HR: ['corner-top-right'], HT: ['lid-top'], HTL: ['wing-top-left'], HTR: ['wing-top-right'], HT1: ['tuck-top'], HT2: ['thumb-top'],
        F: ['end-bottom'], FL: ['corner-bottom-left'], FR: ['corner-bottom-right'], FB: ['lid-bottom'], FBL: ['wing-bottom-left'], FBR: ['wing-bottom-right'], FB1: ['tuck-bottom'], FB2: ['thumb-bottom'],
        BL: ['side-left'], BR: ['side-right'], BL1: ['side-left-roll'], BR1: ['side-right-roll'], BL2: ['side-left-inner', 'side-left-tab-'], BR2: ['side-right-inner', 'side-right-tab-'],
    };

    it('has the six drawings', () => {
        expect(Object.keys(drawings.stocks)).toEqual(['e-flute', 'white-350g', 'white-400g', 'white-210g', 'f-flute', 'a-flute']);
    });

    it.each(Object.entries(drawings.stocks))('%s: cut, creases, print edge, faces and size arrows', { timeout: 120_000 }, (name, row) => {
        const params = onStock(slugOf(name), row.t);
        const result = generateDieline(params);
        const theirs = shown(row.svg);
        const cut = lines([result.cutPath]);

        // Cut lines. Pacdora's screen drawing rounds a corner with two flat curves, not an arc: on a 15 mm corner it
        // lies 0.0045 mm off the arc of its own DXF. Every corner of its drawing is on our cut; in between it stays
        // within 0.01 mm, both ways.
        const gaps = [furthest(theirs.cut, cut), furthest(cut, theirs.cut)];
        expect(gaps[0], 'their cut on ours').toBeLessThan(0.01);
        expect(gaps[1], 'our cut on theirs').toBeLessThan(0.01);
        expect(furthest(theirs.corners.map((corner) => [corner]), cut), 'corners of their cut lines').toBeLessThan(0.002);

        // Creases: the same lines, end for end.
        const ours = lines(result.creasePaths).map((l) => [l[0].x, l[0].y, l.at(-1)!.x, l.at(-1)!.y]);
        expect(ours, 'creases').toHaveLength(theirs.crease.length);
        for (const [x1, y1, x2, y2] of theirs.crease) {
            const off = Math.min(...ours.map(([a, b, c, e]) => Math.min(
                Math.max(Math.abs(a - x1), Math.abs(b - y1), Math.abs(c - x2), Math.abs(e - y2)),
                Math.max(Math.abs(c - x1), Math.abs(e - y1), Math.abs(a - x2), Math.abs(b - y2)),
            )));
            expect(off, `crease ${[x1, y1, x2, y2].join(' ')}`).toBeLessThan(0.002);
        }

        // Print edge, 5 mm out.
        const bleed = lines([result.bleedPath]);
        const bleedGaps = [furthest(theirs.bleed, bleed), furthest(bleed, theirs.bleed)];
        expect(bleedGaps[0], 'their print edge on ours').toBeLessThan(0.005);
        expect(bleedGaps[1], 'our print edge on theirs').toBeLessThan(0.005);
        expect(result.bleed).toBe(5);

        // Faces: Pacdora's 23 on flute and 21 on paperboard, each the size and place of ours.
        const flute = name.endsWith('-flute');
        expect(Object.keys(theirs.faces).sort()).toEqual(Object.keys(FACES).filter((id) => flute || !/^B[LR]1$/.test(id)).sort());
        for (const [id, want] of Object.entries(theirs.faces)) {
            const mine = bounds(result.panels.filter((p) => FACES[id].some((part) => (part.endsWith('-') ? p.id.startsWith(part) : p.id === part))).map((p) => p.polygon));
            for (const side of ['minX', 'minY', 'maxX', 'maxY'] as const) expect(Math.abs(mine[side] - want[side]), `face ${id} ${side}: ours ${mine[side]}, Pacdora ${want[side]}`).toBeLessThan(0.002);
        }

        // Size arrows: Pacdora writes each number at the middle of its arrow.
        const arrows = pickBasicDimensions(result, 'outside', params);
        expect(arrows.map((a) => Math.round(a.valueMm * 1e6) / 1e6)).toEqual([211, 302, 62]);
        const middles = arrows.map((a) => [(a.x1 + a.x2) / 2, (a.y1 + a.y2) / 2]);
        expect(theirs.sizes).toHaveLength(3);
        for (const [x, y] of theirs.sizes) expect(Math.min(...middles.map(([u, v]) => Math.max(Math.abs(u - x), Math.abs(v - y)))), `size number at ${x}, ${y}`).toBeLessThan(0.002);
        if (process.env.REPORT_156260) console.log(`DRAWING ${name} | cut ${gaps.map((g) => g.toFixed(4)).join(' / ')} | print edge ${bleedGaps.map((g) => g.toFixed(4)).join(' / ')}`);
    });
});

describe('Pacdora 156260: Details panel', () => {
    /** The panel's text: "Corner flaps 130.5 , NX 3 , ... ## Locking tabs and slots 2 , ..." */
    const panel = info.details.raw.split(' ## ').map((group) => {
        const [head, ...fields] = group.split(' , ').map((item) => /^(.*?)(?: °)? (-?[\d.]+)$/.exec(item.trim())!.slice(1));
        return { name: head[0], value: Number(head[1]), fields: fields.map(([code, value]) => ({ code, value: Number(value) })) };
    });
    const KEYS: FlapKey[] = ['cornerFlap', 'gapWidth', 'gapHeight', 'gapRadius', 'lockCount', 'lockSpacing', 'innerSetback', 'lidFlap', 'dustAngle', 'dustRadius', 'backAngle', 'tuckRadius', 'rootRadius', 'thumbDepth', 'thumbRadius', 'bleed'];

    it('shows its groups, codes and numbers at the default, each one out of the drawing', () => {
        const mm = resolveFlaps(box());
        const ours = flapGroups(box()).map((g) => ({ name: g.label, value: mm[g.size], fields: g.more.map((f) => ({ code: f.code, value: mm[f.key] })) }));
        expect(ours).toEqual(panel);
        // The same numbers as the fixture's group list, which also says where each one is drawn (it lists NY before NX;
        // the panel's own text, above, has NX first).
        for (const group of info.details.groups) {
            const mine = ours.find((g) => g.name === group.name)!;
            expect(mine.value, group.name).toBe(group.value);
            const byCode = (fields: { code?: string; value: number }[]) => [...fields].sort((a, b) => (a.code ?? '').localeCompare(b.code ?? ''));
            expect(byCode(mine.fields)).toEqual(byCode((group.fields ?? []).map((f) => ({ code: f.code, value: f.value }))));
        }
        const fields = flapFields(box());
        expect([fields.dustAngle.unit, fields.backAngle.unit]).toEqual(['°', '°']);
        expect(flapGroups(box()).flatMap((g) => g.more).find((f) => f.key === 'gapWidth')?.readOnly).toBe(true);
    });

    it.each(Object.entries(drawings.stocks))('%s: the numbers Pacdora shows on this stock', (name, row) => {
        const params = onStock(slugOf(name), row.t);
        const mm = resolveFlaps(params), fields = flapFields(params);
        KEYS.forEach((key, i) => {
            expect(mm[key], key).toBeCloseTo(row.details[i], 9);
            // As it is written in our panel: not rounded away.
            expect(fields[key].value, `${key} as shown`).toBe(row.details[i]);
        });
    });

    it('keeps every number inside its limits (the limits are ours: Pacdora\'s were not read)', () => {
        for (const params of [box(), ...files.map(paramsOf), ...Object.entries(drawings.stocks).map(([name, row]) => onStock(slugOf(name), row.t)), box({ length: 120, width: 80, depth: 40, thickness: 0.4 })]) {
            const fields = flapFields(params);
            for (const key of KEYS) {
                expect(fields[key].min, `${key} min`).toBeLessThanOrEqual(fields[key].value);
                expect(fields[key].max, `${key} max`).toBeGreaterThanOrEqual(fields[key].value);
            }
        }
        const f = flapFields(box());
        const limits = Object.fromEntries(KEYS.map((key) => [key, [f[key].min, f[key].max]]));
        expect(limits).toEqual({
            cornerFlap: [10, 149.5], gapWidth: [3, 3], gapHeight: [1, 12], gapRadius: [0, 1.5], lockCount: [1, 14], lockSpacing: [20, 188], innerSetback: [0, 6.2],
            lidFlap: [10, 60.5], dustAngle: [5, 35], dustRadius: [0, 30.2], backAngle: [0, 30], tuckRadius: [0, 73.4], rootRadius: [0, 3.5], thumbDepth: [2, 30], thumbRadius: [1, 7.5], bleed: [0, 10],
        });
    });

    it('draws a whole sheet at each end of every limit', { timeout: 120_000 }, () => {
        const f = flapFields(box());
        for (const key of KEYS) for (const value of [f[key].min, f[key].max, f[key].min - 50, f[key].max + 500]) {
            const r = generateDieline(box({ flapSizes: { [key]: value } }));
            for (const p of r.panels) for (const q of p.polygon) expect(Number.isFinite(q.x) && Number.isFinite(q.y), `${key} ${value} ${p.id}`).toBe(true);
            expect(r.cutPath, `${key} ${value}`).not.toMatch(/NaN|Infinity/);
            const shown = resolveFlaps(box({ flapSizes: { [key]: value } }))[key];
            // The panel writes a limit cut off at one decimal: the number itself may be up to 0.1 past it.
            expect(shown, `${key} ${value}`).toBeGreaterThan(f[key].min - 0.1);
            expect(shown, `${key} ${value}`).toBeLessThan(f[key].max + 0.1);
        }
    });

    it('gives every number a place on the sheet, but for the count of slots, which Pacdora does not draw', () => {
        const result = generateDieline(box());
        const places = boxFlapPlaces(result, box(), 4, () => 3);
        expect(places.lockCount?.()).toBeNull();
        for (const key of KEYS.filter((k) => k !== 'lockCount')) {
            const place = places[key]?.();
            expect(place, key).toBeTruthy();
            expect(JSON.stringify(place), key).not.toMatch(/NaN|null/);
        }
    });

    /** The labels of one view, as the editor draws them: small ones, six tenths of the usual size. */
    function labelsOf(params: BoxParams) {
        const result = generateDieline(params);
        const font = Math.max(6, Math.max(result.overallSize.width, result.overallSize.height) * 0.029);
        const fields = flapFields(params);
        const word = (key: FlapKey) => {
            const number = fields[key].unit === '°' ? `${fields[key].value}°` : `${fields[key].value} ${fields[key].unit}`;
            return isRadius(key) ? `R ${number}` : number;
        };
        const half = (key: FlapKey) => (word(key).length * 0.58 * font) / 2 + 0.45 * font;
        const places = boxFlapPlaces(result, params, font, half);
        const label = (key: FlapKey) => {
            const place = places[key]!()!;
            // A small label: its text as drawn is up to 1.18 times its measured width (flapAnnotations).
            const [w, h] = [(half(key) * 2 - 0.9 * font) * 0.6 * 1.18 + 0.9 * font * 0.6, font * 0.6 * 1.45];
            return { key, place, font, left: place.at.x - w / 2, right: place.at.x + w / 2, top: place.at.y - h / 2, bottom: place.at.y + h / 2 };
        };
        const groups = flapGroups(params);
        // Pacdora shows the group values together, or one opened group on its own.
        // The count of slots is not drawn.
        const drawn = (key: FlapKey) => !!places[key]?.();
        const views = [groups.map((g) => g.size), ...groups.map((g) => [g.size, ...g.more.map((f) => f.key)])].map((view) => view.filter(drawn));
        return { result, places, label, views, drawing: flipTopFolioSheet(params).drawing };
    }
    const inside = (b: { left: number; right: number; top: number; bottom: number }, p: Pt) => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom;
    const covers = (b: { left: number; right: number; top: number; bottom: number }, place: FlapPlace) => {
        if (place.to && inside(b, place.to)) return true;
        if (!place.line) return false;
        // Any point of the arrow under the label.
        const { a, b: z } = place.line;
        return Array.from({ length: 41 }, (_, i) => ({ x: a.x + ((z.x - a.x) * i) / 40, y: a.y + ((z.y - a.y) * i) / 40 })).some((p) => inside(b, p));
    };

    const boards: [string, BoxParams][] = [
        ...files.map((f): [string, BoxParams] => [/156260-(.+)-reference/.exec(f)![1], paramsOf(f)]),
        ...Object.entries(drawings.stocks).map(([name, row]): [string, BoxParams] => [`211x302x62 ${name}`, onStock(slugOf(name), row.t)]),
        ['120x80x40 0.4 mm paperboard', box({ length: 120, width: 80, depth: 40, thickness: 0.4 })],
    ];
    it.each(boards)('%s: no label over another, none over the arrow or the corner it measures', (_name, params) => {
        const { label, views } = labelsOf(params);
        for (const keys of views) {
            const labels = keys.map(label);
            for (const a of labels) {
                expect(a.place.font, a.key).toBeCloseTo(a.font * 0.6, 9);
                expect(a.place.thin, a.key).toBe(true);
                expect(covers(a, a.place), `${a.key} hides what it measures`).toBe(false);
                for (const b of labels) {
                    if (a.key >= b.key) continue;
                    const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
                    expect(apart, `${a.key} over ${b.key}`).toBe(true);
                    expect(covers(a, b.place), `${a.key} hides the arrow of ${b.key}`).toBe(false);
                }
            }
        }
    });

    it('sets each number at its own flap, where Pacdora draws it', () => {
        // Where: the fixture's group list (one screenshot with the groups closed, one of each opened group, 23 December 2026).
        const { label, places, drawing: d, result } = labelsOf(box());
        const { x, y, marks } = d;
        const part = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        const at = (key: FlapKey) => label(key).place.at;
        const line = (key: FlapKey) => label(key).place.line!;
        const to = (key: FlapKey) => label(key).place.to!;
        const [flap, tuck, wing, thumb, base, end] = ['corner-top-left', 'tuck-top', 'wing-top-left', 'thumb-top', 'base', 'end-top'].map(part);

        // Corner flaps: across the upper left flap from its outer cut to its crease at mid height, the number under the
        // arrow, as far right as NY's arrows leave room (Pacdora: near the arrow's right end).
        expect([y.strip, y.flapFoot]).toEqual([flap.minY, y.base - 3]);
        expect([line('cornerFlap').a, line('cornerFlap').b]).toEqual([{ x: flap.minX, y: (y.strip + y.flapFoot) / 2 }, { x: flap.maxX, y: (y.strip + y.flapFoot) / 2 }]);
        expect(line('cornerFlap').b.x - line('cornerFlap').a.x).toBeCloseTo(130.5, 9);
        expect(at('cornerFlap').y).toBeGreaterThan(line('cornerFlap').a.y);
        expect(label('cornerFlap').right).toBeCloseTo(x.base - 15 - label('cornerFlap').font * 0.6 * 0.45, 6);
        expect(label('cornerFlap').bottom).toBeLessThan(y.flapFoot);
        // NY: in the gap between that flap's lower cut and the top of the left wall, 15 mm left of the base crease; the
        // number right of the arrows.
        expect([line('gapHeight').a, line('gapHeight').b]).toEqual([{ x: x.base - 15, y: y.flapFoot }, { x: x.base - 15, y: y.base }]);
        expect(line('gapHeight').b.y - line('gapHeight').a.y).toBeCloseTo(3, 9);
        expect(label('gapHeight').left).toBeGreaterThan(x.base - 15);
        // NX: at the right corner, across the base crease in the gap; the number above.
        expect((line('gapWidth').a.x + line('gapWidth').b.x) / 2).toBeCloseTo(d.width - x.base, 9);
        expect(line('gapWidth').b.x - line('gapWidth').a.x).toBeCloseTo(3, 9);
        expect(line('gapWidth').a.y).toBeGreaterThan(y.flapFoot);
        expect(line('gapWidth').a.y).toBeLessThan(y.base);
        expect(label('gapWidth').bottom).toBeLessThan(line('gapWidth').a.y);
        // R: a lead from the left base-crease corner going right and down into the base, the number at its end.
        expect(Math.hypot(to('gapRadius').x - (x.end - 1.5), to('gapRadius').y - (y.base - 1.5))).toBeCloseTo(1.5, 9);
        expect(label('gapRadius').left).toBeGreaterThan(base.minX);
        expect(label('gapRadius').top).toBeGreaterThan(base.minY);

        // SP: just right of the left wall's two slots, from the middle of the upper one to the middle of the lower one.
        const slots = d.slots.map(([from, until]) => (from + until) / 2);
        expect([line('lockSpacing').a, line('lockSpacing').b]).toEqual([{ x: x.lid + 4, y: slots[0] }, { x: x.lid + 4, y: slots[1] }]);
        expect(line('lockSpacing').b.y - line('lockSpacing').a.y).toBeCloseTo(120, 9);
        expect(label('lockSpacing').left).toBeGreaterThan(x.lid + 4);
        expect(at('lockSpacing').y).toBeCloseTo((slots[0] + slots[1]) / 2, 9);
        // SX: on the step at the top of the wall's fold strip; the number left of the arrows, above the wall.
        expect([line('innerSetback').a, line('innerSetback').b]).toEqual([{ x: x.roll, y: y.base }, { x: x.roll, y: y.base + 1.5 }]);
        expect(label('innerSetback').right).toBeLessThan(x.roll);
        expect(label('innerSetback').bottom).toBeLessThan(y.base + 1.5);
        // The count is not drawn, as on Pacdora, and is a plain number with no unit.
        expect(places.lockCount?.()).toBeNull();
        expect(flapFields(box()).lockCount.unit).toBe('');

        // Lid side flaps: down the tuck flap from the top cut to its crease, a little right of the middle; number right.
        expect([line('lidFlap').a.y, line('lidFlap').b.y]).toEqual([tuck.minY, tuck.maxY]);
        expect(line('lidFlap').b.y - line('lidFlap').a.y).toBeCloseTo(60.5, 9);
        expect(line('lidFlap').a.x).toBeGreaterThan(x.middle + 7.5);
        expect(line('lidFlap').a.x).toBeLessThan(x.middle + (tuck.maxX - tuck.minX) / 4);
        expect(label('lidFlap').left).toBeGreaterThan(line('lidFlap').a.x);
        // MT: on the wing's lower slanted edge near the lid crease, the number under it, below the wing.
        const [low, foot] = marks.wingEdge;
        expect((to('dustAngle').y - low.y) / (to('dustAngle').x - low.x)).toBeCloseTo((foot.y - low.y) / (foot.x - low.x), 9);
        expect(to('dustAngle').x).toBeGreaterThan((low.x + foot.x) / 2);
        expect(label('dustAngle').top).toBeGreaterThan(wing.maxY);
        // MR: the wing's lower left corner, the number left of the wing at that level.
        expect(to('dustRadius')).toEqual(marks.wingCorner);
        expect(to('dustRadius').x).toBeLessThan(wing.minX + 15);
        expect(to('dustRadius').y).toBeGreaterThan(wing.maxY - 40);
        expect(label('dustRadius').right).toBeLessThan(wing.minX);
        expect(at('dustRadius').y).toBeCloseTo(marks.wingCorner.y, 9);
        // MT1: the tuck flap's slanted left side at two thirds of its height, the number left of the flap.
        expect(to('backAngle')).toEqual(marks.tuckSide);
        expect(to('backAngle').y).toBeCloseTo(tuck.maxY / 3, 9);
        expect(label('backAngle').right).toBeLessThan(to('backAngle').x);
        // MR1: the tuck flap's top left corner, the number up and left of it.
        expect(to('tuckRadius')).toEqual(marks.tuckCorner);
        expect(label('tuckRadius').right).toBeLessThan(to('tuckRadius').x);
        expect(label('tuckRadius').bottom).toBeLessThan(to('tuckRadius').y);
        // R1: the foot of the wing at the lid crease, the number right and down, inside the end strip.
        expect(to('rootRadius')).toEqual(marks.root);
        expect(Math.hypot(to('rootRadius').x - (x.lid - 1), to('rootRadius').y - y.lid)).toBeCloseTo(1, 9);
        expect(label('rootRadius').left).toBeGreaterThan(x.lid);
        expect([label('rootRadius').top > end.minY, label('rootRadius').bottom < end.maxY]).toEqual([true, true]);

        // Thumb cut: down the middle of the cut from the crease, the number under the cut. (Pacdora's two small arrows
        // are read as across the cut; ours measures what the number sets in our drawing, its depth.)
        expect([line('thumbDepth').a, line('thumbDepth').b]).toEqual([{ x: x.middle, y: y.tuck }, { x: x.middle, y: y.tuck + 7.5 }]);
        expect([thumb.minY, Math.round(thumb.maxY * 100) / 100, (thumb.minX + thumb.maxX) / 2]).toEqual([y.tuck, y.tuck + 7.5, x.middle]);
        expect(line('thumbDepth').b.y - line('thumbDepth').a.y).toBeCloseTo(7.5, 9);
        expect(label('thumbDepth').top).toBeGreaterThan(thumb.maxY);
        // R3: at the right of the cut's round end, the number right of the cut on the crease line.
        expect(Math.hypot(to('thumbRadius').x - x.middle, to('thumbRadius').y - thumb.minY)).toBeCloseTo(7.5, 9);
        expect(to('thumbRadius').x).toBeGreaterThan(x.middle);
        expect(label('thumbRadius').left).toBeGreaterThan(thumb.maxX);
        expect(at('thumbRadius').y).toBeCloseTo(y.tuck, 9);
        // Bleed is not drawn by Pacdora; ours is beside the right wall's first tab, outside the sheet.
        expect([line('bleed').a, line('bleed').b]).toEqual([{ x: d.width, y: slots[0] }, { x: d.width + 5, y: slots[0] }]);
        expect(label('bleed').left).toBeGreaterThan(d.width + 5);
    });

    /** The radius of the round corner of a face nearest a point: through three neighbouring points of its outline. */
    function cornerRadius(r: ReturnType<typeof generateDieline>, id: string, near: Pt) {
        const poly = r.panels.find((p) => p.id === id)!.polygon;
        const i = poly.reduce((best, p, k) => (Math.hypot(p.x - near.x, p.y - near.y) < Math.hypot(poly[best].x - near.x, poly[best].y - near.y) ? k : best), 0);
        const [a, b, c] = [poly[(i + poly.length - 1) % poly.length], poly[i], poly[(i + 1) % poly.length]];
        const [ab, bc, ca] = [Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(b.x - c.x, b.y - c.y), Math.hypot(c.x - a.x, c.y - a.y)];
        const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
        return (ab * bc * ca) / (4 * area);
    }
    /** Which faces are not where they are on the box's own drawing. */
    function moved(own: ReturnType<typeof generateDieline>, other: ReturnType<typeof generateDieline>) {
        const names = new Set<string>();
        for (const p of own.panels) {
            const q = other.panels.find((o) => o.id === p.id);
            const same = q && q.polygon.length === p.polygon.length && q.polygon.every((v, i) => Math.abs(v.x - p.polygon[i].x) < 1e-9 && Math.abs(v.y - p.polygon[i].y) < 1e-9);
            if (!same) names.add(p.id.replace(/-(top|bottom|left|right)\b/g, '').replace(/-\d+$/, ''));
        }
        for (const q of other.panels) if (!own.panels.some((p) => p.id === q.id)) names.add(q.id.replace(/-(top|bottom|left|right)\b/g, '').replace(/-\d+$/, ''));
        return [...names].sort();
    }

    it('changes only the part a customer sets, and by the number set', { timeout: 60_000 }, () => {
        const own = generateDieline(box());
        const set = (flapSizes: Partial<Record<FlapKey, number>>) => {
            const params = box({ flapSizes });
            const r = generateDieline(params);
            const part = (id: string) => bounds([r.panels.find((p) => p.id === id)!.polygon]);
            return { r, part, d: flipTopFolioSheet(params).drawing, moved: moved(own, r), sheet: r.overallSize, creases: r.creasePaths.length };
        };
        const sheet = own.overallSize;

        // Corner flaps: shorter flaps, nothing else.
        let got = set({ cornerFlap: 100 });
        expect(got.part('corner-top-left').width).toBeCloseTo(100, 9);
        expect(got.part('corner-bottom-right').width).toBeCloseTo(100, 9);
        expect([got.moved, got.sheet]).toEqual([['corner'], sheet]);
        // NY: the flaps' lower cut, 5 mm above the base crease line; the round end of the gap keeps its radius.
        got = set({ gapHeight: 5 });
        const flapPoints = got.r.panels.find((p) => p.id === 'corner-top-left')!.polygon;
        expect(got.d.y.base - Math.max(...flapPoints.filter((p) => p.x < got.d.x.flap + 1e-6).map((p) => p.y))).toBeCloseTo(5, 9);
        expect([got.moved, got.sheet, got.d.rules.gapRadius]).toEqual([['corner'], sheet, 1.5]);
        // A gap too narrow for its round end: the radius follows.
        expect(set({ gapHeight: 2 }).d.rules.gapRadius).toBe(1);
        // R: the two round ends of the gap, on the flap and on the end strip.
        got = set({ gapRadius: 0.5 });
        expect(cornerRadius(got.r, 'corner-top-left', { x: got.d.x.end, y: got.d.y.flapFoot })).toBeCloseTo(0.5, 6);
        expect(cornerRadius(own, 'corner-top-left', { x: got.d.x.end, y: got.d.y.flapFoot })).toBeCloseTo(1.5, 6);
        expect([got.moved, got.sheet]).toEqual([['corner', 'end'], sheet]);
        // NX is shown, not set.
        expect(set({ gapWidth: 9 }).moved).toEqual([]);
        expect(resolveFlaps(box({ flapSizes: { gapWidth: 9 } })).gapWidth).toBe(3);

        // Slots: three of them, each with its tab; their spacing follows the count until it is set too.
        got = set({ lockCount: 3 });
        expect(got.d.slots).toHaveLength(3);
        expect(got.r.panels.find((p) => p.id === 'side-left')!.hingeGaps).toHaveLength(3);
        expect(resolveFlaps(box({ flapSizes: { lockCount: 3 } })).lockSpacing).toBe(86);
        expect([got.moved, got.sheet, got.creases]).toEqual([['base', 'side-inner'], sheet, own.creasePaths.length + 2]);
        got = set({ lockSpacing: 100 });
        expect(got.d.slots.map(([from, until]) => [(from + until) / 2 - 424, until - from])).toEqual([[-50, 50], [50, 50]]);
        expect([got.moved, got.sheet]).toEqual([['base', 'side-inner'], sheet]);
        // SX: the two ends of the inner wall and of its fold strip.
        got = set({ innerSetback: 4 });
        expect(got.part('side-left-inner').minY - got.part('side-left').minY).toBeCloseTo(4, 9);
        expect([got.moved, got.sheet]).toEqual([['side-inner', 'side-roll'], sheet]);

        // Lid side flaps: the tuck flap's depth and the wings' width; the sheet is shorter by twice the difference.
        got = set({ lidFlap: 50 });
        expect(got.part('tuck-top').height).toBeCloseTo(50, 9);
        expect(got.part('wing-top-left').width).toBeCloseTo(50, 9);
        expect(got.sheet).toEqual({ width: sheet.width, height: sheet.height - 21 });
        expect([got.d.rules.wingAngle, got.d.rules.wingRadius, got.d.rules.tuckAngle, got.d.rules.tuckRadius]).toEqual([20, 15, 15, 15]);
        // MT and MR: the wings only.
        got = set({ dustAngle: 10 });
        const [low, foot] = got.d.marks.wingEdge;
        expect((Math.atan2(foot.y - low.y, foot.x - low.x) * 180) / Math.PI).toBeCloseTo(10, 6);
        expect([got.moved, got.sheet]).toEqual([['wing'], sheet]);
        got = set({ dustRadius: 8 });
        expect(cornerRadius(got.r, 'wing-top-left', got.d.marks.wingCorner)).toBeCloseTo(8, 6);
        expect(cornerRadius(own, 'wing-top-left', flipTopFolioSheet(box()).drawing.marks.wingCorner)).toBeCloseTo(15, 6);
        expect([got.moved, got.sheet]).toEqual([['wing'], sheet]);
        // MT1 and MR1: the tuck flaps (and with the angle the small notch at their foot, which the lid and wing share).
        got = set({ backAngle: 5 });
        const side = [got.d.marks.notch, got.d.marks.tuckSide];
        expect((Math.atan(Math.abs(side[0].x - side[1].x) / Math.abs(side[0].y - side[1].y)) * 180) / Math.PI).toBeCloseTo(5, 6);
        expect([got.moved, got.sheet]).toEqual([['lid', 'tuck', 'wing'], sheet]);
        got = set({ tuckRadius: 8 });
        expect(cornerRadius(got.r, 'tuck-top', got.d.marks.tuckCorner)).toBeCloseTo(8, 6);
        expect(cornerRadius(own, 'tuck-top', flipTopFolioSheet(box()).drawing.marks.tuckCorner)).toBeCloseTo(15, 6);
        expect([got.moved, got.sheet]).toEqual([['tuck'], sheet]);
        // R1: the round at the foot of the wing, and with it the top of the end strip and of the corner flaps.
        got = set({ rootRadius: 3 });
        expect(got.part('corner-top-left').minY - got.d.y.lid).toBeCloseTo(3, 9);
        expect([got.moved, got.sheet]).toEqual([['corner', 'end', 'wing'], sheet]);

        // Thumb cut: deeper with the same round end, or the same depth with a smaller round end.
        got = set({ thumbDepth: 12 });
        // (A round end is drawn in short straight steps: its deepest point is within 0.001 mm.)
        expect([got.part('thumb-top').height, got.part('thumb-top').width].map((v) => Math.round(v * 100) / 100)).toEqual([12, 15]);
        expect([got.moved, got.sheet]).toEqual([['lid', 'thumb'], sheet]);
        got = set({ thumbRadius: 5 });
        expect([got.part('thumb-top').height, got.part('thumb-top').width].map((v) => Math.round(v * 100) / 100)).toEqual([7.5, 10]);
        expect([got.moved, got.sheet]).toEqual([['lid', 'thumb'], sheet]);

        // Bleed: the print edge only.
        got = set({ bleed: 3 });
        expect([got.moved, got.sheet, got.r.bleed, got.r.cutPath === own.cutPath]).toEqual([[], sheet, 3, true]);
        const edge = bounds(lines([got.r.bleedPath]));
        expect([edge.minX, edge.minY, edge.maxX - sheet.width, edge.maxY - sheet.height].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([-3, -3, 3, 3]);
    });
});

describe('Pacdora 156260: size rules and arrows', () => {
    it('marks length across the base, width down it and height up the end strip, where Pacdora does', () => {
        const result = generateDieline(box());
        const part = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        for (const side of ['outside', 'inside'] as const) {
            const dims = pickBasicDimensions(result, side, box());
            expect(dims.map((d) => Math.round(d.valueMm * 100) / 100)).toEqual(info.input);
            expect(dims.map((d) => d.orientation)).toEqual(['horizontal', 'vertical', 'vertical']);
        }
        const [length, width, height] = pickBasicDimensions(result, 'outside', box());
        const [base, end] = [part('base'), part('end-top')];
        // Pacdora: the length 302 / 12 under the base's top edge; the width 0.7 and the height 0.75 of the way along.
        expect([length.x1, length.x2, length.y1]).toEqual([base.minX, base.maxX, base.minY + 302 / 12]);
        expect([width.y1, width.y2, width.x1]).toEqual([base.minY, base.maxY, base.minX + 211 * 0.7]);
        expect([height.y1, height.y2, height.x1]).toEqual([end.minY, end.maxY, base.minX + 211 * 0.75]);
        // The whole sheet: 472 wide and 848 high. (Ours writes the width under the sheet, as on every box; Pacdora above.)
        expect(buildOverallDimensionSpecs(result, 'outside').map((d) => [d.orientation, d.valueMm])).toEqual([['horizontal', 472], ['vertical', 848]]);
    });

    it('exports the same lines as SVG and DXF, labelled with the Manufacture size', () => {
        const result = generateDieline(box());
        const svg = dielineToSvg(result, { params: box() });
        for (const path of [result.cutPath, result.bleedPath, ...result.creasePaths]) expect(svg).toContain(path);
        expect(svg).toContain('Manufacture L 211 × W 302 × H 62 mm');
        const dxf = dielineToDxf(result);
        for (const name of ['CUT', 'FOLD', 'BLEED']) expect(dxf).toContain('\n8\n' + name + '\n');
    });

    it('stays whole at other box sizes and boards', { timeout: 120_000 }, () => {
        for (const [length, width, depth] of [[60, 60, 30], [120, 80, 40], [100, 100, 80], [300, 100, 30], [400, 400, 150], [150, 90, 120], [90, 300, 20], [500, 700, 100]]) {
            for (const [thickness, stock] of [[0.2, 'art-200g'], [0.5, 'white-350g'], [0.8, undefined], [1.5, 'corrugated-e'], [3, 'corrugated-b'], [5, 'corrugated-a']] as const) {
                const params = box({ length, width, depth, thickness, ...(stock ? { measuredEditorStock: stock } : {}) });
                const what = `${length}x${width}x${depth} ${thickness}`;
                if (validateParams(params).length) continue;
                const result = generateDieline(params);
                const ids = new Set(result.panels.map((p) => p.id));
                expect(ids.size, what).toBe(result.panels.length);
                for (const p of result.panels) {
                    if (p.parentId) expect(ids.has(p.parentId), `${what} ${p.id}`).toBe(true);
                    if (p.parentId) expect(p.hinge, `${what} ${p.id}`).toBeTruthy();
                    for (const q of p.polygon) expect(Number.isFinite(q.x) && Number.isFinite(q.y), `${what} ${p.id}`).toBe(true);
                }
                expect(result.cutPath + result.bleedPath + result.creasePaths.join(' '), what).not.toMatch(/NaN|Infinity/);
                // Length, width and height stand between the creases at every size and board.
                const part = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
                expect(part('base').width, what).toBeCloseTo(length, 6);
                expect(part('base').height, what).toBeCloseTo(width, 6);
                expect(part('end-top').height, what).toBeCloseTo(depth, 6);
                expect(result.overallSize.width, what).toBeCloseTo(bounds(lines([result.cutPath])).maxX, 6);
            }
        }
    });
});

describe('Pacdora 156260: folding (its order compared with Pacdora\'s 3D by eye)', () => {
    const cases: [string, BoxParams][] = [
        ...Object.entries(info.stocks).map(([name, row]): [string, BoxParams] => [`211x302x62 ${name}`, onStock(slugOf(name), row.t)]),
        ...files.filter((f) => !f.includes('156260-211x302x62-')).map((f): [string, BoxParams] => [/156260-(.+)-reference/.exec(f)![1], paramsOf(f)]),
        ...([[120, 80, 40], [100, 100, 80], [300, 100, 30], [130, 200, 100], [400, 400, 150]] as const).flatMap(([length, width, depth]) => ([[0.5, 'white-350g'], [1.5, 'corrugated-e']] as const)
            .map(([thickness, stock]): [string, BoxParams] => [`${length}x${width}x${depth} ${stock}`, box({ length, width, depth, thickness, measuredEditorStock: stock })])),
    ];

    it.each(cases)('%s folds with no panel through another', { timeout: 120_000 }, (_name, params) => {
        expect(validateParams(params)).toEqual([]);
        expect(summariseClashes(foldClashes(generateDieline(params).panels, 0.01))).toEqual([]);
    });

    it.each([['211x302x62', box()], ['400x302x80', box({ length: 400, depth: 80 })]] as const)('%s: half way the lids stand with wings and tuck flaps flat in their plane, at three quarters both are turned in, as seen on Pacdora (28 December 2026)', (_name, params) => {
        const result = generateDieline(params);
        const deep = (progress: number, id: string) => {
            const m = panelMatrices(buildFoldTree(result.panels), progress);
            const z = result.panels.find((p) => p.id === id)!.polygon.map((q) => toWorld(q).applyMatrix4(m.get(id)!).z);
            return Math.max(...z) - Math.min(...z);
        };
        for (const v of ['top', 'bottom']) {
            for (const id of [`lid-${v}`, `tuck-${v}`, `wing-${v}-left`, `wing-${v}-right`]) expect(deep(0.5, id), `${id} at half`).toBeLessThan(0.02);
            expect(deep(0.75, `lid-${v}`), `lid ${v} still stands`).toBeLessThan(0.02);
            const flap = deep(1, `lid-${v}`);
            expect(flap).toBeGreaterThan(100);
            // Square on the lid: as deep towards the middle as the flap is high when shut.
            const m = panelMatrices(buildFoldTree(result.panels), 1), y = result.panels.find((p) => p.id === `tuck-${v}`)!.polygon.map((q) => toWorld(q).applyMatrix4(m.get(`tuck-${v}`)!).y);
            expect(deep(0.75, `tuck-${v}`), `tuck ${v} square on its lid`).toBeCloseTo(Math.max(...y) - Math.min(...y), 1);
            for (const s of ['left', 'right']) expect(deep(0.75, `wing-${v}-${s}`), `wing ${v} ${s} turned in`).toBeGreaterThan(20);
        }
    });

    it.each([['E-flute', onStock('corrugated-e', 1.5)], ['350 g white board', onStock('white-350g', 0.5)]] as const)('%s closes into a box: lids level, flaps down, walls upright', (_name, params) => {
        const result = generateDieline(params);
        const d = flipTopFolioSheet(params).drawing;
        const m = panelMatrices(buildFoldTree(result.panels), 1);
        const span = (id: string) => {
            const pts = result.panels.find((p) => p.id === id)!.polygon.map((q) => toWorld(q).applyMatrix4(m.get(id)!));
            const of = (k: 'x' | 'y' | 'z') => [Math.min(...pts.map((v) => v[k])), Math.max(...pts.map((v) => v[k]))];
            return { x: of('x'), y: of('y'), z: of('z') };
        };
        const near = (got: number[], want: number[], what: string, tol = 0.02) => got.forEach((v, i) => expect(Math.abs(v - want[i]), `${what}: ${got} against ${want}`).toBeLessThan(tol));
        // Sheet (x, y) lies at (-x, 0, y) and height is up: the base stays on the ground.
        near(span('base').y, [0, 0], 'base');
        // The end strips stand 62 mm high and the two lids lie level on them, meeting over the middle of the box.
        for (const v of ['top', 'bottom']) {
            near(span(`end-${v}`).y, [0, 62], `end ${v}`);
            near(span(`lid-${v}`).y, [62, 62], `lid ${v}`);
        }
        const middle = d.height / 2;
        expect(span('lid-top').z[1]).toBeLessThanOrEqual(middle);
        expect(span('lid-bottom').z[0]).toBeGreaterThanOrEqual(middle);
        expect(span('lid-bottom').z[0] - span('lid-top').z[1]).toBeLessThan(2);
        // Each tuck flap hangs straight down from its lid's edge, inside the box, clear of the base.
        for (const v of ['top', 'bottom']) {
            const tuck = span(`tuck-${v}`);
            expect(tuck.z[1] - tuck.z[0], `tuck ${v} upright`).toBeLessThan(0.02);
            near([tuck.y[1]], [62], `tuck ${v} hangs from the lid`);
            expect(tuck.y[0], `tuck ${v} clear of the base`).toBeGreaterThan(0);
        }
        // Side walls upright, 62 mm high; the wings and the corner flaps upright inside them.
        for (const s of ['left', 'right']) {
            const wall = span(`side-${s}`);
            expect(wall.x[1] - wall.x[0], `side ${s} upright`).toBeLessThan(0.02);
            // On paperboard the tongue left inside each slot's cut stays on the wall and stands under the base by the slot's width.
            near(wall.y, [d.board.flute ? 0 : -d.board.slot, 62], `side ${s}`);
            for (const v of ['top', 'bottom']) {
                for (const id of [`wing-${v}-${s}`, `corner-${v}-${s}`]) {
                    const flap = span(id);
                    expect(flap.x[1] - flap.x[0], `${id} upright`).toBeLessThan(1);
                    expect(flap.y[0], `${id} above the base`).toBeGreaterThan(-0.02);
                    expect(flap.y[1], `${id} under the lid`).toBeLessThan(62.02);
                }
            }
            // The inner wall comes down inside the box with its tabs through the base crease.
            const inner = span(`side-${s}-inner`);
            expect(inner.y[1], `inner ${s}`).toBeLessThan(62.02);
        }
    });
});
