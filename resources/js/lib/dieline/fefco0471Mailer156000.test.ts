import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { boxFlapPlaces, type FlapPlace } from '@/components/editor/boxFlapPlaces';
import { buildOverallDimensionSpecs, dimensionFontInside, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import type { BoxParams, FlapKey, Pt } from '@/types/design';
import places156000 from '../../fixtures/dielines/fefco-0471-polygonal-mailer-156000-pacdora-details.json';
import info from '../../fixtures/dielines/fefco-0471-polygonal-mailer-156000-pacdora-info.json';
import held from '../../fixtures/dielines/fefco-0471-polygonal-mailer-156000-pacdora-sizes.json';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { boxStock } from '../three/boxStock';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, nodeFoldAngleDeg, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { foldingBoardTop } from './boardRange';
import { boxKind } from './boxKind';
import { catalogueCaliper, drawingForMaterial, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups, isRadius, resolveFlaps } from './flaps';
import { bounds } from './geometry';
import { generateDieline, validateParams } from './index';
import { furthestFrom, ourPiece, pacdoraReading, type Line as Seg } from './pacdoraReading';
import { pacdoraFormSize } from './size';
import { fefco0471Sheet } from './styles/fefco-0471';
import { svgPathToPolylines } from './svgPath';

/** The Details panel's ten numbers, in its order. */
const KEYS: FlapKey[] = ['flapSideBottom', 'fefco0471FrontInset', 'fefco0471SideFlap', 'dust', 'dustRadius', 'lockTab', 'foldOffset', 'fefcoSecondLayerOffset', 'secondOffset', 'bleed'];

/**
 * Pacdora 156000, FEFCO 0471 flip top polygonal mailer. Every expected number in this file is Pacdora's: its own DXF
 * exports (fixtures/dielines/fefco-0471-polygonal-mailer-156000-*-reference.dxf, five sizes on E-flute), what this
 * file measures off those exports itself, its Info and Details panels and the drawing its editor shows on 20 stocks
 * (…-pacdora-info.json) and where its Details tab draws each number (…-pacdora-details.json). Where a number is ours
 * (a limit, a place Pacdora does not draw, the folding) the test says so.
 */
const dir = 'resources/js/fixtures/dielines/';
const files = readdirSync(dir).filter((f) => /^fefco-0471-polygonal-mailer-156000-.*-reference\.dxf$/.test(f)).sort();
const DEFAULT = files.find((f) => f.includes('156000-165x102x83.5-'))!;
type Layer = { status: string; referenceToCandidate: { maxMm: number; at: unknown }; candidateToReference: { maxMm: number; at: unknown } };

/** Our name for a stock of the fixture file. */
const slugOf = (stock: string) => (/^[a-z]+-flute$/.test(stock) ? `corrugated-${stock.split('-')[0]}` : stock);
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'fefco-0471', length: 165, width: 102, depth: 83.5, thickness: 1.5, unit: 'mm', construction: 'folding', ...over });
/** As the editor does it: the stock's own thickness, then the drawing for that stock. */
const onStock = (slug: string, thickness: number, over: Partial<BoxParams> = {}) => drawingForMaterial(box({ thickness, ...over }), slug);

function paramsOf(file: string): BoxParams {
    const m = /156000-([\d.]+)x([\d.]+)x([\d.]+)-(.+)-([\d.]+)mm-reference/.exec(file)!;
    return box({ length: Number(m[1]), width: Number(m[2]), depth: Number(m[3]), thickness: Number(m[5]), measuredEditorStock: slugOf(m[4]) });
}

const stocks = Object.entries(info.entries).map(([name, row]) => [name, slugOf(name), row] as const);
/** The thickness our library has for the stocks that have one of their own. */
const library: Record<string, number> = { 'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55, 'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'art-200g': 0.2, 'art-350g': 0.32 };

const total = (lines: Pt[][]) => lines.reduce((sum, line) => sum + line.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - line[i].x, p.y - line[i].y), 0), 0);
/** Paths as lines; a round is 128 straight pieces per curve command. */
const lines = (paths: string[]): Pt[][] => paths.filter(Boolean).flatMap((d) => svgPathToPolylines(d, { precise: true, arcSegments: 2048 })).map((l) => (l.closed ? [...l.pts, l.pts[0]] : l.pts));
const segs = (all: Pt[][]): Seg[] => all.flatMap((line) => line.slice(1).map((b, i): Seg => [line[i], b])).filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-9);
/** The furthest any point of `from` (every quarter millimetre along it) lies from the lines of `to`. */
const furthest = (from: Pt[][], to: Pt[][]) => furthestFrom(segs(from), segs(to)).gap;

/* ------------------------------------------------------------------------------------------------------------------
 * Reading a Pacdora DXF export here, without the generator: lines, arcs and ellipses, layer by layer, with the
 * sheet's top left corner at the origin and y down, as on the editor's canvas.
 * ---------------------------------------------------------------------------------------------------------------- */
type Line = { a: Pt; b: Pt };
type Arc = { c: Pt; r: number; sweep: number };
type Oval = { c: Pt; rx: number; ry: number; sweep: number };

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
    // Cut and fold lines are lines, arcs and ellipses, and none is skipped: any other kind there fails the test. (The
    // print edge has splines; it is not measured here, the comparison of the whole file covers it.)
    const drawn = entities.filter((e) => e.layer === 'cuts' || e.layer === 'folds');
    const unknown = drawn.filter((e) => !['LINE', 'ARC', 'ELLIPSE'].includes(e.kind)).map((e) => `${e.kind} on ${e.layer}`);
    if (unknown.length) throw new Error(`Unread DXF entities: ${[...new Set(unknown)].join(', ')}`);
    const turn = (from: number, to: number, whole: number) => ((to - from) % whole + whole) % whole || whole;
    // An ellipse: centre, the end of its long axis from the centre, the short axis as a part of the long one.
    const ovalAt = (e: { n: Record<number, number> }, u: number): Pt => ({
        x: e.n[10] + e.n[11] * Math.cos(u) - e.n[21] * e.n[40] * Math.sin(u),
        y: e.n[20] + e.n[21] * Math.cos(u) + e.n[11] * e.n[40] * Math.sin(u),
    });
    const reach: Pt[] = [];
    for (const e of drawn.filter((q) => q.layer === 'cuts')) {
        if (e.kind === 'LINE') reach.push({ x: e.n[10], y: e.n[20] }, { x: e.n[11], y: e.n[21] });
        else if (e.kind === 'ARC') {
            const sweep = turn(e.n[50], e.n[51], 360);
            for (let k = 0; k <= 64; k++) {
                const at = ((e.n[50] + (sweep * k) / 64) * Math.PI) / 180;
                reach.push({ x: e.n[10] + e.n[40] * Math.cos(at), y: e.n[20] + e.n[40] * Math.sin(at) });
            }
        } else {
            const sweep = turn(e.n[41], e.n[42], 2 * Math.PI);
            for (let k = 0; k <= 64; k++) reach.push(ovalAt(e, e.n[41] + (sweep * k) / 64));
        }
    }
    const [left, top] = [Math.min(...reach.map((p) => p.x)), Math.max(...reach.map((p) => p.y))];
    const at = (p: Pt): Pt => ({ x: p.x - left, y: top - p.y });
    const layer = (name: string) => {
        const mine = drawn.filter((e) => e.layer === name);
        return {
            lines: mine.filter((e) => e.kind === 'LINE').map((e): Line => ({ a: at({ x: e.n[10], y: e.n[20] }), b: at({ x: e.n[11], y: e.n[21] }) })),
            arcs: mine.filter((e) => e.kind === 'ARC').map((e): Arc => ({ c: at({ x: e.n[10], y: e.n[20] }), r: e.n[40], sweep: turn(e.n[50], e.n[51], 360) })),
            // The ears' ellipses lie along the sheet: the long axis is level or upright.
            ovals: mine.filter((e) => e.kind === 'ELLIPSE').map((e): Oval => {
                const long = Math.hypot(e.n[11], e.n[21]), level = Math.abs(e.n[11]) > Math.abs(e.n[21]);
                return { c: at({ x: e.n[10], y: e.n[20] }), rx: level ? long : long * e.n[40], ry: level ? long * e.n[40] : long, sweep: (turn(e.n[41], e.n[42], 2 * Math.PI) * 180) / Math.PI };
            }),
        };
    };
    return {
        layers: [...new Set(entities.map((e) => e.layer))].filter(Boolean).sort(),
        width: Math.max(...reach.map((p) => p.x)) - left, height: top - Math.min(...reach.map((p) => p.y)),
        cut: layer('cuts'), fold: layer('folds'),
    };
}

