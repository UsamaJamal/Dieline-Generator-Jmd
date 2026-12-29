import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { ownPartName } from '@/components/editor/partNames';
import type { BoxParams, DielineResult } from '@/types/design';
import { pickBasicDimensions, pieceOf, type DimensionPiece } from '@/components/editor/dielineAnnotations';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import { clashesAt, foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldedBounds } from '../three/foldShape';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { boxKind } from './boxKind';
import { catalogueCaliper } from './catalogueMeasurements';
import { flapSpec } from './flapSpecs';
import { resolveFlaps } from './flaps';
import { dielineToDxf } from '../export/dxf';
import { generateDieline, validateParams } from './index';
import { furthestFrom, ourPiece, pacdoraReading, pathLines, readingGaps, type Line } from './pacdoraReading';
import { svgPathToPolylines } from './svgPath';
import { fanFold, generateSlideSquareGift, SLIDE_SQUARE_GIFT_STEPS } from './styles/slide-square-gift';
import { slideSquareGiftRules } from './styles/slideSquareGiftDrawing';

/**
 * Pacdora 16302001, the slide square gift box. Everything expected here is read from Pacdora's own files in
 * resources/js/fixtures/dielines (four DXF exports and the editor page's drawing on each of its 12 paper stocks),
 * never from our drawing.
 */
const dir = 'resources/js/fixtures/dielines/';
const files = readdirSync(dir).filter((f) => /^slide-square-gift-box-16302001-.*-reference\.dxf$/.test(f)).sort();
type Entry = { label: string; t: number; inputs: number[]; pieces: { w: number; h: number }[]; designArea: [number, number]; cutLength: number; creaseLength: number; svgs: string[] };
const info = JSON.parse(readFileSync(dir + 'slide-square-gift-box-16302001-pacdora-info.json', 'utf8')) as { input: number[]; defaultStock: string; disabled: string[]; details: null; entries: Record<string, Entry> };