/** The named sizes of the box, measured off the lines, arcs and ellipses of a Pacdora DXF (its left half). */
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
    const [first, last] = [(l: Line) => Math.min(l.a.x, l.b.x), (l: Line) => Math.max(l.a.x, l.b.x)];
    const level = (l: Line) => same(l.a.y, l.b.y), upright = (l: Line) => same(l.a.x, l.b.x);
    const leftHalf = (l: Line) => last(l) < width / 2;
    const long = (l: Line) => Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);

    // Creases across the middle, top to bottom: under the lid's front flap, lid, base at the back, base at the front.
    const across = fold.lines.filter((l) => level(l) && first(l) < width / 2 && last(l) > width / 2).sort((a, b) => a.a.y - b.a.y);
    if (across.length !== 4) throw new Error(`creases across the middle: ${across.length}`);
    const [yFlap, yLid, yBase, yFront] = across.map((l) => l.a.y);
    const xBase = one(across.map(first), 'left end of the creases across');
    // Creases down, left half: the ear's (above the first crease across), the back wall's, the front wall's side flap's.
    const down = fold.lines.filter((l) => upright(l) && leftHalf(l));
    const ear = down.filter((l) => hi(l) < yFlap + tol), back = down.filter((l) => lo(l) > yLid - tol && hi(l) < yBase + tol), side = down.filter((l) => lo(l) > yFront - tol);
    if (ear.length !== 1 || back.length !== 1 || side.length !== 1 || down.length !== 3) throw new Error(`creases down, left half: ${down.length}`);
    // Creases of the left side wall: its top, its foot in two stretches either side of the slot, on flute its rim's.
    const wall = fold.lines.filter((l) => level(l) && leftHalf(l));
    const top = wall.filter((l) => same(l.a.y, lo(back[0]))), foot = wall.filter((l) => same(l.a.y, hi(back[0]))).sort((a, b) => first(a) - first(b));
    const rim = wall.filter((l) => l.a.y < lo(back[0]) - tol);
    if (top.length !== 1 || foot.length !== 2 || rim.length > 1 || top.length + foot.length + rim.length !== wall.length) throw new Error(`creases of the side wall: ${wall.length}`);

    // The left ear: a quarter ellipse from the top of its crease, then a quarter round back to its foot.
    const oval = cut.ovals.filter((o) => o.c.x < width / 2), round = cut.arcs.filter((a) => a.c.x < width / 2);
    if (oval.length !== 1 || round.length !== 1 || cut.ovals.length !== 2 || cut.arcs.length !== 2) throw new Error(`rounds of the cut: ${cut.ovals.length} ellipses, ${cut.arcs.length} arcs`);
    // The floor flap's end: the longest level cut of the left half beside the base.
    const floorEnd = cut.lines.filter((l) => level(l) && leftHalf(l) && l.a.y > yBase + tol && l.a.y < yFront - tol).reduce((a, b) => (long(b) > long(a) ? b : a));
    // The front wall's side flap: its end is the upright cut left of its crease, below the base.
    const flapEnd = cut.lines.filter((l) => upright(l) && leftHalf(l) && lo(l) > yFront - tol && l.a.x < side[0].a.x - tol).reduce((a, b) => (long(b) > long(a) ? b : a));
    // The inner wall's top edge with its tab: the level cuts of the left half above the side wall. The tab's top is the
    // highest of them; its feet are where the two others end.
    const edge = cut.lines.filter((l) => level(l) && leftHalf(l) && l.a.y < lo(back[0]) - tol && l.a.y > yFlap + tol && last(l) < xBase + tol);
    const tabTop = edge.reduce((a, b) => (b.a.y < a.a.y ? b : a));
    const feet = edge.filter((l) => l !== tabTop && !same(l.a.y, tabTop.a.y)).filter((l) => same(l.a.y, Math.min(...edge.filter((q) => q !== tabTop).map((q) => q.a.y)))).sort((a, b) => first(a) - first(b));
    if (feet.length !== 2) throw new Error(`inner wall's top edge: ${feet.length} stretches beside the tab`);
    // The slot: upright cuts that start on the floor flap's crease, between its two stretches.
    const slotEnds = cut.lines.filter((l) => upright(l) && leftHalf(l) && same(lo(l), hi(back[0])) && l.a.x > last(foot[0]) - tol && l.a.x < first(foot[1]) + tol);

    return {
        layers,
        sheet: [width, height],
        creases: fold.lines.length,
        cuts: cut.lines.length + cut.arcs.length + cut.ovals.length,
        length: one(across.map(long), 'length of the creases across'),
        width: yFront - yBase,
        height: yBase - yLid,
        flute: rim.length === 1,
        x: { base: xBase, ear: ear[0].a.x, back: back[0].a.x, front: side[0].a.x, flapEnd: flapEnd.a.x, tabLeft: last(foot[0]), tabRight: first(foot[1]) },
        y: { board: lo(ear[0]), earFoot: hi(ear[0]), lidFront: yFlap, lid: yLid, wallTop: lo(back[0]), wallFoot: hi(back[0]), base: yBase, floorEnd: floorEnd.a.y, front: yFront, frontFlap: lo(side[0]), end: hi(side[0]) },
        // Pacdora's Details values.
        bottomFlap: floorEnd.a.y - hi(back[0]),
        frontInset: side[0].a.x - xBase,
        sideFlap: side[0].a.x - flapEnd.a.x,
        ear: oval[0].rx,
        earRadius: round[0].r,
        tab: first(foot[1]) - last(foot[0]),
        foldOffset: back[0].a.x - xBase,
        secondOffset: yBase - hi(back[0]),
        lidOffset: yFlap - hi(ear[0]),
        // What the board sets.
        rim: rim.length ? lo(back[0]) - rim[0].a.y : 0,
        slot: slotEnds.length ? one(slotEnds.map(long), 'slot depth') : 0,
        slotEnds: slotEnds.length,
        tabFoot: first(feet[1]) - last(feet[0]),
        tabFootY: feet[0].a.y,
        tabHigh: feet[0].a.y - tabTop.a.y,
        slant: (first(feet[1]) - last(feet[0]) - long(tabTop)) / 2,
        // The ear: its ellipse stands on the round's centre line and starts one board under the sheet's top edge.
        earOval: { cx: oval[0].c.x, cy: oval[0].c.y, ry: oval[0].ry, sweep: oval[0].sweep },
        earRound: { cx: round[0].c.x, cy: round[0].c.y, sweep: round[0].sweep },
    };
}

describe('Pacdora 156000: every DXF export, both ways, at 0.02 mm', () => {
    it('has the five reference files', () => {
        expect(files.map((f) => /156000-(.+)-reference/.exec(f)![1])).toEqual([
            '140x90x60-e-flute-1.5mm', '165x102x83.5-e-flute-1.5mm', '200x102x83.5-e-flute-1.5mm', '200x130x100-e-flute-1.5mm', '200x130x83.5-e-flute-1.5mm',
        ]);
    });

    it.each(files)('%s', { timeout: 120_000 }, (file) => {
        const result = compareDielineDxf(readFileSync(dir + file, 'utf8'), dielineToDxf(generateDieline(paramsOf(file))), 0.02);
        const layers = result.layers as Record<string, Layer>;
        // 'sampled match' is both ways: no reference line is missing and no line of ours is extra.
        for (const layer of ['cut', 'crease', 'bleed'] as const) expect.soft(layers[layer].status, `${layer} ${JSON.stringify(layers[layer]).slice(0, 600)}`).toBe('sampled match');
        if (process.env.REPORT_156000) {
            const worst = (l: Layer) => Math.max(l.referenceToCandidate.maxMm, l.candidateToReference.maxMm).toFixed(4);
            console.log(`REPORT ${file} | ${worst(layers.cut)} | ${worst(layers.crease)} | ${worst(layers.bleed)}`);
        }
    });

    it('fails on a size that is 0.1 mm out and on another board: the comparison is not a formality', { timeout: 120_000 }, () => {
        const reference = readFileSync(dir + DEFAULT, 'utf8');
        const status = (params: BoxParams) => {
            const layers = compareDielineDxf(reference, dielineToDxf(generateDieline(params)), 0.02).layers as Record<string, Layer>;
            return [layers.cut.status, layers.crease.status, layers.bleed.status];
        };
        expect(status(paramsOf(DEFAULT))).toEqual(['sampled match', 'sampled match', 'sampled match']);
        expect(status({ ...paramsOf(DEFAULT), length: 165.1 })).toEqual(['mismatch', 'mismatch', 'mismatch']);
        expect(status({ ...paramsOf(DEFAULT), width: 102.1 })).toEqual(['mismatch', 'mismatch', 'mismatch']);
        expect(status({ ...paramsOf(DEFAULT), depth: 83.6 })).toEqual(['mismatch', 'mismatch', 'mismatch']);
        // F-flute and 350 g white board at the same size are other drawings.
        expect(status(onStock('corrugated-f', 1.2))).toEqual(['mismatch', 'mismatch', 'mismatch']);
        expect(status(onStock('white-350g', 0.5))).toEqual(['mismatch', 'mismatch', 'mismatch']);
        // Without a bleed there is no print edge to match.
        expect(status({ ...paramsOf(DEFAULT), flapSizes: { bleed: 4.9 } })).toEqual(['sampled match', 'sampled match', 'mismatch']);
    });
});

describe('Pacdora 156000: flap sizes measured off each DXF export itself', () => {
    /** The Details tab's text: "Folding bottom panel 55 , OF3 3.75 ## Lid side flaps 100.5 , …" */
    const panel = Object.fromEntries(info.details.split(' ## ').flatMap((group) => group.split(' , ').map((item) => /^(.*?) (-?[\d.]+)$/.exec(item.trim())!.slice(1)))
        .map(([name, value]) => [name, Number(value)])) as Record<string, number>;

    it('reads the Details panel\'s own numbers off the default export', () => {
        const got = measureDxf(readFileSync(dir + DEFAULT, 'utf8'));
        expect(got.layers).toEqual(['bleeds', 'cuts', 'folds']);
        const near = (value: number, want: number, what: string) => expect(Math.abs(value - want), `${what}: file ${value}, panel ${want}`).toBeLessThan(0.002);
        near(got.bottomFlap, panel['Folding bottom panel'], 'Folding bottom panel');
        near(got.frontInset, panel.OF3, 'OF3');
        near(got.sideFlap, panel['Lid side flaps'], 'Lid side flaps');
        near(got.ear, panel.TRH, 'TRH');
        near(got.earRadius, panel.TRR, 'TRR');
        near(got.tab, panel['Locking tab width'], 'Locking tab width');
        near(got.foldOffset, panel['Fold offset'], 'Fold offset');
        near(got.secondOffset, panel['Second layer height offset'], 'Second layer height offset');
        near(got.lidOffset, panel['Fold offset 2'], 'Fold offset 2');
        near(got.sheet[0], 366.5, 'sheet width');
        near(got.sheet[1], 455, 'sheet height');
        expect([got.length, got.width, got.height].map((v) => Math.round(v * 1e6) / 1e6)).toEqual(info.input);
        // 60 lines, two arcs and two ellipses are cut; 18 lines are creased.
        expect([got.cuts, got.creases]).toEqual([64, 18]);
    });

    it.each(files)('%s', (file) => {
        const got = measureDxf(readFileSync(dir + file, 'utf8'));
        const params = paramsOf(file);
        const ours = resolveFlaps(params);
        const { drawing: d } = fefco0471Sheet(params);
        const sheet = generateDieline(params);
        const near = (value: number, want: number, what: string, tol = 0.002) => expect.soft(Math.abs(value - want), `${what}: Pacdora ${value}, ours ${want}`).toBeLessThan(tol);
        if (process.env.REPORT_156000) console.log(`MEASURED ${file} ${JSON.stringify(got)}`);

        near(got.sheet[0], sheet.overallSize.width, 'sheet width');
        near(got.sheet[1], sheet.overallSize.height, 'sheet height');
        // The Manufacture size stands between the creases.
        near(got.length, params.length, 'length of the base');
        near(got.width, params.width, 'width between the base creases');
        near(got.height, params.depth, 'height of the back wall');
        expect.soft(sheet.creasePaths, 'creases').toHaveLength(got.creases);
        expect.soft(got.flute, 'a rim on flute').toBe(true);
        // Every upright and level line the drawing is built on.
        for (const key of ['base', 'ear', 'back', 'front', 'flapEnd', 'tabLeft', 'tabRight'] as const) near(got.x[key], d.x[key], `x ${key}`);
        for (const key of ['earFoot', 'lidFront', 'lid', 'wallTop', 'wallFoot', 'base', 'floorEnd', 'front', 'frontFlap'] as const) near(got.y[key], d.y[key], `y ${key}`);
        near(got.y.board, params.thickness, 'the ear starts one board under the top edge');
        near(got.y.end, d.height, 'the side flap creases end at the sheet\'s edge');

        // Each size of the Details panel, off the file, against the number our panel shows for this size.
        near(got.bottomFlap, ours.flapSideBottom, 'Folding bottom panel');
        near(got.frontInset, ours.fefco0471FrontInset, 'OF3');
        near(got.sideFlap, ours.fefco0471SideFlap, 'Lid side flaps');
        near(got.ear, ours.dust, 'TRH');
        near(got.earRadius, ours.dustRadius, 'TRR');
        near(got.tab, ours.lockTab, 'Locking tab width');
        near(got.foldOffset, ours.foldOffset, 'Fold offset');
        near(got.secondOffset, ours.fefcoSecondLayerOffset, 'Second layer height offset');
        near(got.lidOffset, ours.secondOffset, 'Fold offset 2');
        // The same offsets where the drawing uses them a second time.
        near(got.y.wallTop - got.y.lid, ours.fefcoSecondLayerOffset, 'side wall\'s top crease under the lid crease');
        near(got.y.frontFlap - got.y.front, ours.secondOffset, 'front side flap starts a fold offset 2 under the base');
        near(got.x.ear - got.x.base, params.thickness, 'ear crease one board inside the lid\'s corner');

        // Tab, slot and rim: what the board sets.
        near(got.rim, d.board.slot, 'rim of the doubled wall');
        near(got.slot, d.board.slot, 'slot depth');
        expect.soft(got.slotEnds, 'the slot has two ends').toBe(2);
        near(got.tabFoot, ours.lockTab, 'tab at its foot is as wide as the slot');
        near(got.tabHigh, d.board.tabHigh, 'tab height');
        near(got.slant, d.board.slant, 'tab ends lean in');
        near((got.x.tabLeft + got.x.tabRight) / 2, got.x.back / 2, 'slot at the middle of the side wall');
        near(got.tabFootY, d.y.tabFoot, 'inner wall\'s top edge');
        near(got.tabFootY - got.tabHigh, d.y.tabTop, 'top of the tab');
        near(got.y.wallTop - got.rim - got.tabFootY, params.depth - 3 * params.thickness, 'inner wall is three boards lower than the height');

        // The ear: a quarter ellipse about the round's centre line, from one board under the top edge; then a quarter round.
        near(got.earOval.cx, got.x.ear, 'ellipse centre on the ear\'s crease');
        near(got.earOval.cy, got.y.earFoot - got.earRadius, 'ellipse centre level with the round\'s');
        near(got.earOval.ry, got.y.earFoot - got.earRadius - got.y.board, 'ellipse height');
        near(got.earOval.sweep, 90, 'quarter ellipse', 0.01);
        near(got.earRound.cx, got.x.ear - got.ear + got.earRadius, 'round centre');
        near(got.earRound.cy, got.y.earFoot - got.earRadius, 'round centre');
        near(got.earRound.sweep, 90, 'quarter round', 0.01);
    });

    it('has the rules each size was found on: Pacdora\'s own numbers, off its files', () => {
        const got = Object.fromEntries(files.map((f) => [/156000-([\dx.]+)-/.exec(f)![1], measureDxf(readFileSync(dir + f, 'utf8'))]));
        const r = (v: number) => Math.round(v * 1000) / 1000;
        const of = (pick: (m: ReturnType<typeof measureDxf>) => number) => Object.fromEntries(Object.entries(got).map(([size, m]) => [size, r(pick(m))]));
        // A third of the length (140, 165, 200), to the millimetre.
        expect(of((m) => m.bottomFlap)).toEqual({ '140x90x60': 47, '165x102x83.5': 55, '200x102x83.5': 67, '200x130x100': 67, '200x130x83.5': 67 });
        // A third of the width (90, 102, 130), to the millimetre.
        expect(of((m) => m.tab)).toEqual({ '140x90x60': 30, '165x102x83.5': 34, '200x102x83.5': 34, '200x130x100': 43, '200x130x83.5': 43 });
        // Nine tenths of the height (60, 83.5, 100) less two boards, to the millimetre; its round a quarter of it, up.
        expect(of((m) => m.ear)).toEqual({ '140x90x60': 51, '165x102x83.5': 72, '200x102x83.5': 72, '200x130x100': 87, '200x130x83.5': 72 });
        expect(of((m) => m.earRadius)).toEqual({ '140x90x60': 13, '165x102x83.5': 18, '200x102x83.5': 18, '200x130x100': 22, '200x130x83.5': 18 });
        // The width less a board.
        expect(of((m) => m.sideFlap)).toEqual({ '140x90x60': 88.5, '165x102x83.5': 100.5, '200x102x83.5': 100.5, '200x130x100': 128.5, '200x130x83.5': 128.5 });
        // The board alone: the same at every size.
        for (const m of Object.values(got)) expect([m.frontInset, m.foldOffset, m.secondOffset, m.lidOffset, m.rim, m.slot, m.tabHigh, m.slant].map(r)).toEqual([3.75, 0.75, 1.5, 2.5, 5, 5, 3, 1.5]);
    });
});

describe('Pacdora 156000: three sizes read after the rules were written (120 × 80 × 50 and 300 × 200 × 120 on E-flute, 180 × 110 × 70 on B-flute)', () => {
    it.each(held.entries.map((e) => [e.input.join(' × '), e] as const))('%s: sheet, every straight cut, every crease, the ends and radii of the ears', (_name, e) => {
        const [length, width, depth, thickness] = e.input;
        const params = onStock(slugOf(e.stock), thickness, { length, width, depth });
        expect(validateParams(params)).toEqual([]);
        const result = generateDieline(params);
        const theirs = pacdoraReading((e.pieces as Record<string, string>)['0']);
        const ours = ourPiece(result);
        expect(theirs.unread, 'nothing of the reading left out').toEqual([]);
        expect(ours.size, 'sheet').toEqual(e.overall);
        // Creases: the same lines, both ways.
        expect(theirs.crease).toHaveLength(result.creasePaths.length);
        expect(furthestFrom(theirs.crease, ours.crease).gap, 'their creases on ours').toBeLessThan(0.002);
        expect(furthestFrom(ours.crease, theirs.crease).gap, 'our creases on theirs').toBeLessThan(0.002);
        // Straight cuts: every one of theirs on ours; and every straight cut of ours on theirs.
        expect(furthestFrom(theirs.straight, ours.cut).gap, 'their straight cuts on ours').toBeLessThan(0.002);
        const d = fefco0471Sheet(params).drawing;
        const inEar = (q: Pt) => q.y > thickness + 1e-6 && q.y < d.y.earFoot - 1e-6 && (q.x < d.x.ear - 1e-6 || q.x > d.width - d.x.ear + 1e-6);
        const straight = ours.cut.filter(([a, b]) => !inEar(a) && !inEar(b));
        expect(furthestFrom(straight, theirs.straight).gap, 'our straight cuts on theirs').toBeLessThan(0.002);
        expect(theirs.straight.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0), 'as much straight cut').toBeCloseTo(straight.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0), 3);
        // The ears: two quarter rounds of TRR and two of TRH, each between the points our cut has there. The reading
        // has one radius for a round: it writes the ear's quarter ellipse (TRH wide, lower than that) with TRH alone,
        // so only its ends and that radius are held here; its shape is held by the five DXF exports.
        const mm = resolveFlaps(params);
        expect(theirs.rounds.map((r) => r.radius).sort((a, b) => a - b)).toEqual([mm.dustRadius, mm.dustRadius, mm.dust, mm.dust]);
        expect(furthestFrom(theirs.rounds.flatMap((r): Seg[] => [[r.from, r.from], [r.to, r.to]]), ours.cut).gap, 'ends of the rounds').toBeLessThan(0.002);
        for (const r of theirs.rounds.filter((q) => q.radius === mm.dust)) {
            expect(Math.abs(r.from.x - r.to.x), 'the ear is TRH long').toBeCloseTo(mm.dust, 6);
            expect(Math.abs(r.from.y - r.to.y), 'and one board, a fold offset 2 and TRR lower than the height').toBeCloseTo(depth - thickness - mm.secondOffset - mm.dustRadius, 6);
        }
    });

    it('holds the rules the first readings could not tell apart', () => {
        const at = ([length, width, depth, thickness]: number[], stock: string) => resolveFlaps(onStock(slugOf(stock), thickness, { length, width, depth }));
        const got = held.entries.map((e) => at(e.input, e.stock));
        // Off the readings themselves: the floor flap's end, the slot's ends, the ear's rounds.
        expect(got.map((f) => [f.flapSideBottom, f.lockTab, f.dust, f.dustRadius])).toEqual([[40, 27, 42, 11], [60, 37, 57, 15], [100, 67, 105, 27]]);
        // B-flute at 3 mm: slot and rim 9, tab 4.5 high, its ends leaning in 3, fit 4.
        const b = fefco0471Sheet(onStock('corrugated-b', 3, { length: 180, width: 110, depth: 70 })).drawing.board;
        expect([b.slot, b.tabHigh, b.slant, b.fit]).toEqual([9, 4.5, 3, 4]);
        expect(held.entries[1].thicknessRange).toEqual([2.5, 3]);
    });
});