const TOLERANCE = 0.02;
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'slide-square-gift', length: 100, width: 100, depth: 100, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
function sizeOf(file: string) {
    const m = /16302001-([\d.]+)x([\d.]+)x([\d.]+)-(.+)-([\d.]+)mm-reference/.exec(file)!;
    return { L: Number(m[1]), W: Number(m[2]), H: Number(m[3]), t: Number(m[5]) };
}
const paramsOf = (file: string) => { const { L, W, H, t } = sizeOf(file); return box({ length: L, width: W, depth: H, thickness: t }); };
const total = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const span = (lines: Line[]) => {
    const xs = lines.flatMap(([a, b]) => [a.x, b.x]), ys = lines.flatMap(([a, b]) => [a.y, b.y]);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

/* ------------------------------------------------------------------------------------------------------------ */
/* Reading Pacdora's files                                                                                      */
/* ------------------------------------------------------------------------------------------------------------ */

type DxfEntity = { type: string; layer: string; text: string; at: (code: number) => number[] };
function dxfEntities(text: string): DxfEntity[] {
    const body = text.slice(text.indexOf('\nENTITIES'), text.indexOf('\nENDSEC', text.indexOf('\nENTITIES')));
    return body.split(/\n {2}0\n/).slice(1).map((raw) => {
        const rows = raw.split('\n'), pairs: [number, string][] = [];
        for (let i = 1; i + 1 < rows.length; i += 2) pairs.push([Number(rows[i]), rows[i + 1].trim()]);
        if (rows.at(-1)?.trim() === '0') rows.pop();
        return { type: rows[0].trim(), layer: pairs.find(([code]) => code === 8)![1], text: rows.join('\n'), at: (code: number) => pairs.filter(([c]) => c === code).map(([, v]) => Number(v)) };
    });
}
/**
 * Pacdora's fold layer ends with one mark a millionth of a millimetre long, at the tip of the tray's left tongue,
 * level with the middle of the scalloped piece. It is no crease: its place and length are checked here, and it is
 * left out of the comparison (our drawing has no such mark).
 */
function withoutMark(text: string) {
    const marks = dxfEntities(text).filter((e) => e.layer === 'folds' && e.type === 'LINE' && Math.hypot(e.at(10)[0] - e.at(11)[0], e.at(20)[0] - e.at(21)[0]) < 1e-5);
    expect(marks, 'one mark').toHaveLength(1);
    const [mark] = marks;
    expect(Math.hypot(mark.at(10)[0] - mark.at(11)[0], mark.at(20)[0] - mark.at(21)[0])).toBeCloseTo(0.000001, 8);
    return { text: text.replace('\n  0\n' + mark.text, ''), mark: { x: mark.at(10)[0], y: mark.at(20)[0] } };
}
/** A DXF export as lines in our frame (cut corner at 0, 0; y down), arcs and curves as short straight pieces. */
function dxfDrawing(text: string) {
    const all = dxfEntities(text);
    const cutLines = all.filter((e) => e.layer === 'cuts' && e.type === 'LINE');
    const arcs = all.filter((e) => e.layer === 'cuts' && e.type === 'ARC').map((e) => ({ cx: e.at(10)[0], cy: e.at(20)[0], r: e.at(40)[0], from: e.at(50)[0], to: e.at(51)[0] }));
    const left = Math.min(...cutLines.flatMap((e) => [e.at(10)[0], e.at(11)[0]]), ...arcs.map((a) => a.cx - a.r));
    const top = Math.max(...cutLines.flatMap((e) => [e.at(20)[0], e.at(21)[0]]), ...arcs.map((a) => a.cy + a.r));
    const at = (x: number, y: number) => ({ x: x - left, y: top - y });
    const line = (e: DxfEntity): Line => [at(e.at(10)[0], e.at(20)[0]), at(e.at(11)[0], e.at(21)[0])];
    const round = (a: (typeof arcs)[number]): Line[] => {
        const sweep = ((a.to - a.from + 360) % 360 || 360) * Math.PI / 180, n = 256;
        const p = (i: number) => at(a.cx + a.r * Math.cos(a.from * Math.PI / 180 + sweep * i / n), a.cy + a.r * Math.sin(a.from * Math.PI / 180 + sweep * i / n));
        return Array.from({ length: n }, (_, i): Line => [p(i), p(i + 1)]);
    };
    const creases = all.filter((e) => e.layer === 'folds').map(line);
    return {
        straight: cutLines.map(line),
        rounds: arcs.map((a) => ({ r: a.r, c: at(a.cx, a.cy), sweep: (a.to - a.from + 360) % 360 })),
        cut: [...cutLines.map(line), ...arcs.flatMap(round)],
        crease: creases.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-5),
        marks: creases.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) <= 1e-5),
        bleedLines: all.filter((e) => e.layer === 'bleeds' && e.type === 'LINE').length,
        bleedCurves: all.filter((e) => e.layer === 'bleeds' && e.type === 'SPLINE').length,
    };
}
/** The editor page's drawing of a stock: cut in #2028b0, creases as red lines, the bleed 3 mm up and left of its own corner. */
function pageDrawing(svg: string) {
    const tags = svg.match(/<(path|line)\b[^>]*>/g) ?? [];
    const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '';
    const cut = tags.filter((tag) => tag.startsWith('<path') && attr(tag, 'stroke') === '#2028b0').map((tag) => attr(tag, 'd'));
    const bleed = tags.filter((tag) => tag.startsWith('<path') && attr(tag, 'stroke') === '#46ba00');
    expect(bleed.map((tag) => attr(tag, 'transform'))).toEqual(['translate(-3, -3)']);
    const red = tags.filter((tag) => tag.startsWith('<line') && attr(tag, 'stroke') === '#fa0000').map((tag): Line => [{ x: Number(attr(tag, 'x1')), y: Number(attr(tag, 'y1')) }, { x: Number(attr(tag, 'x2')), y: Number(attr(tag, 'y2')) }]);
    return {
        cut: pathLines(cut, 512),
        crease: red.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-5),
        marks: red.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) <= 1e-5),
        // Its curves as 32 straight pieces each.
        bleed: bleed.flatMap((tag) => svgPathToPolylines(attr(tag, 'd'), { precise: true })).flatMap(({ pts }) => pts.map((q, i): Line => [{ x: q.x - 3, y: q.y - 3 }, { x: pts[(i + 1) % pts.length].x - 3, y: pts[(i + 1) % pts.length].y - 3 }])).filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-7),
        faces: tags.filter((tag) => /\sid="knifeFace_/.test(tag)).map((tag) => attr(tag, 'id').replace('knifeFace_', '')),
        labels: [...svg.matchAll(/<text\b[^>]*transform="translate\(([\d.]+), ([\d.]+)\) rotate\(([-\d.]+)\)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), turn: Number(m[3]) })),
    };
}
const ours = (r: DielineResult) => ({ cut: pathLines([r.cutPath]), crease: pathLines(r.creasePaths), bleed: pathLines([r.bleedPath]) });
const gap = (a: Line[], b: Line[]) => Math.max(furthestFrom(a, b).gap, furthestFrom(b, a).gap);

/* ------------------------------------------------------------------------------------------------------------ */
/* What a drawing measures, read off its lines alone (Pacdora's or ours, the same way)                          */
/* ------------------------------------------------------------------------------------------------------------ */

/**
 * Every part's size, from a drawing's cuts and creases. The scalloped piece is at the left and all of its edge is
 * round; the tray is the piece at the right of the widest gap no line crosses.
 */
function measure(cut: Line[], crease: Line[]) {
    const whole = span(cut);
    // The gap between the pieces: the widest stretch of x that no cut covers.
    const xs = cut.map(([a, b]) => [Math.min(a.x, b.x), Math.max(a.x, b.x)]).sort((m, n) => m[0] - n[0]);
    let reach = xs[0][1], split = { from: 0, to: 0 };
    for (const [from, to] of xs) {
        if (from - reach > split.to - split.from) split = { from: reach, to: from };
        reach = Math.max(reach, to);
    }
    const leftOf = (lines: Line[]) => lines.filter(([a]) => a.x < (split.from + split.to) / 2);
    const rightOf = (lines: Line[]) => lines.filter(([a]) => a.x > (split.from + split.to) / 2);
    const len = ([a, b]: Line) => Math.hypot(b.x - a.x, b.y - a.y);
    const level = ([a, b]: Line) => Math.abs(a.y - b.y) < 1e-6, upright = ([a, b]: Line) => Math.abs(a.x - b.x) < 1e-6;

    /* The scalloped piece: its floor is the square of level and upright creases; every other crease starts at a corner of it. */
    const petals = span(leftOf(cut)), fold = leftOf(crease);
    const square = fold.filter((l) => level(l) || upright(l)), floor = span(square.filter((l) => {
        const others = square.filter((o) => o !== l);
        return [l[0], l[1]].every((q) => others.some((o) => o.some((e) => Math.hypot(e.x - q.x, e.y - q.y) < 1e-6)));
    }));
    const centre = { x: (floor.minX + floor.maxX) / 2, y: (floor.minY + floor.maxY) / 2 };
    const fan = fold.filter((l) => !level(l) && !upright(l));
    const fanAngles = [...new Set(fan.map(([a, b]) => {
        const [dx, dy] = [Math.abs(b.x - a.x), Math.abs(b.y - a.y)];
        return Math.round(Math.atan2(Math.min(dx, dy), Math.max(dx, dy)) * 180 / Math.PI * 1000) / 1000;
    }))].sort((m, n) => m - n);
    const side = square.filter((l) => !([l[0], l[1]].every((q) => q.x > floor.minX - 1e-6 && q.x < floor.maxX + 1e-6 && q.y > floor.minY - 1e-6 && q.y < floor.maxY + 1e-6)));

    /* The tray, from the middle of its own outline. */
    const outline = rightOf(cut), score = rightOf(crease), tray = span(outline);
    const mid = { x: (tray.minX + tray.maxX) / 2, y: (tray.minY + tray.maxY) / 2 };
    const rel = (lines: Line[]) => lines.map(([a, b]): Line => [{ x: a.x - mid.x, y: a.y - mid.y }, { x: b.x - mid.x, y: b.y - mid.y }]);
    const cuts = rel(outline), folds = rel(score);
    // Creases the upright line through the middle crosses going up, and the level one going right: floor, wall top, tongue.
    const up = folds.filter((l) => level(l) && l[0].y < 0 && Math.min(l[0].x, l[1].x) < 0 && Math.max(l[0].x, l[1].x) > 0).sort((m, n) => n[0].y - m[0].y);
    const right = folds.filter((l) => upright(l) && l[0].x > 0 && Math.min(l[0].y, l[1].y) < 0 && Math.max(l[0].y, l[1].y) > 0).sort((m, n) => m[0].x - n[0].x);
    const a = -up[0][0].y, endWall = up[0][0].y - up[1][0].y, endInner = up[1][0].y - up[2][0].y;
    const sideWall = right[1][0].x - right[0][0].x, sideInner = right[2][0].x - right[1][0].x;
    // The end wall's side flaps: the upright creases beside its inner wall, and the cut furthest out level with them.
    const flapCrease = folds.filter((l) => upright(l) && Math.max(l[0].y, l[1].y) < up[1][0].y + 1e-6 && l[0].x > 0)[0];
    const band = (l: Line, y0: number, y1: number) => Math.max(l[0].y, l[1].y) <= y1 + 1e-6 && Math.min(l[0].y, l[1].y) >= y0 - 1e-6;
    const flapOut = Math.max(...cuts.filter((l) => band(l, Math.min(flapCrease[0].y, flapCrease[1].y), Math.max(flapCrease[0].y, flapCrease[1].y))).flatMap((l) => [l[0].x, l[1].x]));
    const endTongue = cuts.filter((l) => level(l) && Math.abs(l[0].y - (tray.minY - mid.y)) < 1e-6)[0];
    // The side wall's dust flaps: the level creases beside the wall, and the cuts round each flap.
    const dustCrease = folds.filter((l) => level(l) && l[0].y < 0 && Math.min(l[0].x, l[1].x) > 0)[0];
    const dustFrom = Math.min(dustCrease[0].x, dustCrease[1].x), dustTo = Math.max(dustCrease[0].x, dustCrease[1].x);
    // (A dust flap ends below the level of the end wall's top crease, where that wall's own side flaps begin.)
    const dust = cuts.filter((l) => l[0].y < dustCrease[0].y + 1e-6 && l[1].y < dustCrease[0].y + 1e-6 && Math.min(l[0].y, l[1].y) > up[1][0].y && Math.min(l[0].x, l[1].x) > a - 1e-6 && Math.max(l[0].x, l[1].x) < dustTo + 1e-6);
    const dustEdge = dust.filter(upright).sort((m, n) => m[0].x - n[0].x);
    const sideTongue = cuts.filter((l) => upright(l) && Math.abs(l[0].x - (tray.maxX - mid.x)) < 1e-6)[0];
    const lead = cuts.filter((l) => !level(l) && !upright(l) && Math.min(l[0].x, l[1].x) > right[1][0].x - 1e-6 && Math.max(l[0].x, l[1].x) < right[2][0].x - 1e-6 && l[0].y < 0)[0];
    const round3 = (v: number) => Math.round(v * 1000) / 1000;
    return Object.fromEntries(Object.entries({
        sheetWidth: whole.maxX - whole.minX, sheetHeight: whole.maxY - whole.minY,
        gap: split.to - split.from,
        scallopWidth: petals.maxX - petals.minX, scallopHeight: petals.maxY - petals.minY,
        floor: floor.maxX - floor.minX, floorHeight: floor.maxY - floor.minY,
        wall: Math.max(...side.map(len)), fanCrease: Math.max(...fan.map(len)), fanCreaseLeast: Math.min(...fan.map(len)),
        fanStep: fanAngles[0], fanCreases: fan.length, wallSides: side.length,
        petalReach: (petals.maxX - petals.minX) / 2 - (floor.maxX - floor.minX) / 2,
        // The two floors' lower edges are level; the scalloped piece's middle is that much below the tray's.
        floorDrop: centre.y - mid.y, floorsLevel: floor.maxY - (mid.y + a),
        trayWidth: tray.maxX - tray.minX, trayHeight: tray.maxY - tray.minY,
        trayFloor: 2 * a, trayFloorSide: 2 * right[0][0].x,
        endWall, endInner, sideWall, sideInner,
        endWallCrease: len(up[1]), endTongueCrease: len(up[2]), sideWallCrease: len(right[1]), sideTongueCrease: len(right[2]),
        endTongue: -(tray.minY - mid.y) - (a + endWall + endInner), endTongueEnd: len(endTongue),
        sideTongue: tray.maxX - mid.x - (a + sideWall + sideInner), sideTongueEnd: len(sideTongue),
        flap: flapOut - flapCrease[0].x, flapCrease: len(flapCrease), flapCreaseAt: flapCrease[0].x,
        dustCrease: len(dustCrease), dustCreaseFrom: dustFrom - a, dustCreaseAt: -dustCrease[0].y,
        dustReach: -Math.min(...dust.flatMap((l) => [l[0].y, l[1].y])) + dustCrease[0].y,
        dustInset: dustEdge[0][0].x - a, dustEnd: dustTo - dustEdge.at(-1)![0].x,
        dustCorner: dustCrease[0].y - Math.max(dustEdge[0][0].y, dustEdge[0][1].y),
        innerLead: Math.abs(lead[1].x - lead[0].x), innerStep: Math.abs(lead[1].y - lead[0].y),
    }).map(([k, v]) => [k, round3(v)])) as Record<string, number>;
}

/* ------------------------------------------------------------------------------------------------------------ */

describe('Pacdora 16302001: every DXF export, both ways, at 0.02 mm', () => {
    it.each(files)('%s', { timeout: 120_000 }, (file) => {
        const { text, mark } = withoutMark(readFileSync(dir + file, 'utf8'));
        const result = compareDielineDxf(text, dielineToDxf(generateDieline(paramsOf(file))), TOLERANCE);
        type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
        const layers = result.layers as Record<string, Layer>;
        for (const layer of ['cut', 'crease', 'bleed'] as const) expect.soft(layers[layer].status, `${layer} ${JSON.stringify(layers[layer])}`).toBe('sampled match');
        // The mark is at the tip of the tray's left tongue, level with the middle of the scalloped piece.
        const theirs = dxfDrawing(readFileSync(dir + file, 'utf8')), m = measure(theirs.cut, theirs.crease);
        expect(theirs.marks).toHaveLength(1);
        expect(theirs.marks[0][0].x).toBeCloseTo(m.sheetWidth - m.trayWidth, 4);
        expect(theirs.marks[0][0].y).toBeCloseTo(m.sheetHeight / 2 + m.floorDrop, 4);
        expect(mark.x).toBeGreaterThan(0);
        const worst = (l: Layer) => Math.max(l.referenceToCandidate.maxMm, l.candidateToReference.maxMm).toFixed(4);
        if (process.env.REPORT_16302001) console.log(`REPORT ${file} | ${worst(layers.cut)} | ${worst(layers.crease)} | ${worst(layers.bleed)} | ${['cut', 'crease', 'bleed'].every((l) => layers[l].status === 'sampled match') ? 'sampled match' : 'MISMATCH'}`);
    });

    it('a drawing of another size, or on another board, does not pass', () => {
        const { text } = withoutMark(readFileSync(dir + files.find((f) => f.includes('-100x100x100-'))!, 'utf8'));
        for (const wrong of [box({ length: 101, width: 101, depth: 101 }), box({ depth: 100.5 }), box({ thickness: 0.42 })]) {
            const layers = compareDielineDxf(text, dielineToDxf(generateDieline(wrong)), TOLERANCE).layers as Record<string, { status: string }>;
            expect(['cut', 'crease', 'bleed'].filter((l) => layers[l].status !== 'sampled match').length, JSON.stringify(wrong)).toBeGreaterThan(0);
        }
    });
});

describe('Pacdora 16302001: every part, measured on Pacdora\'s own lines at every size', () => {
    it.each(files)('%s', (file) => {
        const { L, H, t } = sizeOf(file);
        const theirs = dxfDrawing(readFileSync(dir + file, 'utf8')), want = measure(theirs.cut, theirs.crease);
        const mine = ours(generateDieline(paramsOf(file))), got = measure(mine.cut, mine.crease);
        // Ours measures the same as theirs, part by part.
        for (const key of Object.keys(want)) expect.soft(Math.abs(got[key] - want[key]), `${key}: ours ${got[key]}, Pacdora ${want[key]}`).toBeLessThan(0.002);

        // And each rule gives what Pacdora's lines measure.
        const rules = slideSquareGiftRules(L, H), a = rules.trayFloor, T = rules.trayWall;
        const near = (value: number, measured: number, what: string) => expect.soft(Math.abs(value - measured), `${what}: rule ${value}, Pacdora ${measured}`).toBeLessThan(0.002);
        near(2 * rules.floor, want.floor, 'floor');
        near(2 * rules.floor, want.floorHeight, 'floor is square');
        near(rules.wall, want.wall, 'wall up to the petals');
        near(rules.wall, want.fanCrease, 'fan crease');
        near(rules.wall, want.fanCreaseLeast, 'every fan crease the same');
        near(22.5, want.fanStep, 'fan step');
        expect.soft([want.fanCreases, want.wallSides]).toEqual([12, 8]);
        near(rules.wall + rules.petal, want.petalReach, 'wall with its petal: the height');
        near(H, want.petalReach, 'wall with its petal is the height');
        near(2 * (rules.floor + H), want.scallopWidth, 'scalloped piece');
        near(2 * (rules.floor + H), want.scallopHeight, 'scalloped piece is square');
        near(20, want.gap, 'gap between the pieces');
        near(0, want.floorsLevel, 'floors level');
        near(2 * a, want.trayFloor, 'tray floor');
        near(L + 5, want.trayFloor, 'tray floor is the length and 5');
        near(2 * a, want.trayFloorSide, 'tray floor is square');
        near(T, want.endWall, 'tray end wall');
        near(T, want.sideWall, 'tray side wall');
        near(T - t, want.endInner, 'end inner wall');
        near(T - t, want.sideInner, 'side inner wall');
        near(2 * a, want.endWallCrease, 'end wall top crease');
        near(2 * (a - 3 * t), want.endTongueCrease, 'end tongue crease');
        near(2 * (a - t), want.sideWallCrease, 'side wall top crease');
        near(2 * (a - 4 * t), want.sideTongueCrease, 'side tongue crease');
        near(rules.tongue, want.endTongue, 'end tongue');
        near(rules.tongue, want.sideTongue, 'side tongue');
        near(2 * (a - 3 * t - rules.tongue * Math.tan(15 * Math.PI / 180)), want.endTongueEnd, 'end tongue leans 15 degrees a side');
        near(2 * (a - 4 * t - rules.tongue), want.sideTongueEnd, 'side tongue leans 45 degrees a side');
        near(rules.flap, want.flap, 'side flap');
        near(0.4 * (L + 5), want.flap, 'side flap is 0.4 of the tray floor');
        near(T - 2 * t, want.flapCrease, 'side flap crease');
        near(a - t, want.flapCreaseAt, 'side flap crease place');
        near(T - t, want.dustCrease, 'dust flap crease');
        near(t, want.dustCreaseFrom, 'dust flap crease starts');
        near(a - t, want.dustCreaseAt, 'dust flap crease place');
        near(rules.flap, want.dustReach, 'dust flap');
        near(3, want.dustInset, 'dust flap inset');
        near(t, want.dustEnd, 'dust flap end');
        near(3, want.dustCorner, 'dust flap corner, past its own crease');
        near(3, want.innerLead, 'inner wall lead');
        near(t, want.innerStep, 'inner wall step');
        near(2 * (a + 2 * T - t + rules.tongue), want.trayWidth, 'tray');
        near(want.trayWidth, want.trayHeight, 'tray is square');

        // Rounds: eight wall petals, sixteen fan petals, and a relief of the board's thickness at each floor corner of the tray.
        const radii = new Map<number, number>();
        for (const round of theirs.rounds) radii.set(Math.round(round.r * 1e4) / 1e4, (radii.get(Math.round(round.r * 1e4) / 1e4) ?? 0) + 1);
        expect.soft([...radii].sort((m, n) => n[0] - m[0])).toEqual([[Math.round(rules.petal * 1e4) / 1e4, 8], [Math.round(rules.fanPetal * 1e4) / 1e4, 16], [t, 8]]);
        expect.soft(theirs.rounds.filter((r) => r.r > 1).every((r) => Math.abs(r.sweep - 180) < 1e-3), 'petals are half circles').toBe(true);
        expect.soft([theirs.straight.length, theirs.crease.length, theirs.bleedLines, theirs.bleedCurves]).toEqual([68, 44, 48, 96]);
        if (process.env.REPORT_16302001) console.log(`PARTS ${file} ${JSON.stringify(want)}`);
    });
});

describe('Pacdora 16302001: the editor page\'s drawing on each of its 12 paper stocks', () => {
    const stocks = Object.entries(info.entries);
    it('has the 12 stocks and the default', () => {
        expect(stocks).toHaveLength(12);
        expect(info.defaultStock).toBe('white-350g');
        expect(info.input).toEqual([100, 100, 100]);
    });

    it.each(stocks)('%s: cut, crease and bleed within 0.02 mm both ways; design area, cut and crease length', { timeout: 60_000 }, (slug, entry) => {
        expect(entry.svgs).toHaveLength(1);
        const theirs = pageDrawing(entry.svgs[0]);
        const r = generateDieline(box({ thickness: entry.t }));
        const mine = ours(r);
        const gaps = { cut: gap(theirs.cut, mine.cut), crease: gap(theirs.crease, mine.crease), bleed: gap(theirs.bleed, mine.bleed) };
        expect.soft(gaps.cut, 'cut').toBeLessThan(TOLERANCE);
        expect.soft(gaps.crease, 'crease').toBeLessThan(TOLERANCE);
        expect.soft(gaps.bleed, 'bleed').toBeLessThan(TOLERANCE);
        expect.soft([theirs.crease.length, r.creasePaths.length]).toEqual([44, 44]);
        expect.soft(theirs.marks, 'the one mark').toHaveLength(1);
        expect.soft(theirs.faces).toHaveLength(42);

        // The Info panel: design area to the last digit, crease length, cut length.
        expect.soft([r.overallSize.width, r.overallSize.height].map((v) => Math.round(v * 100) / 100), 'design area').toEqual(entry.designArea);
        expect.soft(entry.pieces).toEqual([{ w: entry.designArea[0], h: entry.designArea[1] }]);
        const lengths = { crease: total(mine.crease) - entry.creaseLength, cut: total(mine.cut) - entry.cutLength, drawn: total(theirs.cut) - entry.cutLength };
        expect.soft(Math.abs(lengths.crease), `crease length ${lengths.crease}`).toBeLessThan(0.01);
        // Our cuts are as long as the cuts Pacdora draws. Its Info figure is not: on all 12 stocks it is 137.5 to
        // 137.75 mm less than its own drawing's lines and half circles add up to (3951.49 mm drawn, 3813.79 shown
        // at the default). How it counts the round edges was not found, so that figure is not reproduced.
        expect.soft(Math.abs(total(mine.cut) - total(theirs.cut)), 'cut length, ours and the drawing Pacdora shows').toBeLessThan(0.05);
        expect.soft(lengths.drawn, 'Pacdora\'s drawing is longer than its Info figure').toBeGreaterThan(137.5);
        expect.soft(lengths.drawn, 'Pacdora\'s drawing is longer than its Info figure').toBeLessThan(137.75);
        if (process.env.REPORT_16302001) console.log(`STOCK ${slug} | ${entry.t} | cut ${gaps.cut.toFixed(4)} | crease ${gaps.crease.toFixed(4)} | bleed ${gaps.bleed.toFixed(4)} | cut length ${lengths.cut.toFixed(3)} | crease length ${lengths.crease.toFixed(4)}`);
    });

    it('a drawing on another stock does not pass', () => {
        const theirs = pageDrawing(info.entries['white-350g'].svgs[0]);
        const wrong = ours(generateDieline(box({ thickness: 0.46 })));
        expect(gap(theirs.cut, wrong.cut)).toBeGreaterThan(TOLERANCE);
        expect(gap(theirs.crease, wrong.crease)).toBeGreaterThan(TOLERANCE);
        expect(gap(theirs.bleed, wrong.bleed)).toBeGreaterThan(TOLERANCE);
    });
});

describe('Pacdora 16302001: size limits', () => {
    it('draws a width that is not the length, or a height outside length to twice the length, as the nearest size Pacdora allows, and says so', () => {
        const same = (a: BoxParams, b: BoxParams) => expect(generateSlideSquareGift(a).cutPath).toBe(generateSlideSquareGift(b).cutPath);
        same(box({ length: 150, width: 70, depth: 90 }), box({ length: 150, width: 150, depth: 150 }));
        same(box({ length: 70, width: 70, depth: 165 }), box({ length: 70, width: 70, depth: 140 }));
        expect(validateParams(box())).toEqual([]);
        expect(validateParams(box({ length: 150, width: 150, depth: 165 }))).toEqual([]);
        expect(validateParams(box({ length: 100, width: 100, depth: 200 }))).toEqual([]);
        expect(validateParams(box({ width: 70 }))).toEqual(['This box is square: the width must equal the length.']);
        expect(validateParams(box({ depth: 90 }))).toEqual(['For this box the height must be between the length and twice the length.']);
        expect(validateParams(box({ depth: 201 }))).toEqual(['For this box the height must be between the length and twice the length.']);
    });
});

describe('Pacdora 16302001: material menu, Details and the canvas', () => {
    const library: Record<string, number> = { 'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55, 'kraft-120g': 0.14, 'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'art-200g': 0.2, 'art-350g': 0.32 };

    it.each(Object.entries(info.entries))('%s is on, at the thickness Pacdora draws it', (slug, entry) => {
        expect(boxStock(box(), slug)).toBe('on');
        expect(catalogueCaliper(box(), slug, library[slug])).toBe(entry.t);
    });

    it('greys out what Pacdora greys out', () => {
        expect(info.disabled).toEqual(['400g white paperboard(0.55mm)', '120g kraft paperboard(0.14mm)', 'every corrugated board (Custom corrugated board, N, F, E, B, C, BE, A, BB, BC, AB, AC, AA, BCB, BAC, BAA, ACA, AAA flute)']);
        for (const slug of ['white-400g', 'kraft-120g', 'corrugated-custom', ...['n', 'f', 'e', 'b', 'c', 'be', 'a'].map((f) => `corrugated-${f}`)]) {
            expect(boxStock(box(), slug), slug).toBe('greyed');
        }
        // The double and triple wall boards, greyed on Pacdora's menu, are not listed in ours for a box that takes none of them.
        for (const slug of ['bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa'].map((f) => `corrugated-${f}`)) expect(boxStock(box(), slug), slug).toBe('none');
        expect(boxKind(box())).toBe('tray');
    });

    it('calls its cross-shaped piece the lid and its scalloped one the box', () => {
        expect(['tray', 'insert'].map((part) => ownPartName('slide-square-gift', part))).toEqual(['Lid', 'Box']);
        expect(ownPartName('gift-drawer-insert', 'insert')).toBeUndefined();
    });

    it('has no flap settings and no flap labels: Pacdora has no Details tab for it', () => {
        expect(info.details).toBeNull();
        expect(flapSpec(box())!.groups(box()).map((g) => g.key)).toEqual(['bleed']);
        expect(resolveFlaps(box()).bleed).toBe(3);
        const none = generateDieline(box({ flapSizes: { bleed: 0 } }));
        expect([none.bleedPath, none.cutPath]).toEqual(['', generateDieline(box()).cutPath]);
        const wide = span(pathLines([generateDieline(box({ flapSizes: { bleed: 5 } })).bleedPath]));
        expect([wide.minX, wide.minY, wide.maxX, wide.maxY].map((v) => Math.round(v * 100) / 100)).toEqual([-5, -5, 819, 499]);
    });

    it('writes the three sizes where Pacdora writes them, each inside the scalloped piece', () => {
        const theirs = pageDrawing(info.entries['white-350g'].svgs[0]);
        expect(theirs.labels).toEqual([{ x: 150, y: 274.5, turn: 0 }, { x: 250, y: 224.5, turn: 0 }, { x: 175, y: 249.5, turn: 0 }]);
        const result = generateDieline(box());
        const specs = pickBasicDimensions(result, 'outside', box());
        expect(specs.map((s) => [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2].map((v) => Math.round(v * 1000) / 1000))).toEqual(theirs.labels.map((l) => [l.x, l.y]));
        expect(specs.map((s) => [Math.round(s.valueMm * 1000) / 1000, s.orientation])).toEqual([[100, 'horizontal'], [100, 'horizontal'], [100, 'vertical']]);
        const pieces: DimensionPiece[] = svgPathToPolylines(result.cutPath).map(({ pts }) => ({ minX: Math.min(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxX: Math.max(...pts.map((q) => q.x)), maxY: Math.max(...pts.map((q) => q.y)) }));
        expect(pieces).toHaveLength(2);
        // Other sizes: length, height, width, each on its own part and no wider than it.
        for (const size of [box(), box({ length: 80, width: 80, depth: 80 }), box({ length: 130, width: 130, depth: 140 }), box({ length: 70, width: 70, depth: 140 })]) {
            const r = generateDieline(size), all = pickBasicDimensions(r, 'outside', size);
            const scalloped = svgPathToPolylines(r.cutPath).map(({ pts }) => ({ minX: Math.min(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxX: Math.max(...pts.map((q) => q.x)), maxY: Math.max(...pts.map((q) => q.y)) }));
            expect(all.map((s) => Math.round(s.valueMm * 1000) / 1000)).toEqual([size.length, size.depth, size.width]);
            for (const s of all) {
                expect(pieceOf(s, scalloped)).toBe(scalloped[0]);
                expect(s.fontSizeMm! * `${s.valueMm} mm`.length * 0.6).toBeLessThan(Math.abs(s.x2 - s.x1) + Math.abs(s.y2 - s.y1));
            }
            for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(r, side, size)).toHaveLength(3);
        }
    });

    it('has Pacdora\'s 42 faces, 44 creases and two outlines', () => {
        const theirs = pageDrawing(info.entries['white-350g'].svgs[0]);
        const r = generateDieline(box());
        // A petal that turns in on its own in 3D is a piece of its face, as on Pacdora, where a wall and its two petals are one face.
        expect(r.panels.filter((p) => !p.faceOf)).toHaveLength(theirs.faces.length);
        expect(r.panels.filter((p) => p.faceOf).every((p) => p.hingeKind === 'bend')).toBe(true);
        expect(r.creasePaths).toHaveLength(44);
        expect(svgPathToPolylines(r.cutPath)).toHaveLength(2);
        expect(r.parts).toEqual(['tray', 'insert']);
        expect(r.combinedSheet).toBe(true);
        expect([...new Set(r.panels.map((p) => p.part))].sort()).toEqual(['insert', 'tray']);
        expect([r.sizes!.knife!.length, r.sizes!.knife!.width, r.sizes!.knife!.depth]).toEqual(info.input);
    });
});

describe('Pacdora 16302001: sizes read after the rules were written', () => {
    type Reading = { input: [number, number, number, number]; stock: string; pieces: Record<string, string> };
    const held = JSON.parse(readFileSync(dir + 'slide-square-gift-box-16302001-pacdora-sizes.json', 'utf8')) as { entries: Reading[] };

    /**
     * The reading writes a round's radius to four decimals. Every petal is a half circle, and a radius written a hair
     * over half its chord (21.9477 for 21.94766) moves the round's middle off the chord by √(2 r ε): 0.04 mm for
     * 0.00004. A round whose radius is within 0.0001 of half its chord is read as the half circle on that chord.
     */
    const halfCircles = (text: string) => {
        const tokens = text.split(/\s+/).filter(Boolean);
        let key = '', n = 0, snapped = 0;
        const out = tokens.map((token, i) => {
            if (/^[VHSACX]$/.test(token)) { key = token; n = 0; return token; }
            if (key !== 'A' || n++ % 3 !== 0) return token;
            const [x1, y1, x2, y2] = tokens[i + 2].split(/[,]|(?<=\d)-/).map(Number);
            const half = Math.hypot(x2 - x1, y2 - y1) / 2;
            if (Math.abs(Number(token) - half) > 0.0001) return token;
            snapped++;
            return String(half);
        });
        expect(snapped, 'the 24 petals').toBe(24);
        return out.join(' ');
    };

    it.each(held.entries.map((e) => [`${e.input.slice(0, 3).join(' x ')} on ${e.stock}`, e] as const))('%s: cut and crease within 0.02 mm both ways', (_name, entry) => {
        const [L, W, H, t] = entry.input;
        const theirs = pacdoraReading(halfCircles(Object.values(entry.pieces).join(' ')));
        // The one mark (a millionth of a millimetre long) is no crease.
        const gaps = readingGaps(theirs, ourPiece(generateDieline(box({ length: L, width: W, depth: H, thickness: t }))), 0.001);
        expect.soft(gaps.where).toBe('');
        expect.soft(Math.max(gaps.theirCutOnOurs, gaps.ourCutOnTheirs), 'cut').toBeLessThan(TOLERANCE);
        expect.soft(Math.max(gaps.theirCreaseOnOurs, gaps.ourCreaseOnTheirs), 'crease').toBeLessThan(TOLERANCE);
        expect.soft(gaps.size.map(Math.abs).every((v) => v < TOLERANCE), `size ${gaps.size}`).toBe(true);
        expect.soft(theirs.unread).toEqual([]);
        if (process.env.REPORT_16302001) console.log(`HELD ${L}x${W}x${H} ${entry.stock} | ${JSON.stringify(gaps)}`);
    });
});

describe('Pacdora 16302001: the 3D fold', () => {
    const sizes: [number, number][] = [[100, 100], [80, 80], [130, 140], [150, 165], [70, 140], [40, 40], [300, 600]];

    it.each(sizes)('%d x %d: neither piece passes through itself at any point of its fold', { timeout: 120_000 }, (L, H) => {
        const r = generateDieline(box({ length: L, width: L, depth: H }));
        for (const part of ['tray', 'insert'] as const) expect(summariseClashes(foldClashes(r.panels.filter((p) => p.part === part), 0.02)), part).toEqual([]);
        // What the shared fold check runs on a box made of parts: the whole sheet, folded.
        expect(clashesAt(r.panels, 1)).toEqual([]);
    });

    it('pleats each corner fan between its walls: flat, then four thick on the diagonal, its middle crease kept together', () => {
        expect([fanFold(0).outer, fanFold(0).inner].map((v) => Math.round(v * 1000) / 1000 + 0)).toEqual([0, 0]);
        expect([fanFold(90).outer, fanFold(90).inner].map((v) => Math.round(v * 1000) / 1000)).toEqual([135, -180]);
        const panels = generateDieline(box()).panels.filter((p) => p.part === 'insert');
        for (const progress of [0.05, 0.15, 0.3, 0.45, 0.5, 0.6, 1]) {
            const m = panelMatrices(buildFoldTree(panels), progress);
            const at = (id: string) => panels.find((p) => p.id === id)!.polygon.map((q) => toWorld(q).applyMatrix4(m.get(id)!));
            // The far end of the middle crease, as the second and as the third piece carry it.
            for (const side of ['top', 'right', 'bottom', 'left']) expect(Math.min(...at(`fan-${side}-3`).map((q) => q.distanceTo(at(`fan-${side}-2`)[2]))), `${side} at ${progress}`).toBeLessThan(0.1);
        }
    });

    it.each(sizes)('%d x %d: closed, the lid is down over the standing scalloped box; open, the lid is off and the box lies flat', (L, H) => {
        // Pacdora's 3D view (25 December 2026, 69 x 69 x 138 and 100 x 100 x 138): the cross-shaped piece is a lid over
        // the scalloped box, whose petals stand; the box shows under the lid's rim (33 of 138 under a lid of 105).
        const r = generateDieline(box({ length: L, width: L, depth: H }));
        const rules = slideSquareGiftRules(L, H);
        const world = (p: number) => buildAssembly('slide-square-gift', r, p, 0.5).map((piece) => {
            const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
            return { key: piece.key, fold: piece.fold, min: b.min.clone().add({ x: piece.position[0], y: piece.position[1], z: piece.position[2] }), max: b.max.clone().add({ x: piece.position[0], y: piece.position[1], z: piece.position[2] }) };
        });
        const [lid, scalloped] = world(1);
        expect([lid.key, scalloped.key, lid.fold]).toEqual(['tray', 'insert', 1]);
        expect(scalloped.fold).toBe(SLIDE_SQUARE_GIFT_STEPS.walls[1]);
        // The lid is as wide as its own top and as high as its wall; the box inside it stands the whole height.
        expect([lid.max.x - lid.min.x, lid.max.z - lid.min.z, lid.max.y - lid.min.y].map((v) => Math.round(v * 10) / 10)).toEqual([L + 5, L + 5, rules.trayWall]);
        expect([scalloped.max.x - scalloped.min.x, scalloped.max.z - scalloped.min.z].map((v) => Math.round(v * 10) / 10)).toEqual([L, L]);
        expect(Math.abs(scalloped.max.y - scalloped.min.y - H)).toBeLessThan(1);
        // The corner petals' tips are turned over on the tallest boxes (assembly): nothing meets anything there either.
        const standing = buildAssembly('slide-square-gift', r, 1, 0.5)[1].result.panels;
        for (const fold of [0.3, 0.38, 0.41, 0.43, SLIDE_SQUARE_GIFT_STEPS.walls[1]]) expect(clashesAt(standing, fold), `at ${fold}`).toEqual([]);
        expect(scalloped.min.x - lid.min.x).toBeCloseTo(2.5, 1);
        expect(scalloped.min.z - lid.min.z).toBeCloseTo(2.5, 1);
        // The lid's top lies on the petals' tips, and the box shows under its rim by the height less the lid's wall.
        expect(lid.max.y).toBeGreaterThan(scalloped.max.y);
        expect(lid.max.y - scalloped.max.y).toBeLessThan(1.5);
        expect(Math.abs(lid.min.y - scalloped.min.y - (H - rules.trayWall))).toBeLessThan(2);
        // Open, both pieces lie flat side by side as on the sheet, the lid on the left (Pacdora's view zoomed out, 28 December 2026).
        const [flatLid, flower] = world(0), [halfLid, half] = world(0.5);
        expect([flatLid.key, flatLid.fold, flower.fold]).toEqual(['tray', 0, 0]);
        expect(flower.max.y - flower.min.y).toBeLessThan(0.01);
        expect(flower.max.x - flower.min.x).toBeGreaterThan(L + 2 * rules.wall);
        expect(flatLid.min.y).toBeCloseTo(flower.min.y, 6);
        expect(flower.min.x).toBeGreaterThan(flatLid.max.x);
        const tray = r.panels.filter((q) => q.part === 'tray').flatMap((q) => q.polygon.map((c) => c.x));
        const insert = r.panels.filter((q) => q.part === 'insert').flatMap((q) => q.polygon.map((c) => c.x));
        expect(flower.min.x - flatLid.max.x).toBeCloseTo(Math.min(...tray) - Math.max(...insert), 1);
        // The box stands from 7 %; the lid folds where it lies, mouth up, and is folded before it is lifted.
        for (const p of [0.07, 0.25, 0.5, 0.75]) expect(world(p)[1].fold, `at ${p}`).toBe(scalloped.fold);
        expect(half.fold).toBe(scalloped.fold);
        expect(halfLid.min.y).toBeCloseTo(flower.min.y, 6);
        expect(halfLid.fold).toBeGreaterThan(0.5);
        expect(world(0.69)[0].fold).toBe(1);
        // Pacdora's own order: side walls square at 0.1, dust flaps in at 0.17, ends up at 0.3, their inner walls down at 0.5, one side's at 0.64.
        expect([0.02, 0.1, 0.17, 0.3, 0.5, 0.64].map((p) => Math.round(world(p)[0].fold * 100) / 100)).toEqual([0, 0.15, 0.25, 0.4, 0.75, 0.88]);
        // In the air it touches neither the ground nor the box, and it moves without a jump.
        let last = world(0.6)[0];
        for (let p = 0.61; p <= 1.0001; p += 0.01) {
            const [l, b] = world(Math.min(1, p));
            expect(l.min.y, `ground at ${p}`).toBeGreaterThan(-1e-6);
            if (l.max.x > b.min.x && p < 0.82) expect(l.min.y, `box at ${p}`).toBeGreaterThan(b.max.y);
            expect(l.min.distanceTo(last.min), `jump at ${p}`).toBeLessThan(0.6 * (L + H));
            last = l;
        }
        // Over the box it comes straight down: never lower than seated, and seated from 0.92.
        for (let p = 0.82; p <= 1.0001; p += 0.03) {
            const [l] = world(Math.min(1, p));
            expect(l.min.y, `at ${p}`).toBeGreaterThan(lid.min.y - 1e-6);
            expect([l.min.x, l.min.z].map((v) => Math.round(v * 100) / 100)).toEqual([lid.min.x, lid.min.z].map((v) => Math.round(v * 100) / 100));
        }
        expect(world(0.92)[0].min.y).toBeCloseTo(lid.min.y, 6);
        expect(world(0.88)[0].min.y - lid.min.y).toBeGreaterThan(0.15 * rules.trayWall);
    });
});