describe('Pacdora 156000: Info panel and material menu at the default size', () => {
    it('has all 20 stocks Pacdora lets this box be made of', () => {
        expect(stocks).toHaveLength(20);
    });

    it.each(stocks)('%s: thickness, sheet, inside, outside, crease and cut length', (name, slug, row) => {
        expect(boxStock(box(), slug), 'on in the menu').toBe('on');
        const thickness = catalogueCaliper(box(), slug, library[slug]);
        expect(thickness, 'thickness').toBe(row.t);
        expect(row.inputs.slice(0, 4), 'the page\'s size fields').toEqual([...info.input, row.t]);
        const r = generateDieline(onStock(slug, thickness!));
        // The label under the sheet, to the last digit.
        expect(formatSheetStatSize('fefco-0471-polygonal-mailer', r.overallSize), 'design area').toBe(`${row.designArea[0]} × ${row.designArea[1]}`);
        const cut = bounds(lines([r.cutPath]));
        expect([cut.minX, cut.minY].map((v) => Math.abs(v) < 1e-6), 'sheet starts at the origin').toEqual([true, true]);
        expect([cut.maxX, cut.maxY].map((v) => Math.round(v * 100) / 100), 'cut lines').toEqual([row.pieces[0].w, row.pieces[0].h]);
        expect(row.pieces, 'one piece').toHaveLength(1);
        expect([r.sizes!.inner!.length, r.sizes!.inner!.width, r.sizes!.inner!.depth], 'inside').toEqual(row.inner);
        expect([r.sizes!.outer!.length, r.sizes!.outer!.width, r.sizes!.outer!.depth], 'outside').toEqual(row.outer);
        expect([r.sizes!.knife!.length, r.sizes!.knife!.width, r.sizes!.knife!.depth], 'manufacture').toEqual(info.input);
        expect(Math.abs(total(lines(r.creasePaths)) - row.creaseLength), 'crease length').toBeLessThan(0.01);
        // Pacdora's cut figure is less than the cut lines of its own DXF add up to (E-flute: 2687.45 against 2688.55 in
        // the file, which is our figure): by 1.01 mm on C-flute up to 1.14 mm on paperboard, on all 20 stocks.
        const more = total(lines([r.cutPath])) - row.cutLength;
        expect(more, 'cut length').toBeGreaterThan(1.01);
        expect(more, 'cut length').toBeLessThan(1.145);
        // 18 creases on flute, 16 on paperboard (no rim).
        expect(r.creasePaths, 'creases').toHaveLength(slug.startsWith('corrugated-') ? 18 : 16);
        if (process.env.REPORT_156000) console.log(`STOCK ${name} | ${row.t} | ${row.designArea.join(' × ')} | ${cut.maxX.toFixed(2)} × ${cut.maxY.toFixed(2)} | cut +${more.toFixed(3)} | crease ${(total(lines(r.creasePaths)) - row.creaseLength).toFixed(4)}`);
    });

    it('adds up to the cut and crease length of Pacdora\'s own DXF at every reference size', () => {
        for (const file of files) {
            const { cut, fold } = readDxf(readFileSync(dir + file, 'utf8'));
            // An ellipse's length: added up along it.
            const along = (o: Oval) => {
                let sum = 0;
                const n = 20000, at = (k: number) => ({ x: o.rx * Math.cos((o.sweep * k * Math.PI) / (180 * n)), y: o.ry * Math.sin((o.sweep * k * Math.PI) / (180 * n)) });
                for (let k = 1; k <= n; k++) sum += Math.hypot(at(k).x - at(k - 1).x, at(k).y - at(k - 1).y);
                return sum;
            };
            const length = (layer: typeof cut) => layer.lines.reduce((sum, l) => sum + Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y), 0) + layer.arcs.reduce((sum, a) => sum + (a.r * a.sweep * Math.PI) / 180, 0)
                + layer.ovals.reduce((sum, o) => sum + along(o), 0);
            const r = generateDieline(paramsOf(file));
            expect(Math.abs(total(lines([r.cutPath])) - length(cut)), `${file} cut`).toBeLessThan(0.01);
            expect(Math.abs(total(lines(r.creasePaths)) - length(fold)), `${file} crease`).toBeLessThan(0.001);
            // The Info panel's figure for the default is 1.1 mm less than its own file adds up to.
            if (file === DEFAULT) expect(length(cut) - info.entries['e-flute'].cutLength).toBeCloseTo(1.1, 1);
        }
    });

    it('greys out what Pacdora greys out, and shows nothing it does not have', () => {
        expect(info.disabled).toEqual(['120g kraft paperboard(0.14mm)', 'A-flute', 'BB-flute', 'BC-flute', 'AB-flute', 'AC-flute', 'AA-flute', 'BCB-flute', 'BAC-flute', 'BAA-flute', 'ACA-flute', 'AAA-flute']);
        expect(boxStock(box(), 'kraft-120g')).toBe('greyed');
        // A-flute and the double and triple wall grades are greyed on Pacdora; our menu leaves them out. Either way they cannot be picked.
        for (const slug of ['a', 'bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa']) expect(boxStock(box(), `corrugated-${slug}`), slug).not.toBe('on');
        const on = ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-custom'];
        expect(stocks.map(([, slug]) => slug).sort()).toEqual([...on].sort());
    });

    it('opens on 1.5 mm E-flute, is sized by Manufacture and folds as a tray', () => {
        expect(info.defaultStock).toBe('e-flute');
        expect(editorCatalogueMeasurement(box(), 'fefco-0471-polygonal-mailer')?.material).toBe('corrugated-e');
        expect(info.mode).toBe('manufacture');
        expect(isManufactureTemplate(box())).toBe(true);
        expect(boxKind(box())).toBe('tray');
        expect(validateParams(box())).toEqual([]);
    });
});

describe('Pacdora 156000: the drawing its editor shows, on all 20 stocks', () => {
    const attr = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];
    function shown(svg: string) {
        const tags = svg.match(/<(path|line|text)\b[^>]*>/g) ?? [];
        const paths = (stroke: string) => tags.filter((t) => t.startsWith('<path') && attr(t, 'stroke') === stroke).map((t) => attr(t, 'd')!);
        return {
            cutPaths: paths('#2028b0'),
            cut: lines(paths('#2028b0')),
            // Where a line of the cut starts and ends: after M and L, and the end of each round.
            corners: paths('#2028b0').flatMap((d) => [...d.matchAll(/(?:[ML]|A\s*[-\d.e]+[ ,]+[-\d.e]+[ ,]+[-\d.e]+[ ,]+[01][ ,]+[01][ ,]+)\s*([-\d.e]+)[ ,]+([-\d.e]+)/g)].map((m): Pt => ({ x: Number(m[1]), y: Number(m[2]) }))),
            crease: tags.filter((t) => t.startsWith('<line') && attr(t, 'stroke') === '#fa0000').map((t) => ['x1', 'y1', 'x2', 'y2'].map((k) => Number(attr(t, k)))),
            // The print edge is drawn moved up and left by the bleed.
            bleed: lines(paths('#46ba00')).map((line) => line.map((p) => ({ x: p.x - 5, y: p.y - 5 }))),
            faces: Object.fromEntries(tags.filter((t) => attr(t, 'id')?.startsWith('knifeFace_')).map((t) => [attr(t, 'id')!.slice(10), bounds(lines([attr(t, 'd')!]))])),
            // The three size numbers, each at the middle of its arrow.
            sizes: tags.filter((t) => t.startsWith('<text') && /rotate\(0\) scale\(1, 1\)/.test(t)).map((t) => /translate\(([-\d.]+), ([-\d.]+)\)/.exec(t)!.slice(1).map(Number)),
        };
    }
    /** Pacdora's faces and ours. On paperboard Pacdora has no rim face, and its inner wall includes the tab. */
    const FACES: Record<string, string[]> = {
        T: ['lid-front'], TL: ['ear-left'], TR: ['ear-right'], HT: ['lid'], H: ['back'], HB: ['base'], F: ['front'], FL: ['front-flap-left'], FR: ['front-flap-right'],
        L: ['inner-left', 'tab-left'], R: ['inner-right', 'tab-right'], HLT: ['rim-left'], HRT: ['rim-right'], HL: ['wall-left'], HR: ['wall-right'], HLB: ['floor-left'], HRB: ['floor-right'],
    };

    it.each(stocks)('%s: cut, creases, print edge, faces and size arrows', { timeout: 120_000 }, (name, slug, row) => {
        const params = onStock(slug, row.t);
        const result = generateDieline(params);
        expect(row.svgs, 'one drawing').toHaveLength(1);
        const theirs = shown(row.svgs[0]);
        const cut = lines([result.cutPath]);
        const flute = slug.startsWith('corrugated-');

        // Cut lines: every corner of Pacdora's drawing is on our cut; in between the two stay within 0.02 mm, both ways.
        const gaps = [furthest(theirs.cut, cut), furthest(cut, theirs.cut)];
        expect(gaps[0], 'their cut on ours').toBeLessThan(0.02);
        expect(gaps[1], 'our cut on theirs').toBeLessThan(0.02);
        expect(furthestFrom(theirs.corners.map((corner): Seg => [corner, corner]), segs(cut)).gap, 'corners of their cut lines').toBeLessThan(0.002);
        // The same number of cuts: the outline and, on flute, two slots cut out whole; four open cuts, and on paperboard
        // the two slots cut on three sides.
        const count = (all: ReturnType<typeof svgPathToPolylines>) => [all.filter((l) => l.closed).length, all.filter((l) => !l.closed).length];
        const [ourCuts, theirCuts] = [count(svgPathToPolylines(result.cutPath)), count(theirs.cutPaths.flatMap((d) => svgPathToPolylines(d)))];
        expect(ourCuts, 'closed and open cuts').toEqual(flute ? [3, 4] : [1, 6]);
        expect(theirCuts[0] + theirCuts[1], 'as many cuts as Pacdora draws').toBe(ourCuts[0] + ourCuts[1]);
        expect(Math.abs(total(cut) - total(theirs.cut)), 'cut length of the two drawings').toBeLessThan(0.01);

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
        expect(bleedGaps[0], 'their print edge on ours').toBeLessThan(0.02);
        expect(bleedGaps[1], 'our print edge on theirs').toBeLessThan(0.02);
        expect(result.bleed).toBe(5);

        // Faces: Pacdora's 17 on flute and 15 on paperboard, each the size and place of ours.
        expect(Object.keys(theirs.faces).sort()).toEqual(Object.keys(FACES).filter((id) => flute || !/^H[LR]T$/.test(id)).sort());
        for (const [id, want] of Object.entries(theirs.faces)) {
            const mine = bounds(result.panels.filter((p) => FACES[id].includes(p.id)).map((p) => p.polygon));
            for (const side of ['minX', 'minY', 'maxX', 'maxY'] as const) expect(Math.abs(mine[side] - want[side]), `face ${id} ${side}: ours ${mine[side]}, Pacdora ${want[side]}`).toBeLessThan(0.002);
        }
        // Ours are 17 on both: on paperboard the tab is a piece of its own (it is bent back while its wall is turned over).
        expect(result.panels, 'our pieces of board').toHaveLength(17);

        // Size arrows: Pacdora writes each number at the middle of its arrow.
        const arrows = pickBasicDimensions(result, 'outside', params);
        expect(arrows.map((a) => Math.round(a.valueMm * 1e6) / 1e6)).toEqual([165, 102, 83.5]);
        expect(row.inputs.slice(14), 'the numbers on Pacdora\'s canvas').toEqual([165, 83.5, 102]);
        const middles = arrows.map((a) => [(a.x1 + a.x2) / 2, (a.y1 + a.y2) / 2]);
        expect(theirs.sizes).toHaveLength(3);
        for (const [x, y] of theirs.sizes) expect(Math.min(...middles.map(([u, v]) => Math.max(Math.abs(u - x), Math.abs(v - y)))), `size number at ${x}, ${y}`).toBeLessThan(0.002);
        if (process.env.REPORT_156000) console.log(`DRAWING ${name} | cut ${gaps.map((g) => g.toFixed(4)).join(' / ')} | print edge ${bleedGaps.map((g) => g.toFixed(4)).join(' / ')}`);
    });

    it('fails on another stock\'s drawing: the comparison is not a formality', () => {
        const theirs = shown(info.entries['e-flute'].svgs[0]);
        for (const [slug, t] of [['corrugated-n', 1], ['corrugated-b', 3], ['white-350g', 0.5]] as const) {
            const result = generateDieline(onStock(slug, t));
            expect(furthest(theirs.cut, lines([result.cutPath])), `${slug} cut`).toBeGreaterThan(0.2);
            expect(furthest(theirs.bleed, lines([result.bleedPath])), `${slug} print edge`).toBeGreaterThan(0.2);
        }
        // And on a size 0.1 mm out.
        const result = generateDieline(onStock('corrugated-e', 1.5, { length: 165.1 }));
        expect(furthest(theirs.cut, lines([result.cutPath]))).toBeGreaterThan(0.04);
        expect(furthest(theirs.bleed, lines([result.bleedPath]))).toBeGreaterThan(0.04);
    });
});

describe('Pacdora 156000: Details panel', () => {
    /** The panel's text: "Folding bottom panel 55 , OF3 3.75 ## Lid side flaps 100.5 , TRH 72 , TRR 18 ## …" */
    const panel = info.details.split(' ## ').map((group) => {
        const [head, ...fields] = group.split(' , ').map((item) => /^(.*?) (-?[\d.]+)$/.exec(item.trim())!.slice(1));
        return { name: head[0], value: Number(head[1]), fields: fields.map(([code, value]) => ({ code, value: Number(value) })) };
    });
    /** Our name of each number, in Pacdora's order (the order of inputs[4:14]). */

    it('shows its groups, codes and numbers at the default, each one out of the drawing', () => {
        const mm = resolveFlaps(box());
        const ours = flapGroups(box()).map((g) => ({ name: g.label, value: mm[g.size], fields: g.more.map((f) => ({ code: f.code, value: mm[f.key] })) }));
        expect(ours).toEqual(panel);
        expect(flapGroups(box()).flatMap((g) => [g.size, ...g.more.map((f) => f.key)])).toEqual(KEYS);
        // The fixture that says where each number is drawn lists the same ten, in the same order.
        expect(places156000.groups).toEqual(panel.flatMap((g) => [g.name, ...g.fields.map((f) => f.code)]));
        expect(info.entries['e-flute'].inputs.slice(4, 14)).toEqual(panel.flatMap((g) => [g.value, ...g.fields.map((f) => f.value)]));
    });

    it.each(stocks)('%s: the ten numbers Pacdora shows on this stock', (_name, slug, row) => {
        const params = onStock(slug, row.t);
        const mm = resolveFlaps(params), fields = flapFields(params);
        const theirs = row.inputs.slice(4, 14);
        expect(theirs).toHaveLength(10);
        KEYS.forEach((key, i) => {
            expect(Math.abs(mm[key] - theirs[i]), `${key}: ours ${mm[key]}, Pacdora ${theirs[i]}`).toBeLessThan(0.0051);
            // As it is written in our panel, to the last digit Pacdora writes.
            expect(fields[key].value, `${key} as shown`).toBe(theirs[i]);
            expect(fields[key].unit, key).toBe('mm');
        });
    });

    it('fails on another stock\'s numbers: the comparison is not a formality', () => {
        const shownOn = (slug: string, t: number) => KEYS.map((key) => flapFields(onStock(slug, t))[key].value);
        expect(shownOn('corrugated-e', 1.5)).toEqual(info.entries['e-flute'].inputs.slice(4, 14));
        expect(shownOn('corrugated-f', 1.2)).not.toEqual(info.entries['e-flute'].inputs.slice(4, 14));
        expect(shownOn('white-350g', 0.5)).not.toEqual(info.entries['white-400g'].inputs.slice(4, 14));
        // A size 1 mm longer has a longer floor flap from 166 mm on (a third of the length, to the millimetre).
        expect(flapFields(onStock('corrugated-e', 1.5, { length: 167 })).flapSideBottom.value).toBe(56);
    });

    // Before 31 December 2026 the numbers could not be typed here: a design saved then may carry one or more the box never followed.
    it('draws a design saved without typed numbers, or with only some of the nine, as it was drawn before', { timeout: 120_000 }, () => {
        for (const params of [box(), paramsOf(files[0]), onStock('white-350g', 0.5), onStock('corrugated-b', 3)]) {
            const own = resolveFlaps(params), sheet = generateDieline(params), shown = flapFields(params);
            for (const key of KEYS.filter((k) => k !== 'bleed')) {
                for (const value of [0, own[key] / 2, own[key] + 7]) {
                    const set = { ...params, flapSizes: { [key]: value } };
                    expect(resolveFlaps(set)[key], `${key} set to ${value}`).toBe(own[key]);
                    expect(flapFields(set)[key], `${key} set to ${value}, as shown`).toEqual(shown[key]);
                    const drawn = generateDieline(set);
                    expect([drawn.cutPath, drawn.bleedPath, drawn.creasePaths.join(' ')], `${key} set to ${value}`).toEqual([sheet.cutPath, sheet.bleedPath, sheet.creasePaths.join(' ')]);
                }
            }
        }
        // All of them can be typed.
        expect(flapGroups(box()).flatMap((g) => g.more).map((f) => [f.code, !!f.readOnly])).toEqual([['OF3', false], ['TRH', false], ['TRR', false]]);
    });

    // The page's field: 5 to 10 on E-flute, 3 to 10 on white (typed, 31 December 2026). What was saved under that is drawn as saved.
    it('sets the bleed to 10 mm at most, and nothing else with it', () => {
        const f = flapFields(box()), paper = flapFields(box({ thickness: 0.5 }));
        expect([f.bleed.value, f.bleed.min, f.bleed.max]).toEqual([5, 5, 10]);
        expect([paper.bleed.min, paper.bleed.max]).toEqual([3, 10]);
        const own = generateDieline(box());
        for (const value of [0, 3, 10, 25, -4]) {
            const r = generateDieline(box({ flapSizes: { bleed: value } }));
            const bleed = Math.max(0, Math.min(10, value));
            expect(r.bleed, `bleed ${value}`).toBe(bleed);
            expect(r.cutPath).toBe(own.cutPath);
            expect(r.creasePaths).toEqual(own.creasePaths);
            if (!bleed) expect(r.bleedPath).toBe('');
            else {
                // The print edge is that far from the cut's outline: on its straight runs exactly, at a corner up to a mitre.
                const edge = bounds(lines([r.bleedPath]));
                expect([edge.minX, edge.minY, edge.maxX, edge.maxY].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([-bleed, -bleed, 366.5 + bleed, 455 + bleed]);
            }
        }
    });

    it('gives every number a place on the sheet', () => {
        const result = generateDieline(box());
        const places = boxFlapPlaces(result, box(), 4, () => 3);
        for (const key of KEYS) {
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
            const number = `${fields[key].value} ${fields[key].unit}`;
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
        const views = [groups.map((g) => g.size), ...groups.map((g) => [g.size, ...g.more.map((f) => f.key)])];
        return { result, places, label, views, drawing: fefco0471Sheet(params).drawing };
    }
    type Box = { left: number; right: number; top: number; bottom: number };
    const inside = (b: Box, p: Pt) => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom;
    const covers = (b: Box, place: FlapPlace) => {
        if (place.to && inside(b, place.to)) return true;
        if (!place.line) return false;
        // Any point of the arrow under the label.
        const { a, b: z } = place.line;
        return Array.from({ length: 41 }, (_, i) => ({ x: a.x + ((z.x - a.x) * i) / 40, y: a.y + ((z.y - a.y) * i) / 40 })).some((p) => inside(b, p));
    };

    /** Every number typed at its least, at its most, or some of them. */
    const typed = (params: BoxParams, how: 'min' | 'max' | Partial<Record<FlapKey, number>>): BoxParams => {
        const fields = flapFields(params), nine = KEYS.filter((k) => k !== 'bleed');
        return { ...params, flapSizes: Object.fromEntries(nine.map((k) => [k, typeof how === 'string' ? fields[k][how] : how[k] ?? fields[k].value])) };
    };
    const boards: [string, BoxParams][] = [
        ...files.map((f): [string, BoxParams] => [/156000-(.+)-reference/.exec(f)![1], paramsOf(f)]),
        ...stocks.map(([name, slug, row]): [string, BoxParams] => [`165x102x83.5 ${name}`, onStock(slug, row.t)]),
        ['120x80x40 0.4 mm paperboard', box({ length: 120, width: 80, depth: 40, thickness: 0.4 })],
        ['100x100x100 E-flute', box({ length: 100, width: 100, depth: 100, measuredEditorStock: 'corrugated-e' })],
        ['400x300x60 B-flute', box({ length: 400, width: 300, depth: 60, thickness: 3, measuredEditorStock: 'corrugated-b' })],
        ...([['165x102x83.5', {}], ['300x200x120', { length: 300, width: 200, depth: 120 }], ['90x60x40', { length: 90, width: 60, depth: 40 }], ['500x150x60', { length: 500, width: 150, depth: 60 }]] as const).flatMap(([name, size]): [string, BoxParams][] => [
            [`${name}, every number at its least`, typed(box(size), 'min')], [`${name}, every number at its most`, typed(box(size), 'max')],
            [`${name}, the widest tab over the shortest floor flap`, typed(box(size), { lockTab: 999, flapSideBottom: 0 })], [`${name}, the shortest ear`, typed(box(size), { dust: 0 })],
        ]),
    ];
    it('has seven views: every group shut, and each of the seven groups opened on its own', () => {
        const { views } = labelsOf(box());
        expect(views).toEqual([
            ['flapSideBottom', 'fefco0471SideFlap', 'lockTab', 'foldOffset', 'fefcoSecondLayerOffset', 'secondOffset', 'bleed'],
            ['flapSideBottom', 'fefco0471FrontInset'], ['fefco0471SideFlap', 'dust', 'dustRadius'], ['lockTab'], ['foldOffset'], ['fefcoSecondLayerOffset'], ['secondOffset'], ['bleed'],
        ]);
    });

    it.each(boards)('%s: no label over another, none over the arrow or the corner it measures', (_name, params) => {
        const { label, views, result } = labelsOf(params);
        const cut = segs(lines([result.cutPath]));
        for (const keys of views) {
            const labels = keys.map(label);
            for (const a of labels) {
                expect(a.place.font, a.key).toBeCloseTo(a.font * 0.6, 9);
                expect(a.place.thin, a.key).toBe(true);
                expect(covers(a, a.place), `${a.key} hides what it measures`).toBe(false);
                // Nor over the cut its arrow runs between: no end of the arrow is under the label.
                if (a.place.line) for (const end of [a.place.line.a, a.place.line.b]) expect(inside(a, end), `${a.key} over the end of its arrow`).toBe(false);
                for (const b of labels) {
                    if (a.key >= b.key) continue;
                    const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
                    expect(apart, `${a.key} over ${b.key}`).toBe(true);
                    expect(covers(a, b.place), `${a.key} hides the arrow of ${b.key}`).toBe(false);
                    expect(covers(b, a.place), `${b.key} hides the arrow of ${a.key}`).toBe(false);
                }
            }
            // Each arrow's two ends are on the lines it measures between: a cut or a crease (the bleed's outer end is on the print edge).
            const drawn = [...cut, ...segs(lines(result.creasePaths))];
            for (const a of labels) {
                if (!a.place.line) continue;
                // The bleed's outer end is on the print edge; the ear's length is drawn along the sheet's top edge, its far
                // end straight above the end of the ear.
                const ends: Seg[] = (a.key === 'bleed' || a.key === 'dust' ? [a.place.line.a] : [a.place.line.a, a.place.line.b]).map((p): Seg => [p, p]);
                // An arrow drawn 3.9 mm beside the crease or cut it measures along ends that far from the line's end.
                expect(furthestFrom(ends, drawn).gap, `${a.key}: ends of the arrow`).toBeLessThan(3.9 + 1e-6);
            }
        }
    });

    it('sets each number at its own flap, where Pacdora draws it', () => {
        // Where: the fixture (one reading with the groups shut, one of each group that opens, 24 December 2026).
        const { label, drawing: d, result } = labelsOf(box());
        const part = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        const theirs = [...places156000.closed, ...Object.values(places156000.opened).flat()];
        const NAMES: Record<string, FlapKey> = {
            'Folding bottom panel': 'flapSideBottom', OF3: 'fefco0471FrontInset', 'Lid side flaps': 'fefco0471SideFlap', TRH: 'dust', TRR: 'dustRadius',
            'Locking tab width': 'lockTab', 'Fold offset': 'foldOffset', 'Second layer height offset': 'fefcoSecondLayerOffset', 'Fold offset 2': 'secondOffset',
        };
        // Every number Pacdora draws is read here: all but the bleed, which it does not draw.
        expect([...new Set(theirs.map((t) => t.name))].sort()).toEqual(Object.keys(NAMES).sort());
        const mm = resolveFlaps(box());
        for (const { name, value, arrow, text } of theirs) {
            const key = NAMES[name];
            const mine = label(key);
            expect(mm[key], `${name}: the number`).toBe(value);
            const [x1, y1, x2, y2] = arrow;
            const centre = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
            const number = { x: (text[0] + text[2]) / 2, y: (text[1] + text[3]) / 2 };
            if (key === 'dustRadius') {
                // A slanted arrow at the round corner of the right ear: ours points at the middle of that round, inside
                // Pacdora's arrow box, and the number is at its outer end, right of the ear.
                const to = mine.place.to!;
                expect(to.x, name).toBeGreaterThan(x1);
                expect(to.x, name).toBeLessThan(x2);
                expect(to.y, name).toBeGreaterThan(y1);
                expect(to.y, name).toBeLessThan(y2);
                expect(Math.hypot(to.x - (d.width - d.marks.earCentre.x), to.y - d.marks.earCentre.y), name).toBeCloseTo(value, 9);
                expect(number.x, name).toBeGreaterThan(centre.x);
                expect(mine.left, name).toBeGreaterThan(to.x);
                expect(mine.place.at.y, name).toBeGreaterThan(y1);
                expect(mine.place.at.y, name).toBeLessThan(y2);
                continue;
            }
            const { a, b } = mine.place.line!;
            // An upright arrow's box is about 5 mm wide and as high as it measures; a level one the other way round.
            const upright = y2 - y1 > x2 - x1;
            // The measured length is the number itself; an arrow for less than 5 mm is drawn longer than it measures,
            // about the same middle.
            expect(Math.hypot(b.x - a.x, b.y - a.y), `${name}: arrow length`).toBeCloseTo(value, 9);
            expect(Math.abs((a.x + b.x) / 2 - centre.x), `${name}: arrow across, ours ${(a.x + b.x) / 2}, Pacdora ${centre.x}`).toBeLessThan(0.011);
            expect(Math.abs((a.y + b.y) / 2 - centre.y), `${name}: arrow down, ours ${(a.y + b.y) / 2}, Pacdora ${centre.y}`).toBeLessThan(0.011);
            expect(upright ? a.x === b.x : a.y === b.y, `${name}: ${upright ? 'upright' : 'level'}`).toBe(true);
            if (value >= 5) expect(upright ? [a.y, b.y] : [a.x, b.x], `${name}: arrow ends`).toEqual(upright ? [y1, y2] : [x1, x2]);
            // The number on the side of the arrow Pacdora writes it: right of it, under it or above it.
            const [dx, dy] = [number.x - centre.x, number.y - centre.y];
            if (Math.abs(dx) > Math.abs(dy)) expect(mine.left, `${name}: number right of the arrow`).toBeGreaterThan(Math.max(a.x, b.x));
            else if (dy > 0) expect(mine.top, `${name}: number under the arrow`).toBeGreaterThan(Math.max(a.y, b.y));
            else expect(mine.bottom, `${name}: number above the arrow`).toBeLessThan(Math.min(a.y, b.y));
            // Centred on the arrow where Pacdora centres it.
            if (Math.abs(dx) <= Math.abs(dy)) expect(mine.place.at.x, `${name}: centred`).toBeCloseTo((a.x + b.x) / 2, 9);
            else expect(mine.place.at.y, `${name}: level with the arrow`).toBeCloseTo((a.y + b.y) / 2, 9);
        }

        // And each at its own flap of the drawing.
        const line = (key: FlapKey) => label(key).place.line!;
        const [floor, flap, ear, wall] = ['floor-left', 'front-flap-left', 'ear-right', 'wall-left'].map(part);
        // Folding bottom panel: down the left floor flap from its crease to its end, half way between the sheet's edge and the slot.
        expect([line('flapSideBottom').a, line('flapSideBottom').b]).toEqual([{ x: d.x.tabLeft / 2, y: floor.minY }, { x: d.x.tabLeft / 2, y: floor.maxY }]);
        // OF3: from the base's corner to the front wall's side crease, 3.9 mm under the top of the side flap.
        expect([line('fefco0471FrontInset').a, line('fefco0471FrontInset').b]).toEqual([{ x: part('base').minX, y: flap.minY + 3.9 }, { x: flap.maxX, y: flap.minY + 3.9 }]);
        // Lid side flaps: across the front wall's left side flap at mid height.
        expect([line('fefco0471SideFlap').a.x, line('fefco0471SideFlap').b.x]).toEqual([flap.minX, flap.maxX]);
        expect(line('fefco0471SideFlap').a.y).toBe((d.y.frontFlap + d.y.frontFlapEnd) / 2);
        // TRH: along the sheet's top edge, from the right ear's crease to its end.
        expect([line('dust').a, line('dust').b]).toEqual([{ x: ear.minX, y: 0 }, { x: ear.maxX, y: 0 }]);
        // Locking tab width: over the left slot, 3.9 mm above the floor flap's crease.
        expect([line('lockTab').a, line('lockTab').b]).toEqual([{ x: d.x.tabLeft, y: wall.maxY - 3.9 }, { x: d.x.tabRight, y: wall.maxY - 3.9 }]);
        // Fold offset: between the base's corner and the back wall's crease, 3.9 mm under the side wall's top crease.
        expect([line('foldOffset').a, line('foldOffset').b]).toEqual([{ x: part('base').minX, y: wall.minY + 3.9 }, { x: wall.maxX, y: wall.minY + 3.9 }]);
        // Second layer height offset: from the floor flap's crease down to the base's, 3.9 mm right of the back wall's crease.
        expect([line('fefcoSecondLayerOffset').a, line('fefcoSecondLayerOffset').b]).toEqual([{ x: wall.maxX + 3.9, y: wall.maxY }, { x: wall.maxX + 3.9, y: part('base').minY }]);
        // Fold offset 2: from the foot of the left ear down to the lid's front crease, 3.9 mm right of the ear's crease.
        expect([line('secondOffset').a, line('secondOffset').b]).toEqual([{ x: part('ear-left').maxX + 3.9, y: part('ear-left').maxY }, { x: part('ear-left').maxX + 3.9, y: part('lid').minY }]);
        // Bleed (ours: Pacdora does not draw it): outwards of the right side wall at mid height.
        expect([line('bleed').a, line('bleed').b]).toEqual([{ x: 366.5, y: (wall.minY + wall.maxY) / 2 }, { x: 371.5, y: (wall.minY + wall.maxY) / 2 }]);
    });
});

describe('Pacdora 156000: size rules and arrows', () => {
    it('marks length across the base, width down it and height up the back wall, where Pacdora does', () => {
        const result = generateDieline(box());
        const part = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        for (const side of ['outside', 'inside'] as const) {
            const dims = pickBasicDimensions(result, side, box());
            expect(dims.map((d) => Math.round(d.valueMm * 100) / 100)).toEqual(info.input);
            expect(dims.map((d) => d.orientation)).toEqual(['horizontal', 'vertical', 'vertical']);
        }
        const [length, width, height] = pickBasicDimensions(result, 'outside', box());
        const [base, back, wallLeft, wallRight] = [part('base'), part('back'), part('wall-left'), part('wall-right')];
        // Pacdora: the length three quarters of the way down the base; the width a quarter of the way along it; the
        // height three quarters of the way between the back wall's two upright creases.
        expect([length.x1, length.x2, length.y1]).toEqual([base.minX, base.maxX, base.minY + 102 * 0.75]);
        expect([width.y1, width.y2, width.x1]).toEqual([base.minY, base.maxY, base.minX + 165 * 0.25]);
        expect([height.y1, height.y2, height.x1]).toEqual([back.minY, back.maxY, wallLeft.maxX + (wallRight.minX - wallLeft.maxX) * 0.75]);
        // Seen from the inside the sheet is mirrored, and the arrows with it.
        const mirrored = pickBasicDimensions(result, 'inside', box());
        expect(mirrored[1].x1).toBeCloseTo(366.5 - width.x1, 9);
        expect(mirrored[2].x1).toBeCloseTo(366.5 - height.x1, 9);
        // The whole sheet: 366.5 wide and 455 high, as Pacdora writes under and beside it.
        expect(buildOverallDimensionSpecs(result, 'outside').map((d) => [d.orientation, d.valueMm])).toEqual([['horizontal', 366.5], ['vertical', 455]]);
        expect(places156000.overall).toEqual([366.5, 455]);
    });

    it('writes each of the three numbers wholly inside the panel it measures, at every reference size and on every stock', () => {
        const all = [...files.map(paramsOf), ...stocks.map(([, slug, row]) => onStock(slug, row.t)), box({ length: 120, width: 80, depth: 40, thickness: 0.4 }), box({ length: 60, width: 200, depth: 30, thickness: 0.4 })];
        for (const params of all) {
            const result = generateDieline(params);
            const part = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
            const [length, width, height] = pickBasicDimensions(result, 'outside', params);
            const what = `${params.length}x${params.width}x${params.depth} ${params.thickness}`;
            for (const [arrow, panel] of [[length, part('base')], [width, part('base')], [height, part('back')]] as const) {
                // The arrow itself is inside the panel.
                for (const [x, y] of [[arrow.x1, arrow.y1], [arrow.x2, arrow.y2]]) {
                    expect(x >= panel.minX - 1e-9 && x <= panel.maxX + 1e-9 && y >= panel.minY - 1e-9 && y <= panel.maxY + 1e-9, `${what} ${arrow.valueMm}: arrow inside its panel`).toBe(true);
                }
                // And so is the number, written at the arrow's middle: as wide as its letters at about 0.6 em each.
                const letters = `${Math.round(arrow.valueMm * 100) / 100} mm`.length;
                const font = Math.min(arrow.fontSizeMm ?? Infinity, dimensionFontInside(panel, letters));
                const [w, h] = [letters * 0.6 * font, font];
                const [cx, cy] = [(arrow.x1 + arrow.x2) / 2, (arrow.y1 + arrow.y2) / 2];
                expect(cx - w / 2, `${what} ${arrow.valueMm}: left`).toBeGreaterThanOrEqual(panel.minX);
                expect(cx + w / 2, `${what} ${arrow.valueMm}: right`).toBeLessThanOrEqual(panel.maxX);
                expect(cy - h / 2, `${what} ${arrow.valueMm}: top`).toBeGreaterThanOrEqual(panel.minY);
                expect(cy + h / 2, `${what} ${arrow.valueMm}: bottom`).toBeLessThanOrEqual(panel.maxY);
            }
        }
    });

    it('takes no height above the width or the length, as Pacdora (which lowers the height to the smaller)', () => {
        expect(validateParams(box({ width: 102, depth: 102 }))).toEqual([]);
        expect(validateParams(box({ width: 102, depth: 102.1 }))).toEqual(['For this box the height can be at most the width.']);
        expect(validateParams(box({ width: 80, depth: 83.5 }))).toEqual(['For this box the height can be at most the width.']);
        expect(validateParams(box({ width: 4, depth: 3.5, unit: 'in', length: 6.5, thickness: 0.06 }))).toEqual([]);
        expect(validateParams(box({ length: 83.5 }))).toEqual([]);
        expect(validateParams(box({ length: 83, depth: 83.5 }))).toEqual(['For this box the height can be at most the length.']);
        expect(validateParams(box({ length: 3, width: 4, depth: 3.5, unit: 'in', thickness: 0.06 }))).toEqual(['For this box the height can be at most the length.']);
        expect(validateParams(box({ length: 80, width: 80, depth: 83.5 }))).toEqual(['For this box the height can be at most the width.', 'For this box the height can be at most the length.']);
        // Such a size is not drawn; its rules are those of the height Pacdora would have lowered it to.
        expect(() => generateDieline(box({ width: 80, depth: 83.5 }))).toThrow(/height can be at most the width/);
        const [lowered, level] = [fefco0471Sheet(box({ width: 80, depth: 83.5 })).drawing, fefco0471Sheet(box({ width: 80, depth: 80 })).drawing];
        expect([lowered.width, lowered.height, lowered.rules]).toEqual([level.width, level.height, level.rules]);
        // At height = width (where Pacdora's page warns that the size may cause printing errors) the sheet is whole.
        const cube = generateDieline(box({ width: 102, depth: 102 }));
        expect(cube.cutPath + cube.bleedPath).not.toMatch(/NaN|Infinity/);
        expect(cube.sizes!.knife).toEqual({ length: 165, width: 102, depth: 102 });
    });

    it('exports the same lines as SVG and DXF, labelled with the Manufacture size', () => {
        const result = generateDieline(box());
        const svg = dielineToSvg(result, { params: box() });
        for (const path of [result.cutPath, result.bleedPath, ...result.creasePaths]) expect(svg).toContain(path);
        expect(svg).toContain('Manufacture L 165 × W 102 × H 83.5 mm');
        const dxf = dielineToDxf(result);
        for (const name of ['CUT', 'FOLD', 'BLEED']) expect(dxf).toContain('\n8\n' + name + '\n');
    });

    it('stays whole at other box sizes and boards', { timeout: 120_000 }, () => {
        let drawn = 0;
        for (const [length, width, depth] of [[60, 60, 30], [120, 80, 40], [100, 100, 80], [100, 100, 100], [300, 100, 30], [400, 400, 150], [150, 120, 120], [90, 300, 20], [500, 700, 100], [60, 200, 60]]) {
            for (const [thickness, stock] of [[0.2, 'art-200g'], [0.5, 'white-350g'], [0.8, undefined], [1.5, 'corrugated-e'], [2.5, 'corrugated-b'], [3, 'corrugated-b'], [4, 'corrugated-c']] as const) {
                const params = box({ length, width, depth, thickness, ...(stock ? { measuredEditorStock: stock } : {}) });
                const what = `${length}x${width}x${depth} ${thickness}`;
                if (validateParams(params).length) continue;
                drawn++;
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
                expect(part('back').height, what).toBeCloseTo(depth, 6);
                const cut = lines([result.cutPath]);
                expect(result.overallSize.width, what).toBeCloseTo(bounds(cut).maxX, 6);
                expect(result.overallSize.height, what).toBeCloseTo(bounds(cut).maxY, 6);
                // The print edge goes right round the sheet, 5 mm out; where two parts of the sheet stand nearer than two
                // bleeds (an ear over an inner wall's tab when the height is near the width) their print runs together.
                // Not compared with Pacdora at such a size.
                const edge = lines([result.bleedPath]);
                const box5 = bounds(edge);
                expect([box5.minX, box5.minY, box5.maxX, box5.maxY].map((v) => Math.round(v * 1e3) / 1e3), what).toEqual([-5, -5, result.overallSize.width + 5, result.overallSize.height + 5].map((v) => Math.round(v * 1e3) / 1e3));
                // No point of the print edge is nearer the outline than the bleed.
                // No point of the print edge is nearer the outline than the bleed (its rounds are drawn as flat curves, each
                // within a few hundredths of a millimetre of the round they stand for).
                const outline = segs([cut[0]]);
                let nearest = Infinity;
                for (const p of edge.flat()) for (const [a, b] of outline) {
                    const [dx, dy] = [b.x - a.x, b.y - a.y];
                    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
                    nearest = Math.min(nearest, Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy));
                }
                expect(nearest, `${what}: print edge at least the bleed from the cut`).toBeGreaterThan(5 - 0.05);
            }
        }
        expect(drawn).toBeGreaterThan(50);
    });
});

describe('Pacdora 156000: folding (its order compared with Pacdora\'s 3D by eye)', () => {
    const cases: [string, BoxParams][] = [
        ...stocks.map(([name, slug, row]): [string, BoxParams] => [`165x102x83.5 ${name}`, onStock(slug, row.t)]),
        ...files.filter((f) => f !== DEFAULT).map((f): [string, BoxParams] => [/156000-(.+)-reference/.exec(f)![1], paramsOf(f)]),
        ...([[120, 80, 40], [100, 100, 80], [100, 100, 100], [300, 100, 30], [200, 200, 100], [400, 400, 150]] as const).flatMap(([length, width, depth]) => ([[0.5, 'white-350g'], [1.5, 'corrugated-e'], [3, 'corrugated-b']] as const)
            .map(([thickness, stock]): [string, BoxParams] => [`${length}x${width}x${depth} ${stock}`, box({ length, width, depth, thickness, measuredEditorStock: stock })])),
    ];

    // Each number typed at its least and at its most, the others the box's own.
    it.each(KEYS.filter((k) => k !== 'bleed').flatMap((key) => (['min', 'max'] as const).map((end) => [key, end] as const)))('%s typed at its %s folds with no panel through another', { timeout: 120_000 }, (key, end) => {
        for (const size of [{}, { length: 300, width: 200, depth: 120 }]) {
            const fields = flapFields(box(size));
            const flapSizes = Object.fromEntries(KEYS.filter((k) => k !== 'bleed').map((k) => [k, k === key ? fields[k][end] : fields[k].value]));
            const clashes = summariseClashes(foldClashes(generateDieline(box({ ...size, flapSizes })).panels, 0.01));
            // Without the second layer's offset the inner wall is a board longer, and the tab's tip ends a board under the base.
            const tip = key === 'fefcoSecondLayerOffset' && end === 'min' ? clashes.filter((c) => /^base × inner-/.test(c)) : [];
            expect(clashes.filter((c) => !tip.includes(c)), JSON.stringify(size)).toEqual([]);
        }
    });

    it.each(cases)('%s folds with no panel through another', { timeout: 120_000 }, (_name, params) => {
        expect(validateParams(params)).toEqual([]);
        expect(summariseClashes(foldClashes(generateDieline(params).panels, 0.01))).toEqual([]);
    });

    /**
     * As long as it is high (or just over): the shortest this box is ever made, where one inner wall is about as long as
     * the box inside. Up to a metre, where the lid's ears only just pass over the floor flaps. Checked at every
     * five-hundredth of the slider, finer than the others: what touched here did so for one frame.
     */
    const tight = ([
        [60, 60, 60, [[0.5, 'white-350g'], [1, 'corrugated-n'], [1.2, 'corrugated-f']]],
        [100, 100, 100, [[0.5, 'white-350g'], [1.5, 'corrugated-e'], [3, 'corrugated-b']]],
        [100, 150, 100, [[1, 'corrugated-n'], [1.5, 'corrugated-e'], [3, 'corrugated-b']]],
        [200, 200, 200, [[0.5, 'white-350g'], [1.5, 'corrugated-e'], [4, 'corrugated-c']]],
        [300, 300, 300, [[5, 'corrugated-a']]],
        [204, 200, 200, [[1, 'corrugated-n']]],
        [1000, 1000, 1000, [[1, 'corrugated-n'], [1.5, 'corrugated-e']]],
    ] as [number, number, number, [number, string][]][]).flatMap(([length, width, depth, boards]) => boards.map(([thickness, stock]): [string, BoxParams] => [`${length}x${width}x${depth} ${stock}`, box({ length, width, depth, thickness, measuredEditorStock: stock })]));

    it.each(tight)('%s, about as long as it is high, folds with no panel through another', { timeout: 120_000 }, (_name, params) => {
        expect(validateParams(params)).toEqual([]);
        // Only boards Pacdora offers at the size; F-flute, 1.2 mm, is offered wherever N-flute, 1 mm, is.
        expect(params.measuredEditorStock === 'corrugated-f' ? 1 : params.thickness).toBeLessThanOrEqual(foldingBoardTop(params)!);
        expect(summariseClashes(foldClashes(generateDieline(params).panels, 0.002))).toEqual([]);
    });

    it('is never made shorter than it is high, where one side wall could not roll over past the other: the height comes down to the length', () => {
        for (const [length, width, depth] of [[60, 100, 100], [80, 100, 100], [50, 150, 100]]) {
            const typed = box({ length, width, depth, measuredEditorStock: 'corrugated-e' });
            expect(validateParams(typed)).toEqual(['For this box the height can be at most the length.']);
            expect(() => generateDieline(typed)).toThrow(/height can be at most the length/);
            expect(pacdoraFormSize(typed)).toEqual({ depth: length });
            expect(validateParams({ ...typed, ...pacdoraFormSize(typed) })).toEqual([]);
        }
        // And to the width where that is the smaller.
        expect(pacdoraFormSize(box({ length: 90, width: 70, depth: 100 }))).toEqual({ depth: 70 });
    });

    /** Where each panel is at a point of the slider: its span along the box (x), up (y) and from back to front (z). */
    function folded(params: BoxParams, progress: number) {
        const result = generateDieline(params);
        const m = panelMatrices(buildFoldTree(result.panels), progress);
        return (id: string) => {
            const pts = result.panels.find((p) => p.id === id)!.polygon.map((q) => toWorld(q).applyMatrix4(m.get(id)!));
            const of = (k: 'x' | 'y' | 'z') => [Math.min(...pts.map((v) => v[k])), Math.max(...pts.map((v) => v[k]))];
            return { x: of('x'), y: of('y'), z: of('z') };
        };
    }
    const near = (got: number[], want: number[], what: string, tol = 0.02) => got.forEach((v, i) => expect(Math.abs(v - want[i]), `${what}: ${got} against ${want}`).toBeLessThan(tol));

    it.each([['165x102x83.5', onStock('corrugated-e', 1.5)], ['400x250x100', onStock('corrugated-e', 1.5, { length: 400, width: 250, depth: 100 })]] as const)('%s rolls its two side walls over together, half way with the lid standing, as seen on Pacdora (28 December 2026)', (_name, params) => {
        // Pacdora at half: both inner halves on their way over side by side, neither wall ahead to the eye; at 38 % they still stand.
        const angle = (progress: number, side: string) => {
            const nodes = new Map<string, FoldNode>();
            const walk = (node: FoldNode) => { nodes.set(node.panel.id, node); node.children.forEach(walk); };
            buildFoldTree(generateDieline(params).panels).forEach(walk);
            return ['rim', 'inner'].reduce((sum, id) => sum + nodeFoldAngleDeg(nodes.get(`${id}-${side}`)!, progress), 0);
        };
        expect([angle(0.38, 'left'), angle(0.38, 'right')]).toEqual([0, 0]);
        const [left, right] = [angle(0.5, 'left'), angle(0.5, 'right')];
        expect(Math.min(left, right)).toBeGreaterThan(20);
        expect(Math.max(left, right)).toBeLessThan(90);
        expect(Math.abs(left - right)).toBeLessThan(12);
        expect(Math.min(angle(0.62, 'left'), angle(0.62, 'right'))).toBeGreaterThan(175);
    });

    it.each([['E-flute', onStock('corrugated-e', 1.5)], ['350 g white board', onStock('white-350g', 0.5)]] as const)('%s goes through Pacdora\'s four stages: flat, tray with the lid up, lid level with its ears out, shut', (_name, params) => {
        const d = fefco0471Sheet(params).drawing;
        const { t } = d.board;
        const [H, W] = [83.5, 102];
        // Sheet (x, y) lies at (-x, 0, y) and height is up.
        // 1. Flat.
        const flat = folded(params, 0);
        for (const id of ['base', 'back', 'lid', 'lid-front', 'ear-left', 'wall-left', 'floor-left', 'inner-left', 'front', 'front-flap-left']) near(flat(id).y, [0, 0], `flat ${id}`);
        // 2. A tray with doubled side walls; the lid stands up at the back, its front flap and ears in line with it.
        // (On Pacdora's slider the tray is made at 62 % and the lid still stands: looked at on 28 December 2026. Ours has the tabs in at 64 %.)
        const tray = folded(params, 0.64);
        near(tray('base').y, [0, 0], 'tray base');
        near(tray('back').y, [0, H], 'tray back wall');
        near(tray('front').y, [0, d.height - d.y.front], 'tray front wall');
        for (const s of ['left', 'right']) {
            const [wall, inner, floor, flap, ear] = [`wall-${s}`, `inner-${s}`, `floor-${s}`, `front-flap-${s}`, `ear-${s}`].map(tray);
            expect(wall.x[1] - wall.x[0], `tray wall ${s} upright`).toBeLessThan(0.02);
            // On paperboard the tongue left inside the slot's cut stays on the wall and stands under its foot by the slot's depth.
            near(wall.y, [t - (d.board.flute ? 0 : d.board.slot), H - t], `tray wall ${s}`);
            near(floor.y, [t, t], `tray floor flap ${s}`);
            expect(inner.x[1] - inner.x[0], `tray inner wall ${s} upright`).toBeLessThan(d.board.slot + 0.02);
            expect(inner.y[1], `tray inner wall ${s} hangs from the wall's top`).toBeLessThan(H - t + 0.02);
            expect(inner.y[0], `tray inner wall ${s} down to the base`).toBeLessThan(2 * t + 0.6);
            expect(inner.y[0], `tray inner wall ${s} not under the base`).toBeGreaterThan(-0.02);
            expect(flap.x[1] - flap.x[0], `tray front side flap ${s} upright`).toBeLessThan(0.02);
            // The side flap is between the outer and the inner wall.
            const between = (v: number, a: number, b: number) => v > Math.min(a, b) - 0.02 && v < Math.max(a, b) + 0.02;
            // (Along the box, the left wall's inner layer is the one further left in the model: x runs against the sheet's.)
            const innerFar = s === 'left' ? inner.x[0] : inner.x[1];
            expect(between(flap.x[0], wall.x[0], innerFar), `tray front side flap ${s} inside the doubled wall`).toBe(true);
            // The ears stand out sideways in the plane of the lid, past the side walls.
            expect(ear.z[1] - ear.z[0], `tray ear ${s} in the lid's plane`).toBeLessThan(0.02);
            expect(s === 'left' ? ear.x[1] > wall.x[1] + 10 : ear.x[0] < wall.x[0] - 10, `tray ear ${s} out sideways`).toBe(true);
        }
        near(tray('lid').y, [H, H + W + t], 'tray lid standing');
        near(tray('lid').z, [d.y.base, d.y.base], 'tray lid over the back wall');
        near(tray('lid-front').y, [H + W + t, H + W + t + H], 'tray lid front flap in line');
        // 3. Three quarters: the lid level on the box, its front flap out in front, its ears still out sideways.
        const level = folded(params, 0.75);
        near(level('lid').y, [H, H], 'lid level');
        near(level('lid-front').y, [H, H], 'front flap level');
        for (const s of ['left', 'right']) {
            near(level(`ear-${s}`).y, [H, H], `ear ${s} level`);
            const [ear, wall] = [level(`ear-${s}`), level(`wall-${s}`)];
            expect(s === 'left' ? ear.x[1] > wall.x[1] + 10 : ear.x[0] < wall.x[0] - 10, `ear ${s} out sideways`).toBe(true);
        }
        // 4. Shut: the front flap down outside the front wall, the ears in beside the side walls.
        const shut = folded(params, 1);
        near(shut('lid').y, [H, H], 'shut lid');
        near(shut('lid-front').y, [0, H], 'shut front flap');
        near(shut('lid-front').z, [d.y.front + t, d.y.front + t], 'front flap one board in front of the front wall');
        near(shut('front').z, [d.y.front, d.y.front], 'front wall');
        for (const s of ['left', 'right']) {
            const [ear, wall, flap] = [`ear-${s}`, `wall-${s}`, `front-flap-${s}`].map(shut);
            expect(ear.x[1] - ear.x[0], `shut ear ${s} upright`).toBeLessThan(0.02);
            // Between the side wall and the front wall's side flap, under the lid and off the floor flap.
            expect(Math.abs(ear.x[0] - wall.x[0]), `shut ear ${s} half a board inside the side wall`).toBeCloseTo(t / 2, 6);
            expect(Math.abs(flap.x[0] - ear.x[0]), `shut ear ${s} outside the front side flap`).toBeCloseTo(1.5 * t, 6);
            expect(ear.y[0], `shut ear ${s} off the floor`).toBeGreaterThan(t - 0.02);
            expect(ear.y[1], `shut ear ${s} under the lid`).toBeLessThan(H + 0.02);
            expect(ear.z[1], `shut ear ${s} behind the front flap`).toBeLessThan(d.y.front + t + 0.02);
            expect(ear.z[0], `shut ear ${s} in front of the back wall`).toBeGreaterThan(d.y.base);
        }
    });

    it.each(stocks)('%s shuts to Pacdora\'s outside size: its outermost boards stand two boards less the fit inside it', (_name, slug, row) => {
        const params = onStock(slug, row.t);
        const shut = folded(params, 1);
        const { t, fit } = fefco0471Sheet(params).drawing.board;
        // The model's boards have no thickness and lie on the crease lines: from the left side wall to the right one,
        // from the back wall to the lid's front flap, from the base to the lid. Pacdora's outside size (its Info panel on
        // this stock) is two boards more, less the room the board takes.
        const spans = [shut('wall-left').x[1] - shut('wall-right').x[0], shut('lid-front').z[0] - shut('back').z[0], shut('lid').y[0] - shut('base').y[0]];
        spans.forEach((span, i) => expect(Math.abs(span + 2 * t - fit - row.outer[i]), `outside ${['length', 'width', 'height'][i]}: ${span} + ${2 * t} - ${fit} against Pacdora's ${row.outer[i]}`).toBeLessThan(0.0051));
    });
});
