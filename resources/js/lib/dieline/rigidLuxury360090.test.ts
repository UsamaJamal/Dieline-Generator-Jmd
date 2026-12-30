import { readFileSync, readdirSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { dimensionFontInside, formatDimension, pickBasicDimensions, pieceOf, type DimensionPiece } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import info from '@/fixtures/dielines/luxury-rigid-box-360090-pacdora-info.json';
import sizes from '@/fixtures/dielines/luxury-rigid-box-360090-pacdora-sizes.json';
import type { BoxParams, Pt } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { clashesAt, summariseClashes } from '../three/foldCollisions';
import { thicknessRange } from '../three/materials';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, validateParams, withBoard } from './index';
import { hasOverallSize } from './size';
import { LUXURY_360090_PARTS, luxury360090FrameTurnIn, luxury360090Reliefs, luxury360090Sizes, luxury360090TurnIn } from './styles/rigid-luxury-360090';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 360090, "Custom dimensions luxury box rigid box dieline": Manufacture 208.6 × 158.6 × 42 mm in 2 mm board,
 * eight loose pieces (each tray's board and wrap, the interior frame's board and wrap, the hinge's two papers).
 * References, all untouched Pacdora readings of 2026-12-23 in fixtures/dielines: five DXF exports at 2 mm, and the
 * editor's Info panel and piece drawings at the default size in 0.5, 1, 1.5, 2, 3 and 4 mm board. The pieces lie apart,
 * and in another order, on Pacdora's DXF sheet than on ours, so each piece is compared on its own, from its own cut
 * corner; the whole sheet is not compared at once. (Other sizes and boards, read later by hand: rigidLuxury360090Sizes.test.ts.)
 */
const SLUG = 'luxury-rigid-box-360090';
const STYLE = 'rigid-luxury-360090';
const DEFAULT = [208.6, 158.6, 42] as const;
const box = (L: number = DEFAULT[0], W: number = DEFAULT[1], H: number = DEFAULT[2], board = 2): BoxParams => ({
    style: STYLE, construction: 'rigid', unit: 'mm', length: L, width: W, depth: H, thickness: board, rigid: { boardThickness: board, turnIn: 20 },
});
const PARTS = [...LUXURY_360090_PARTS];
const TOLERANCE = 0.02;

const fixtures = 'resources/js/fixtures/dielines/';
const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);

type Line = [Pt, Pt];
type Drawn = { cut: Line[]; crease: Line[]; bleed: Line[] };
const r2 = (v: number) => Math.round(v * 100) / 100;
const r4 = (v: number) => Math.round(v * 10000) / 10000;
const TAN_10 = Math.tan((10 * Math.PI) / 180);

/** Straight pieces of SVG paths; a round is 256 pieces to the full turn. */
const linesOf = (paths: string[]): Line[] =>
    paths.filter(Boolean).flatMap((d) => svgPathToPolylines(d, { arcSegments: 256 })).flatMap(({ pts, closed }) => {
        const all = pts.slice(1).map((b, i): Line => [pts[i], b]);
        return (closed && pts.length > 2 ? [...all, [pts[pts.length - 1], pts[0]] as Line] : all).filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-7);
    });
const toSegment = (p: Pt, [a, b]: Line) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
/** The furthest any point of `from` (every 0.25 mm along it) is from `to`. */
const furthest = (from: Line[], to: Line[]) => {
    let worst = 0;
    for (const [a, b] of from) {
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.25));
        for (let k = 0; k <= steps; k++) {
            const p = { x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps };
            let near = Infinity;
            for (const line of to) near = Math.min(near, toSegment(p, line));
            worst = Math.max(worst, near);
        }
    }
    return worst;
};
/**
 * The straight runs of a drawn line: a piece that carries straight on from the one before counts with it. Pacdora's
 * bleed has a point twice in the middle of a straight edge at 1 mm board, and its two straight papers' cuts have a
 * point or two in the middle of an edge.
 */
const runs = (lines: Line[]) => {
    const rings: Line[][] = [];
    for (const line of lines) {
        const ring = rings[rings.length - 1];
        const last = ring?.[ring.length - 1];
        if (last && Math.hypot(last[1].x - line[0].x, last[1].y - line[0].y) < 1e-6) ring.push(line);
        else rings.push([line]);
    }
    const straightOn = ([a, b]: Line, [c, d]: Line) => {
        const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
        return Math.abs(ux * vy - uy * vx) < 1e-6 * Math.hypot(ux, uy) * Math.hypot(vx, vy) && ux * vx + uy * vy > 0 && Math.hypot(b.x - c.x, b.y - c.y) < 1e-6;
    };
    return rings.reduce((sum, ring) => sum + ring.filter((line, i) => !straightOn(ring[(i + ring.length - 1) % ring.length], line)).length, 0);
};
/** The largest gap between two drawings of the same lines, either way; Infinity when only one has any. */
const gap = (a: Line[], b: Line[]) => (!a.length && !b.length ? 0 : !a.length || !b.length ? Infinity : Math.max(furthest(a, b), furthest(b, a)));

/** One of our pieces, from its own cut corner. */
function ours(result: ReturnType<typeof generateDieline>, part: string): Drawn & { size: [number, number] } {
    const one = extractPart(result, part);
    const cut = linesOf([one.cutPath]);
    const xs = cut.flat().map((p) => p.x), ys = cut.flat().map((p) => p.y);
    return { cut, crease: linesOf(one.creasePaths), bleed: linesOf([one.bleedPath]), size: [r4(Math.max(...xs) - Math.min(...xs)), r4(Math.max(...ys) - Math.min(...ys))] };
}

/* ------------------------------------------------------------------ */
/* Measuring a piece from its lines alone                              */
/* ------------------------------------------------------------------ */

const near = (v: number, w: number) => Math.abs(v - w) < 1e-3;
const distinct = (values: number[]) => values.map(r4).sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 1e-3);
const one = <T,>(found: T[], what: string): T => {
    expect(found, what).toHaveLength(1);
    return found[0];
};
const sorted = ([a, b]: Line): Line => (a.x < b.x - 1e-9 || (Math.abs(a.x - b.x) <= 1e-9 && a.y < b.y) ? [a, b] : [b, a]);
const upright = (lines: Line[]) => lines.map(sorted).filter(([a, b]) => near(a.x, b.x) && Math.abs(a.y - b.y) > 1e-3);
const level = (lines: Line[]) => lines.map(sorted).filter(([a, b]) => near(a.y, b.y) && Math.abs(a.x - b.x) > 1e-3);
const sizeOf = (cut: Line[]) => {
    const pts = cut.flat();
    return [r4(Math.max(...pts.map((p) => p.x))), r4(Math.max(...pts.map((p) => p.y)))];
};
type Lines = { cut: Line[]; crease: Line[] };

/**
 * What a tray's wrap measures, from its lines alone (the same reading for Pacdora's DXF, Pacdora's drawing and ours):
 * turn-ins, edge strips, walls and face from the creases; the back flap, the back ears, the front corner ears, the cut
 * up the corner line, the side wall's step and its turn-in's round from the straight cuts.
 */
function wrapMeasures({ cut, crease }: Lines) {
    const [A, B] = sizeOf(cut);
    const xs = distinct(upright(crease).map(([a]) => a.x)), ys = distinct(level(crease).map(([a]) => a.y));
    // Upright creases: turn-in | edge | face corner | face corner | edge | turn-in. Level: front turn-in | edge | face corner | face corner (the back).
    expect([xs.length, ys.length]).toEqual([6, 4]);
    const [turn, wallTop, corner, far] = xs;
    const [turnTop, top, cornerY, back] = ys;
    const left = (lines: Line[]) => lines.filter(([a, b]) => Math.max(a.x, b.x) < A / 2);
    // The back flap's free edge, across the middle below the face.
    const flap = one(level(cut).filter(([a, b]) => a.x < A / 2 && b.x > A / 2 && a.y > back + 1e-3), 'the back flap\'s edge');
    // A front corner ear: its outer edge, from its turn-in's crease down to its foot.
    const ear = one(left(upright(cut)).filter(([a, b]) => a.x > wallTop + 1 && a.x < corner - 1 && near(a.y, top) && b.y < cornerY), 'a front corner ear\'s outer edge');
    // The cut up the corner line from the front wall's top crease.
    const slit = one(left(upright(cut)).filter(([a, b]) => near(a.x, corner) && near(b.y, top)), 'the cut up the corner line');
    // The side wall's edge, from the round by its turn-in towards the face's corner, and its turn-in's edge from the sheet's side.
    const edge = one(left(level(cut)).filter(([a, b]) => a.x > turn && b.x > wallTop + 1 && b.x < corner && a.y > cornerY - 1e-3 && a.y < cornerY + 5), 'the side wall\'s edge');
    const turnEdge = one(left(level(cut)).filter(([a]) => near(a.x, 0) && a.y > top && a.y < cornerY + 10), 'the side turn-in\'s edge');
    const footEnd = Math.max(...left(level(cut)).filter(([a]) => near(a.y, ear[1].y)).map(([, b]) => b.x));
    return {
        size: [A, B],
        turnIn: { left: r4(turn), right: r4(A - xs[5]), top: r4(turnTop) },
        edge: { left: r4(wallTop - turn), right: r4(xs[5] - xs[4]), top: r4(top - turnTop) },
        wall: { left: r4(corner - wallTop), right: r4(xs[4] - xs[3]), top: r4(cornerY - top) },
        face: [r4(far - corner), r4(back - cornerY)],
        back: { flap: r4(flap[0].y - back), ear: r4(B - back) },
        ear: { width: r4(corner - ear[0].x), foot: r4(cornerY - ear[1].y), short: r4(corner - footEnd - (cornerY - ear[1].y)) },
        slit: r4(slit[1].y - slit[0].y),
        step: r4(edge[0].y - cornerY),
        round: r4(turnEdge[0].y - edge[0].y),
    };
}
/** What the rules give for a tray's wrap. */
function wrapRule(L: number, W: number, H: number, t: number) {
    const turn = luxury360090TurnIn(H);
    const { edge, step, nick, foot, radius } = luxury360090Reliefs(t);
    const wall = r4(H + 0.3);
    return {
        size: [r4(L + 0.7 + 2 * (turn + edge + wall)), r4(W + 0.7 + 2 * turn + edge + wall + 10)],
        turnIn: { left: turn, right: turn, top: turn },
        edge: { left: r4(edge), right: r4(edge), top: r4(edge) },
        wall: { left: wall, right: wall, top: wall },
        face: [r4(L + 0.7), r4(W + 0.7)],
        back: { flap: turn, ear: turn + 10 },
        ear: { width: turn, foot: r4(foot), short: 0.15 },
        slit: r4(nick),
        step: r4(step),
        round: r4(radius),
    };
}

/** What a tray's board measures: its floor and walls from the creases, its corners' cut, and the nicks its corner squares hang on. */
function boardMeasures({ cut, crease }: Lines) {
    const [A, B] = sizeOf(cut);
    const xs = distinct(upright(crease).map(([a]) => a.x)), ys = distinct(level(crease).map(([a]) => a.y));
    expect([xs.length, ys.length]).toEqual([2, 2]);
    // Up the left wall's head end: cut from the board's edge to the nick, and from the nick's end to the floor's corner.
    const ends = upright(cut).filter(([a, b]) => near(a.x, xs[0]) && b.y <= ys[0] + 1e-3);
    expect(ends).toHaveLength(2);
    const slanted = cut.map(sorted).filter(([a, b]) => !near(a.x, b.x) && !near(a.y, b.y));
    expect(slanted).toHaveLength(4);
    return {
        size: [A, B], floor: [r4(xs[1] - xs[0]), r4(ys[1] - ys[0])], wall: [r4(xs[0]), r4(A - xs[1]), r4(ys[0]), r4(B - ys[1])],
        corner: distinct(slanted.flatMap(([a, b]) => [Math.abs(b.x - a.x), Math.abs(b.y - a.y)])),
        nick: distinct(ends.flatMap(([a, b]) => [a.y, b.y])),
    };
}
const boardRule = (L: number, W: number, H: number, t: number) => ({
    size: [r4(L + 2 * H), r4(W + 2 * H)], floor: [L, W], wall: [H, H, H, H], corner: [H / 2], nick: [0, Math.min(2 * t, 4), Math.min(4 * t, 8), H],
});

/** The interior frame's board: its two halves' walls, its height, and the notches and tongues at their ends. */
function frameBoardMeasures({ cut, crease }: Lines) {
    const [A, B] = sizeOf(cut);
    const folds = distinct(upright(crease).filter(([a, b]) => b.y - a.y > 1).map(([a]) => a.x));
    // A crease a ten-thousandth long, where the first half's two walls meet at the board's top.
    const stub = one(crease.map(sorted).filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) < 1), 'the short crease');
    expect(folds).toHaveLength(2);
    const xs = distinct(upright(cut).map(([a]) => a.x));
    // First half: its end, the notch's foot | the notch's foot, its end. Second half: the tongue's end, its end | its end, the tongue's end.
    expect(xs).toHaveLength(8);
    return {
        size: [A, B],
        first: [r4(folds[0]), r4(xs[3] - folds[0])],
        second: [r4(folds[1] - xs[5]), r4(xs[6] - folds[1])],
        apart: r4(xs[5] - xs[3]),
        board: [r4(xs[1]), r4(xs[3] - xs[2]), r4(xs[5] - xs[4]), r4(xs[7] - xs[6])],
        notch: distinct(level(cut).map(([a]) => a.y)),
        stub: [r4(stub[0].x), r4(stub[1].y - stub[0].y)],
    };
}
function frameBoardRule(L: number, W: number, H: number, t: number) {
    const h = H + 10 - t;
    const [a, b] = [L - 2 * t - 0.8, W - 2 * t - 0.8];
    return {
        size: [r4(2 * (L + W) - 8 * t + 16.8), r4(h)], first: [r4(a), r4(b)], second: [r4(a - t), r4(b - t)], apart: r4(20 + t),
        board: [t, t, t, t], notch: [0, r4(h / 4), r4((3 * h) / 4), r4(h)], stub: [r4(a + b), 0.0001],
    };
}

/** The interior frame's wrap: its turn-in, edge strip and wall from the creases, its walls, its ears and their slant. */
function frameWrapMeasures({ cut, crease }: Lines) {
    const [A, B] = sizeOf(cut);
    const ys = distinct(level(crease).map(([a]) => a.y));
    const xs = distinct(upright(crease).filter(([a, b]) => b.y - a.y > 1).map(([a]) => a.x));
    expect([xs.length, ys.length]).toEqual([4, 2]);
    // The first half's ears' edges, then the second half's two ends (its first one above the wall as well).
    const ends = distinct(upright(cut).filter(([a, b]) => b.y - a.y > B / 2).map(([a]) => a.x));
    expect(ends).toHaveLength(4);
    const ear = one(upright(cut).filter(([a]) => near(a.x, 0)), 'the first ear\'s edge');
    // A turn-in's side: from the sheet's top down to where its slot's round starts.
    const tab = upright(cut).filter(([a]) => near(a.y, 0));
    return {
        size: [A, B],
        turnIn: ys[0], edge: r4(ys[1] - ys[0]), wall: r4(B - ys[1]),
        ear: [r4(xs[0]), r4(ends[1] - xs[2])], slant: r4(ear[0].y - ys[1]),
        first: [r4(xs[1] - xs[0]), r4(xs[2] - xs[1])],
        second: [r4(xs[3] - ends[2]), r4(ends[3] - xs[3])],
        apart: r4(ends[2] - ends[1]),
        tabs: tab.length, tabFoot: distinct(tab.map(([, b]) => b.y)),
    };
}
/**
 * The strip over a board's edge as read on Pacdora at every tenth of a millimetre (29 December 2026): the board and 0.5, to the tenth
 * below, and a tenth less at six boards.
 */
const SHORT_STRIPS = [6, 14, 19, 24, 29, 34];
const strip = (t: number) => { const tenths = Math.floor(Math.round(t * 100) / 10); return (tenths + 5 - (SHORT_STRIPS.includes(Math.round(t * 1000) / 100) ? 1 : 0)) / 10; };
function frameWrapRule(L: number, W: number, H: number, t: number) {
    const wall = H + 10 - t;
    const turn = luxury360090FrameTurnIn(wall);
    const ear = luxury360090TurnIn(H);
    const [long, short] = [L - 2 * t - 0.5, W - 2 * t - 1.3];
    return {
        size: [r4(2 * ear + 20 + 2 * long + 2 * short - 0.3), r4(turn + strip(t) + wall)],
        turnIn: turn, edge: r4(strip(t)), wall: r4(wall),
        ear: [ear, ear], slant: r4(ear * TAN_10),
        first: [r4(long), r4(short)], second: [r4(long - 0.3), r4(short)], apart: 20,
        tabs: 8, tabFoot: [r4(turn - t)],
    };
}

/** A paper cut straight: its size and where its creases cross it. */
const stripMeasures = ({ cut, crease }: Lines) => ({ size: sizeOf(cut), creases: distinct(level(crease).map(([a]) => a.y)), across: distinct(level(crease).flatMap(([a, b]) => [a.x, b.x])) });
function insideRule(L: number, H: number, t: number) {
    const flap = luxury360090TurnIn(H) - 0.5;
    return { size: [r4(L - 0.5 - 2 * t), r4(2 * flap + 2 * t + 1.5)], creases: [r4(flap), r4(flap + t + 0.75), r4(flap + 2 * t + 1.5)], across: [0, r4(L - 0.5 - 2 * t)] };
}
const backRule = (L: number, H: number) => ({ size: [r4(L - 0.5), r4(2 * H - 1)], creases: [r4(H - 0.5)], across: [0, r4(L - 0.5)] });

/** Every piece measured, by the piece's part. */
function measures(part: string, lines: Lines) {
    if (part === 'base' || part === 'lid') return wrapMeasures(lines);
    if (part === 'base-board' || part === 'lid-board') return boardMeasures(lines);
    if (part === 'sleeve-board') return frameBoardMeasures(lines);
    if (part === 'sleeve') return frameWrapMeasures(lines);
    return stripMeasures(lines);
}
function rule(part: string, L: number, W: number, H: number, t: number) {
    if (part === 'base' || part === 'lid') return wrapRule(L, W, H, t);
    if (part === 'base-board' || part === 'lid-board') return boardRule(L, W, H, t);
    if (part === 'sleeve-board') return frameBoardRule(L, W, H, t);
    if (part === 'sleeve') return frameWrapRule(L, W, H, t);
    return part === 'lid-liner' ? insideRule(L, H, t) : backRule(L, H);
}

/* ------------------------------------------------------------------ */
/* Pacdora's DXF exports: eight pieces stacked up the sheet            */
/* ------------------------------------------------------------------ */

/** The pieces up the DXF sheet (the two wraps are the same, and so are the two boards). */
const DXF_ORDER = ['base', 'sleeve', 'lid', 'lid-liner', 'back-strip', 'base-board', 'lid-board', 'sleeve-board'] as const;
const DXF_SIZES: [number, number, number][] = [[208.6, 158.6, 42], [170.6, 130.6, 30], [250.6, 158.6, 42], [250.6, 190.6, 42], [250.6, 190.6, 60]];
const dxfName = ([L, W, H]: number[]) => `luxury-rigid-box-360090-${L}x${W}x${H}-rigid-2mm-reference.dxf`;

/** A reference DXF cut into its pieces: each as a DXF of its own, and as lines and rounds from its cut corner, y down. */
function referencePieces(size: number[]) {
    const dxf = readFileSync(fixtures + dxfName(size), 'utf8').replaceAll('\r', '');
    const [header, records] = dxf.split('\nENTITIES\n');
    const entities = records.split('  0\nENDSEC')[0].split(/(?= {2}0\n(?:LINE|ARC)\n)/).filter((e) => e.trim());
    const at = (entity: string, code: number) => Number(entity.split(`\n${String(code).padStart(3)}\n`)[1].split('\n')[0]);
    const layer = (entity: string) => entity.split('\n  8\n')[1].split('\n')[0];
    const spans = entities.map((entity) => {
        const arc = entity.startsWith('  0\nARC');
        const [lo, hi] = arc ? [at(entity, 20) - at(entity, 40), at(entity, 20) + at(entity, 40)] : [Math.min(at(entity, 20), at(entity, 21)), Math.max(at(entity, 20), at(entity, 21))];
        return { entity, lo, hi, arc };
    }).sort((a, b) => a.lo - b.lo);
    const groups: (typeof spans)[] = [];
    let top = -Infinity;
    for (const span of spans) {
        if (span.lo > top + 1e-6) groups.push([]);
        groups[groups.length - 1].push(span);
        top = Math.max(top, span.hi);
    }
    return { count: entities.length, pieces: groups.map((group) => {
        const text = header + '\nENTITIES\n' + group.map((g) => g.entity).join('') + '  0\nENDSEC\n  0\nEOF\n';
        const cuts = group.filter((g) => layer(g.entity) === 'cuts');
        const x0 = Math.min(...cuts.map((g) => (g.arc ? at(g.entity, 10) - at(g.entity, 40) : Math.min(at(g.entity, 10), at(g.entity, 11)))));
        const y1 = Math.max(...cuts.map((g) => g.hi));
        const lines = (name: string): Line[] => group.filter((g) => !g.arc && layer(g.entity) === name)
            .map((g): Line => [{ x: at(g.entity, 10) - x0, y: y1 - at(g.entity, 20) }, { x: at(g.entity, 11) - x0, y: y1 - at(g.entity, 21) }]);
        const arcs = group.filter((g) => g.arc).map((g) => ({ x: r4(at(g.entity, 10) - x0), y: r4(y1 - at(g.entity, 20)), r: at(g.entity, 40), layer: layer(g.entity) }));
        const count = (name: string, arc: boolean) => group.filter((g) => g.arc === arc && layer(g.entity) === name).length;
        return { text, cut: lines('cuts'), crease: lines('folds'), bleed: lines('bleeds'), arcs, entities: group.length, counts: [count('cuts', false), count('cuts', true), count('folds', false), count('bleeds', false)] };
    }) };
}

const drawn = (d: Lines): Lines => ({ cut: d.cut, crease: d.crease });
/** Cut lines, cut rounds, folds and bleed lines of each piece in Pacdora's DXF at 2 mm, in DXF_ORDER. */
const DXF_COUNTS = [[40, 12, 20, 28], [25, 8, 13, 22], [40, 12, 20, 28], [6, 0, 3, 4], [5, 0, 1, 4], [24, 0, 4, 0], [24, 0, 4, 0], [26, 0, 3, 0]];

describe('luxury rigid box vs Pacdora 360090: the DXF exports at 2 mm', { timeout: 180_000 }, () => {
    it('has all five reference sizes', () => {
        expect(readdirSync(fixtures).filter((f) => f.includes('-360090-') && f.endsWith('-reference.dxf')).sort()).toEqual(DXF_SIZES.map(dxfName).sort());
    });

    describe.each(DXF_SIZES)('%s × %s × %s mm', (L, W, H) => {
        const reference = referencePieces([L, W, H]);
        const result = generateDieline(box(L, W, H));

        it('is eight pieces of 376 lines and rounds', () => {
            expect(reference.pieces).toHaveLength(8);
            // Cut lines, cut rounds, folds, bleed lines.
            expect(reference.pieces.map((piece) => piece.counts)).toEqual(DXF_COUNTS);
            expect(reference.pieces.map((piece) => piece.entities)).toEqual(DXF_COUNTS.map((counts) => counts.reduce((a, b) => a + b)));
            expect(reference.count).toBe(376);
            // The two wraps are one drawing, and so are the two boards.
            for (const [a, b] of [[0, 2], [5, 6]]) for (const layer of ['cut', 'crease', 'bleed'] as const) expect(gap(reference.pieces[a][layer], reference.pieces[b][layer])).toBeLessThan(1e-6);
        });

        it.each(DXF_ORDER.map((part, i) => [part, i] as const))('%s: cut, crease and bleed lines within 0.02 mm', (part, i) => {
            const piece = reference.pieces[i];
            const local = extractPart(result, part);
            const { layers, referenceOverallMm: size } = compareDielineDxf(piece.text, dielineToDxf(local), TOLERANCE);
            expect([r4(local.overallSize.width), r4(local.overallSize.height)], 'cut size').toEqual([r4(size.width), r4(size.height)]);
            const board = part.endsWith('-board');
            expect(layers.cut.status, JSON.stringify(layers.cut)).toBe('sampled match');
            expect(layers.crease.status, JSON.stringify(layers.crease)).toBe('sampled match');
            // The boards have no bleed.
            expect(layers.bleed.status, JSON.stringify(layers.bleed)).toBe(board ? 'absent in both; not checked' : 'sampled match');
            // Straight lines are the same lines; our rounds are 32 straight pieces each, and a bleed's corners are merged to the thousandth.
            for (const name of ['cut', 'crease', 'bleed'] as const) {
                if (!layers[name].referenceToCandidate) continue;
                const worst = Math.max(layers[name].referenceToCandidate.maxMm, layers[name].candidateToReference.maxMm);
                expect(worst, name).toBeLessThan(name === 'crease' ? 0.0001 : 0.003);
            }
            // As many lines as Pacdora draws: every crease, and every line of the bleed.
            const own = ours(result, part);
            expect(own.crease, 'creases').toHaveLength(piece.counts[2]);
            expect(own.bleed, 'bleed lines').toHaveLength(piece.counts[3]);
        });

        it.each(DXF_ORDER.map((part, i) => [part, i] as const))('%s: turn-ins, walls, ears, flaps and tongues, measured on the reference, are the rules\' and ours', (part, i) => {
            const theirs = measures(part, reference.pieces[i]);
            expect(theirs).toEqual(rule(part, L, W, H, 2));
            expect(measures(part, drawn(ours(result, part))), 'ours').toEqual(theirs);
        });

        it('wraps: the rounds are the board (the back slots and corners) and 1.5 mm (the turn-ins\' corners), where the rules put them', () => {
            const { wrap, frame } = luxury360090Sizes(box(L, W, H));
            const T = wrap.turnIn;
            const O = T + 2.5 + wrap.wall;
            const [X1, Y1] = [O + wrap.length, O + wrap.width];
            const width = 2 * O + wrap.length;
            const centres = (piece: (typeof reference.pieces)[number]) => [...new Set(piece.arcs.map((arc) => `${arc.r} ${arc.x} ${arc.y}`))].sort();
            const at = (r: number, x: number, y: number) => `${r} ${r4(x)} ${r4(y)}`;
            for (const i of [0, 2]) {
                expect(reference.pieces[i].arcs.map((arc) => arc.layer)).toEqual(Array(12).fill('cuts'));
                expect(centres(reference.pieces[i])).toEqual([
                    // The side turn-ins' and the front turn-in's corners: one round each.
                    at(1.5, T + 1.5, O + 2), at(1.5, width - T - 1.5, O + 2), at(1.5, O + 1.5, T + 1.5), at(1.5, X1 - 1.5, T + 1.5),
                    // The back slots' ends and the rounds at the face's back corners: two arcs each.
                    at(2, T - 2, Y1), at(2, width - T + 2, Y1), at(2, O, Y1 + 2), at(2, X1, Y1 + 2),
                ].sort());
            }
            // The frame's wrap: eight arcs of the board's radius, seven of them on the turn-in's crease less the board.
            expect(reference.pieces[1].arcs.map((arc) => [arc.r, arc.layer])).toEqual(Array(8).fill([2, 'cuts']));
            expect(reference.pieces[1].arcs.filter((arc) => near(arc.y, frame.turnIn - 2))).toHaveLength(7);
        });
    });

    it('turns in half the wall and never over 20 mm: 15 at 30 high, 20 at 42 and 60; on the frame 19 at 30 high', () => {
        const read = DXF_SIZES.map(([L, W, H]) => {
            const pieces = referencePieces([L, W, H]).pieces;
            return [H, wrapMeasures(pieces[0]).turnIn.left, frameWrapMeasures(pieces[1]).turnIn];
        });
        expect(read).toEqual([[42, 20, 20], [30, 15, 19], [42, 20, 20], [42, 20, 20], [60, 20, 20]]);
        for (const [H, tray, frame] of read) expect([luxury360090TurnIn(H), luxury360090FrameTurnIn(H + 8)]).toEqual([tray, frame]);
        // Between the heights read: to the whole millimetre below (25 high reads 12 in rigidLuxury360090Sizes.test.ts; the others are not verified).
        expect([20, 25, 30, 31, 33, 39, 40, 41, 100].map(luxury360090TurnIn)).toEqual([10, 12, 15, 15, 16, 19, 20, 20, 20]);
        // The frame's: by its board's height, 20 under 80 mm and 30 from there (the lead's fourteen probes, same file).
        expect([28, 33, 38, 39, 40, 44, 79, 79.9, 80, 108, 200].map(luxury360090FrameTurnIn)).toEqual([14, 16, 19, 19, 20, 20, 20, 20, 30, 30, 30]);
    });

    it('controls: a box 0.1 mm longer, wider or higher, or in 2.1 mm board, fails against the default export', () => {
        const reference = referencePieces([...DEFAULT]);
        const failing = (params: BoxParams) => DXF_ORDER.filter((part, i) => {
            const { layers } = compareDielineDxf(reference.pieces[i].text, dielineToDxf(extractPart(generateDieline(params), part)), TOLERANCE);
            return layers.cut.status !== 'sampled match' || layers.crease.status !== 'sampled match';
        });
        expect(failing(box())).toEqual([]);
        expect(failing(box(208.7))).toEqual([...DXF_ORDER]);
        // The hinge's papers are as long as the box and no wider with it.
        expect(failing(box(208.6, 158.7))).toEqual(DXF_ORDER.filter((part) => part !== 'lid-liner' && part !== 'back-strip'));
        // The inside paper follows the turn-in, which stays 20 mm.
        expect(failing(box(208.6, 158.6, 42.1))).toEqual(DXF_ORDER.filter((part) => part !== 'lid-liner'));
        // The back paper has no board in it, and the trays' boards only in their corner nicks, which stay 4 mm.
        expect(failing(box(208.6, 158.6, 42, 2.1))).toEqual(DXF_ORDER.filter((part) => !['back-strip', 'base-board', 'lid-board'].includes(part)));
        expect(failing(box(208.6, 158.6, 42, 1.9))).toEqual(DXF_ORDER.filter((part) => part !== 'back-strip'));
        // And the bleed alone: the cut outline moved out 3 mm is not Pacdora's bleed.
        const plain = generateDieline(box());
        const moved = { ...extractPart(plain, 'base'), bleedPath: '' };
        expect(compareDielineDxf(reference.pieces[0].text, dielineToDxf(moved), TOLERANCE).layers.bleed.status).not.toBe('sampled match');
    });
});

/* ------------------------------------------------------------------ */
/* Pacdora's editor: each piece's own drawing, and the Info panel      */
/* ------------------------------------------------------------------ */

/** A piece as Pacdora drew it on its canvas: cut in #2028b0, creases as red lines, the bleed 3 mm up and left of its own corner. */
function pacdoraDrawing(svg: string): Drawn {
    const tags = svg.match(/<(?:path|line)\b[^>]*>/g) ?? [];
    const attr = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1] ?? '';
    const paths = (stroke: string) => tags.filter((tag) => tag.startsWith('<path') && attr(tag, 'stroke') === stroke).map((tag) => attr(tag, 'd'));
    const bleed = tags.filter((tag) => tag.startsWith('<path') && attr(tag, 'stroke') === '#46ba00');
    for (const tag of bleed) expect(attr(tag, 'transform')).toBe('translate(-3, -3)');
    return {
        cut: linesOf(paths('#2028b0')),
        crease: linesOf(tags.filter((tag) => tag.startsWith('<line') && attr(tag, 'stroke') === '#fa0000').map((tag) => `M${attr(tag, 'x1')} ${attr(tag, 'y1')} L${attr(tag, 'x2')} ${attr(tag, 'y2')}`)),
        bleed: linesOf(bleed.map((tag) => attr(tag, 'd'))).map(([a, b]): Line => [{ x: a.x - 3, y: a.y - 3 }, { x: b.x - 3, y: b.y - 3 }]),
    };
}
/** The radii of the rounds in Pacdora's cut. */
const drawnRadii = (svg: string) => {
    const cut = /<path[^>]*stroke="#2028b0"[^>]*\sd="([^"]*)"/.exec(svg)![1];
    return [...cut.matchAll(/A\s*([\d.]+)\s*,\s*([\d.]+)/g)].map((m) => Number(m[1]));
};

type Entry = { t: number; label: string; inputs: number[]; pieces: { w: number; h: number }[]; inner: number[]; outer: number[]; svgs: string[] };
const ENTRIES = Object.values(info.entries as unknown as Record<string, Entry>).sort((a, b) => a.t - b.t);
const atBoard = (t: number, size: readonly number[] = DEFAULT) => generateDieline({ ...box(...size), ...withBoard(box(...size), t, 'manufacture') });
/** The wraps' small cuts as read on Pacdora's drawings: the side wall's step, the edge strip's straight part, the round, the cut up the corner line, the ear's foot. */
const RELIEFS: Record<string, number[]> = { 0.5: [0, 0.5, 0.5, 0.3, 2.5], 1: [0.5, 0.5, 1, 0.5, 2.5], 1.5: [0.5, 1, 1, 0.5, 2.5], 2: [0.5, 1, 1.5, 0.5, 2.5], 3: [1, 1, 2.5, 1, 3], 4: [1, 1.5, 3, 1, 4] };
/** The same at four more boards, read by the lead at 208.6 × 220 × 42 on 24 December 2026 (fixtures: luxury-rigid-box-360090-pacdora-sizes.json). */
const RELIEFS_LATER: Record<string, number[]> = { 0.7: [0, 0.7, 0.5, 0.4, 2.5], 1.8: [0.5, 0.8, 1.5, 0.5, 2.5], 2.5: [0.5, 1, 2, 0.5, 2.5], 3.5: [1, 1, 3, 1, 3.5] };
/** Creases of each piece, and the straight edges of the two wraps' bleeds, on Pacdora's drawing at each board. */
const CREASES = [4, 20, 4, 20, 3, 13, 3, 1];
const BLEED_LINES: Record<string, number[]> = { 0.5: [28, 21], 1: [29, 22], 1.5: [29, 22], 2: [28, 22], 3: [40, 26], 4: [74, 64] };

describe('luxury rigid box vs Pacdora 360090: every board thickness', { timeout: 180_000 }, () => {
    it('has the eight pieces in Pacdora\'s order, each named as there, no name twice', () => {
        const result = generateDieline(box());
        expect(result.parts).toEqual(PARTS);
        expect(result.parts).toHaveLength(8);
        expect(result.sheetLabels?.map((l) => l.text)).toEqual(info.pieceNames);
        expect(info.pieceNames).toEqual([
            'Hard board paper of bottom box', 'Wrapping paper of bottom box', 'Hard board paper of top box', 'Wrapping paper of top box',
            'Hard board paper of interior frame', 'wrapping paper of interior frame', 'Inside - Connection paper', 'Back - Connection paper',
        ]);
        expect(new Set(result.sheetLabels?.map((l) => l.text)).size).toBe(8);
        expect(new Set(result.panels.map((p) => p.part))).toEqual(new Set(PARTS));
        expect(new Set(result.panels.map((p) => p.id)).size).toBe(result.panels.length);
        // Each name is whole over its own piece, in the order of the pieces.
        result.sheetLabels!.forEach((label, i) => {
            const pts = result.panels.filter((p) => p.part === PARTS[i]).flatMap((p) => p.polygon);
            expect([r4(label.x), r4(label.width)], label.text).toEqual([r4(Math.min(...pts.map((p) => p.x))), r4(Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)))]);
            expect(label.y, label.text).toBeLessThan(Math.min(...pts.map((p) => p.y)));
            expect(label.y, label.text).toBeGreaterThan(Math.min(...pts.map((p) => p.y)) - 10);
        });
        // Four boards to cut: each tray's in one piece, the frame's in two.
        expect(result.chipboard?.map((c) => [c.part, c.width, c.height, c.quantity])).toEqual([
            ['base-board', 292.6, 242.6, 1], ['lid-board', 292.6, 242.6, 1], ['sleeve-board', 357.6, 50, 1], ['sleeve-board', 357.6, 50, 1],
        ]);
        expect(new Set(result.chipboard?.map((c) => c.name)).size).toBe(4);
    });

    it('counts: panels, creases and cut outlines of each piece', () => {
        const result = generateDieline(box());
        const count = (part: string) => result.panels.filter((p) => p.part === part).length;
        // A board: the floor and four walls. A wrap: the face, three walls and their turn-ins, the back flap, two front ears and two back ears with their turn-ins.
        expect(PARTS.map(count)).toEqual([5, 16, 5, 16, 4, 10, 4, 2]);
        expect(PARTS.map((part) => extractPart(result, part).creasePaths.length)).toEqual(CREASES);
        expect(result.creasePaths).toHaveLength(68);
        // A board's outline and its sixteen corner cuts; a wrap's outline and its two cuts up the corner lines; the frame's pieces are two outlines each.
        expect(PARTS.map((part) => svgPathToPolylines(extractPart(result, part).cutPath).length)).toEqual([17, 3, 17, 3, 2, 2, 1, 1]);
        // A wrap's cut: 40 straight lines and twelve arcs of 32 pieces, as in Pacdora's DXF. The frame's wrap: 25 and eight.
        expect(ours(result, 'base').cut).toHaveLength(40 + 12 * 32);
        expect(ours(result, 'sleeve').cut).toHaveLength(25 + 8 * 32);
        expect(ours(result, 'base-board').cut).toHaveLength(24);
        expect(ours(result, 'sleeve-board').cut).toHaveLength(26);
    });

    it('reads Pacdora at 0.5, 1, 1.5, 2, 3 and 4 mm, at the default size', () => {
        expect(ENTRIES.map((e) => e.t)).toEqual([0.5, 1, 1.5, 2, 3, 4]);
        expect(info.input).toEqual([...DEFAULT]);
        for (const entry of ENTRIES) {
            expect(entry.label).toBe('Manufacture dimensions');
            // L, W, H, the board, then the three sizes written on the canvas.
            expect(entry.inputs).toEqual([...DEFAULT, entry.t, 208.6, 42, 158.6]);
            expect(entry.svgs).toHaveLength(8);
            expect(entry.pieces).toHaveLength(8);
            // The two trays are drawn alike.
            for (const [a, b] of [[0, 2], [1, 3]]) for (const layer of ['cut', 'crease', 'bleed'] as const) expect(gap(pacdoraDrawing(entry.svgs[a])[layer], pacdoraDrawing(entry.svgs[b])[layer])).toBeLessThan(1e-9);
        }
    });

    describe.each(ENTRIES.map((entry) => [entry.t, entry] as const))('%s mm board', (t, entry) => {
        const result = atBoard(t);
        const [L, W, H] = DEFAULT;

        it('inner and outer size as Pacdora\'s Info shows them', () => {
            const { inner, knife, outer } = result.sizes!;
            expect([inner.length, inner.width, inner.depth]).toEqual(entry.inner);
            expect([outer.length, outer.width, outer.depth]).toEqual(entry.outer);
            expect(knife).toEqual({ length: L, width: W, depth: H });
            expect(entry.inner).toEqual([r2(L - 4 * t - 0.6), r2(W - 4 * t - 0.6), r2(2 * H - 2 * t)]);
            expect(entry.outer).toEqual([r2(L + 0.3), r2(W + 0.3), r2(2 * H + t + 0.3)]);
        });

        it('each piece\'s size as Pacdora\'s Info shows it', () => {
            PARTS.forEach((part, i) => {
                const own = ours(result, part);
                expect([r2(own.size[0]), r2(own.size[1])], part).toEqual([entry.pieces[i].w, entry.pieces[i].h]);
                const sheet = extractPart(result, part).overallSize;
                expect([r2(sheet.width), r2(sheet.height)], `${part} sheet`).toEqual([entry.pieces[i].w, entry.pieces[i].h]);
                expect((rule(part, L, W, H, t).size as number[]).map(r2), `${part} by the rules`).toEqual([entry.pieces[i].w, entry.pieces[i].h]);
            });
        });

        it.each(PARTS.map((part, i) => [part, i] as const))('%s: cut, crease and bleed lines within 0.02 mm of Pacdora\'s drawing, both ways', (part, i) => {
            const theirs = pacdoraDrawing(entry.svgs[i]);
            const own = ours(result, part);
            expect(theirs.cut.length).toBeGreaterThan(0);
            expect(furthest(theirs.cut, own.cut), 'Pacdora\'s cut on ours').toBeLessThanOrEqual(TOLERANCE);
            expect(furthest(own.cut, theirs.cut), 'our cut on Pacdora\'s').toBeLessThanOrEqual(TOLERANCE);
            expect(gap(theirs.crease, own.crease), 'crease').toBeLessThanOrEqual(TOLERANCE);
            expect(gap(theirs.bleed, own.bleed), 'bleed').toBeLessThanOrEqual(TOLERANCE);
            // In fact far nearer: the rounds' straight pieces, and at 0.5 mm the bleed round the half millimetre rounds.
            expect(gap(theirs.cut, own.cut), 'cut').toBeLessThan(0.003);
            expect(gap(theirs.crease, own.crease), 'crease').toBeLessThan(1e-6);
            expect(gap(theirs.bleed, own.bleed), 'bleed').toBeLessThan(t < 1 ? 0.005 : 0.002);
            // Boards carry no bleed; every piece is creased; the bleed has as many lines as Pacdora's.
            expect(theirs.bleed.length > 0).toBe(!part.endsWith('-board'));
            expect(theirs.crease).toHaveLength(CREASES[i]);
            expect(own.crease).toHaveLength(CREASES[i]);
            const lines = part === 'base' || part === 'lid' ? BLEED_LINES[String(t)][0] : part === 'sleeve' ? BLEED_LINES[String(t)][1] : part.endsWith('-board') ? 0 : 4;
            expect([runs(theirs.bleed), runs(own.bleed), own.bleed.length], 'bleed lines').toEqual([lines, lines, lines]);
            // Pacdora draws one line more than there are edges in the frame wrap's bleed at 1 mm: a point twice in the middle of a straight edge.
            expect(theirs.bleed.length - lines).toBe(part === 'sleeve' && t === 1 ? 1 : 0);
        });

        it.each(PARTS.map((part, i) => [part, i] as const))('%s: turn-ins, walls, ears, flaps and tongues, measured on Pacdora\'s drawing, are the rules\' and ours', (part, i) => {
            const own = measures(part, drawn(ours(result, part)));
            expect(own).toEqual(rule(part, L, W, H, t));
            // Pacdora's rounds are arcs there, so its wrap is measured through its straight lines only: the same but for the round, read below.
            const theirs = measures(part, pacdoraDrawing(entry.svgs[i]));
            expect(theirs, 'Pacdora\'s').toEqual(own);
        });

        it('the wraps\' small cuts and rounds are as read at this board', () => {
            const read = wrapMeasures(pacdoraDrawing(entry.svgs[1]));
            const radii = drawnRadii(entry.svgs[1]);
            const [step, straight, radius, slit, foot] = RELIEFS[String(t)];
            // Four rounds at the turn-ins' corners and the board's at the back (two slots and two corners, each drawn as two arcs), in the outline's order.
            expect([...radii].sort((a, b) => a - b)).toEqual([radius, radius, radius, radius, t, t, t, t, t, t, t, t].sort((a, b) => a - b));
            expect([read.step, r4(read.edge.left - radius), read.round, read.slit, read.ear.foot]).toEqual([step, straight, radius, slit, foot]);
            const rules = luxury360090Reliefs(t);
            expect([rules.step, rules.straight, rules.radius, rules.nick, rules.foot].map(r4)).toEqual([step, straight, radius, slit, foot]);
            expect([rules.edge, rules.slot]).toEqual([t + 0.5, t]);
            expect(drawnRadii(entry.svgs[5])).toEqual(Array(8).fill(t));
        });

        it('controls: the next board read, and a box 0.1 mm bigger, are out of tolerance against this drawing', () => {
            const other = ENTRIES.find((e) => e.t !== t && Math.abs(e.t - t) <= 1)!;
            for (const wrong of [atBoard(other.t), atBoard(t, [L + 0.1, W + 0.1, H + 0.1])]) {
                // Every piece with board in it, or with the box's size.
                for (const part of ['base', 'sleeve-board', 'sleeve'] as const) {
                    const theirs = pacdoraDrawing(entry.svgs[PARTS.indexOf(part)]);
                    const own = ours(wrong, part);
                    expect(Math.max(gap(theirs.cut, own.cut), gap(theirs.crease, own.crease)), part).toBeGreaterThan(TOLERANCE);
                }
            }
        });
    });

    it('the board\'s corner nicks are two boards from the wall\'s end and two boards long, 4 mm at most', () => {
        const nicks = ENTRIES.map((entry) => boardMeasures(pacdoraDrawing(entry.svgs[0])).nick.slice(1, 3));
        expect(nicks).toEqual([[1, 2], [2, 4], [3, 6], [4, 8], [4, 8], [4, 8]]);
    });

    it('the wraps\' small cuts at the four boards read later are the rules\' and ours', () => {
        for (const [board, [step, straight, radius, slit, foot]] of Object.entries(RELIEFS_LATER)) {
            const t = Number(board);
            const rules = luxury360090Reliefs(t);
            expect([t, rules.step, rules.straight, rules.radius, rules.nick, rules.foot].map(r4)).toEqual([t, step, straight, radius, slit, foot]);
            const own = wrapMeasures(drawn(ours(generateDieline(box(208.6, 220, 42, t)), 'base')));
            expect([t, own.step, r4(own.edge.left - own.round), own.round, own.slit, own.ear.foot]).toEqual([t, step, straight, radius, slit, foot]);
        }
        // The round is four fifths of the board to the half millimetre: three quarters would not give 3 mm at 3.5 mm board.
        expect(Math.round(2 * 0.75 * 3.5) / 2).toBe(2.5);
    });

    it('takes the boards Pacdora takes at every size read, from 0.5 mm to a top that follows the size', () => {
        expect(sizes.boardRangeTop.length).toBeGreaterThanOrEqual(40);
        for (const [L, W, H, top] of sizes.boardRangeTop) expect(thicknessRange(box(L, W, H), ''), `${L} x ${W} x ${H}`).toEqual({ min: 0.5, max: top, fixed: false });
    });

    it('takes boards from 0.5 to 4 mm at its default size; 5 mm is brought down to 4', () => {
        expect(info.thicknessRange).toEqual([0.5, 4]);
        const range = thicknessRange(box(), 'wrap-paper')!;
        expect(range).toEqual({ min: 0.5, max: 4, fixed: false });
        expect(thicknessRange(box(), '')).toEqual(range);
        const clamp = (typed: number) => Math.min(range.max, Math.max(range.min, typed));
        expect([0.1, 0.5, 2, 4, 5].map(clamp)).toEqual([0.5, 0.5, 2, 4, 4]);
        for (const t of info.thicknessRange) {
            const params = { ...box(), ...withBoard(box(), t, 'manufacture') };
            expect(validateParams(params)).toEqual([]);
            expect(generateDieline(params).panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
        }
    });

    it('draws every board between the ones drawn above, with no line out of place', () => {
        for (const t of [0.6, 0.75, 0.8, 0.9, 1.2, 1.25, 1.75, 2.2, 2.8, 3.2, 3.8]) {
            const result = atBoard(t);
            for (const part of PARTS) expect(measures(part, drawn(ours(result, part))), `${part} at ${t}`).toEqual(rule(part, ...DEFAULT, t));
            const reliefs = luxury360090Reliefs(t);
            expect(reliefs.radius).toBeGreaterThanOrEqual(0.5);
            expect(reliefs.straight).toBeGreaterThan(0);
            expect(reliefs.nick).toBeLessThanOrEqual(reliefs.straight + 1e-9);
            expect(ours(result, 'base').bleed.length).toBeGreaterThan(20);
        }
    });

    it('takes a tray from the editor\'s lowest size, 20 mm (Pacdora\'s own lowest was not read)', () => {
        expect(validateParams(box(208.6, 158.6, 20))).toEqual([]);
        expect(validateParams(box(208.6, 158.6, 19))).toHaveLength(1);
        const { wrap, frame } = luxury360090Sizes(box(208.6, 158.6, 20));
        expect([wrap.turnIn, frame.turnIn, frame.height]).toEqual([10, 14, 28]);
        for (const part of PARTS) expect(measures(part, drawn(ours(generateDieline(box(60, 40, 20)), part))), part).toEqual(rule(part, 60, 40, 20, 2));
    });
});

describe('luxury rigid box in the editor', { timeout: 120_000 }, () => {
    const result = generateDieline(box());

    it('opens on 2 mm board under wrap paper, in manufacture size', () => {
        expect(info.id).toBe('360090');
        expect(info.mode).toBe('manufacture');
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), SLUG)?.material).toBe('wrap-paper');
        expect(validateParams(box())).toEqual([]);
    });

    it('writes the three sizes Pacdora writes on the bottom box\'s board: 208.6 across the floor, 42 up the head wall, 158.6 down the floor', () => {
        expect(hasOverallSize(box())).toBe(false);
        const panel = (id: string) => {
            const pts = result.panels.find((p) => p.id === id)!.polygon;
            return { x: Math.min(...pts.map((p) => p.x)), y: Math.min(...pts.map((p) => p.y)) };
        };
        const dims = pickBasicDimensions(result, 'outside', box());
        expect(dims.map((d) => [d.valueMm, d.orientation])).toEqual([[208.6, 'horizontal'], [42, 'vertical'], [158.6, 'vertical']]);
        const floor = panel('base-board-floor');
        // Three quarters down the floor; a quarter across it (the height) and three quarters across it (the width).
        expect([dims[0].x1 - floor.x, dims[0].x2 - floor.x, dims[0].y1 - floor.y].map(r4)).toEqual([0, 208.6, 118.95]);
        expect([dims[1].x1 - floor.x, dims[1].y1 - floor.y, dims[1].y2 - floor.y].map(r4)).toEqual([52.15, -42, 0]);
        expect([dims[2].x1 - floor.x, dims[2].y1 - floor.y, dims[2].y2 - floor.y].map(r4)).toEqual([156.45, 0, 158.6]);
        expect(pickBasicDimensions(result, 'inside', box()).map((d) => d.valueMm)).toEqual([208.6, 42, 158.6]);
    });

    it.each(ENTRIES.map((entry) => [entry.t, entry] as const))('%s mm board: each size label reads as on Pacdora\'s canvas, and its arrow is where Pacdora\'s is', (t, entry) => {
        const params = { ...box(), ...withBoard(box(), t, 'manufacture') };
        const sheet = generateDieline(params);
        const dims = pickBasicDimensions(sheet, 'outside', params);
        expect(dims).toHaveLength(3);
        // Pacdora's arrows on a piece: each one's label, the line's two ends, and where the line lies across (its heads are wider).
        const theirs = entry.svgs.map((svg) => {
            if (!svg.includes('knife-size-arrows')) return [];
            const section = svg.slice(svg.indexOf('knife-size-arrows'));
            const arrows = [...section.matchAll(/<path[^>]*\sd="([^"]*)"/g)].map((m) => m[1]).filter((d) => /^[\sML\d.,e-]*$/.test(d));
            const texts = [...section.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
            expect(texts).toHaveLength(arrows.length);
            return arrows.map((d, i) => {
                const values = (d.match(/-?\d+\.?\d*(?:e-?\d+)?/g) ?? []).map(Number);
                const xs = values.filter((_, k) => k % 2 === 0), ys = values.filter((_, k) => k % 2 === 1);
                const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
                return x1 - x0 > y1 - y0 ? { text: texts[i], way: 'horizontal', from: r2(x0), to: r2(x1), at: r2((y0 + y1) / 2) } : { text: texts[i], way: 'vertical', from: r2(y0), to: r2(y1), at: r2((x0 + x1) / 2) };
            });
        });
        // Only the bottom box's board carries any: three.
        expect(theirs.map((arrows) => arrows.length)).toEqual([3, 0, 0, 0, 0, 0, 0, 0]);
        const pts = sheet.panels.filter((q) => q.part === 'base-board').flatMap((q) => q.polygon);
        const [x, y] = [Math.min(...pts.map((q) => q.x)), Math.min(...pts.map((q) => q.y))];
        const own = dims.map((dim) => (dim.orientation === 'horizontal'
            ? { text: formatDimension(dim.valueMm, 'mm'), way: 'horizontal', from: r2(dim.x1 - x), to: r2(dim.x2 - x), at: r2(dim.y1 - y) }
            : { text: formatDimension(dim.valueMm, 'mm'), way: 'vertical', from: r2(dim.y1 - y), to: r2(dim.y2 - y), at: r2(dim.x1 - x) }));
        expect(own).toEqual(theirs[0]);
        expect(theirs[0].map((arrow) => arrow.text)).toEqual(entry.inputs.slice(4).map((v) => `${v} mm`));
        expect(theirs[0]).toEqual([
            { text: '208.6 mm', way: 'horizontal', from: 42, to: 250.6, at: 160.95 },
            { text: '42 mm', way: 'vertical', from: 0, to: 42, at: 94.15 },
            { text: '158.6 mm', way: 'vertical', from: 42, to: 200.6, at: 198.45 },
        ]);
    });

    it('writes each size number wholly inside the bottom box\'s board, at every size read', () => {
        for (const [L, W, H] of [...DXF_SIZES, [60, 40, 20]]) {
            const sheet = generateDieline(box(L, W, H));
            const pieces: DimensionPiece[] = svgPathToPolylines(sheet.cutPath).filter(({ closed, pts }) => closed && pts.length > 2)
                .map(({ pts }) => ({ minX: Math.min(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxX: Math.max(...pts.map((q) => q.x)), maxY: Math.max(...pts.map((q) => q.y)) }));
            const board = sheet.panels.filter((q) => q.part === 'base-board').flatMap((q) => q.polygon);
            const specs = pickBasicDimensions(sheet, 'outside', box(L, W, H));
            expect(specs.map((s) => s.valueMm)).toEqual([L, H, W]);
            for (const s of specs) {
                const piece = pieceOf(s, pieces)!;
                expect(piece, `${s.valueMm}`).toBeDefined();
                // The piece is the board itself: both ends of the arrow are in it.
                expect([piece.minX, piece.minY, piece.maxX, piece.maxY].map(r4)).toEqual([Math.min(...board.map((q) => q.x)), Math.min(...board.map((q) => q.y)), Math.max(...board.map((q) => q.x)), Math.max(...board.map((q) => q.y))].map(r4));
                const letters = `${s.valueMm} mm`.length;
                expect(s.fontSizeMm!).toBeLessThanOrEqual(dimensionFontInside(piece, letters) + 1e-9);
                expect(s.fontSizeMm! * letters * 0.6).toBeLessThan(piece.maxX - piece.minX);
                expect(s.fontSizeMm).toBe(specs[0].fontSizeMm);
                expect(s.placement).toBe('inside');
            }
        }
    });

    it('writes sheet sizes to the hundredth', () => {
        expect(formatSheetStatSize(SLUG, { width: 338.9, height: 254.1 })).toBe('338.9 × 254.1');
        expect(formatSheetStatSize(SLUG, { width: 774.5, height: 72.55 })).toBe('774.5 × 72.55');
    });

    it('shows on the whole sheet the same lines as on each piece, each piece clear of the others', () => {
        const all = { cut: linesOf([result.cutPath]), crease: linesOf(result.creasePaths), bleed: linesOf([result.bleedPath]) };
        const boxes = PARTS.map((part) => {
            const pts = result.panels.filter((p) => p.part === part).flatMap((p) => p.polygon);
            const [dx, dy] = [Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y))];
            const own = ours(result, part);
            const moved = (lines: Line[]) => lines.map(([a, b]): Line => [{ x: a.x + dx, y: a.y + dy }, { x: b.x + dx, y: b.y + dy }]);
            for (const layer of ['cut', 'crease', 'bleed'] as const) expect(own[layer].length ? furthest(moved(own[layer]), all[layer]) : 0, `${part} ${layer}`).toBeLessThan(0.001);
            return { x0: dx, y0: dy, x1: dx + own.size[0], y1: dy + own.size[1] };
        });
        expect(all.cut).toHaveLength(PARTS.reduce((sum, part) => sum + ours(result, part).cut.length, 0));
        boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(a.x1 + 6 < b.x0 || b.x1 + 6 < a.x0 || a.y1 + 6 < b.y0 || b.y1 + 6 < a.y0).toBe(true)));
        expect(result.dxfBleed).toBe(true);
        expect(result.combinedSheet).toBe(true);
    });
});

describe('luxury rigid box in 3D', { timeout: 120_000 }, () => {
    const world = (params: BoxParams, progress: number) => {
        const result = generateDieline(params);
        const pieces = buildAssembly(STYLE, result, progress, params.rigid!.boardThickness);
        const at = (key: string) => {
            const b = pieceWorldBounds(pieces.find((piece) => piece.key === key)!);
            return { min: b.min.toArray().map(r4), max: b.max.toArray().map(r4), size: b.getSize(new Vector3()).toArray().map(r4) };
        };
        return { result, pieces, at };
    };
    const SIZES: [number, number, number, number][] = [...DXF_SIZES.map(([L, W, H]): [number, number, number, number] => [L, W, H, 2]), ...ENTRIES.map((entry): [number, number, number, number] => [...DEFAULT, entry.t])];

    it.each(SIZES)('%s × %s × %s in %s mm: no panel of a folded piece goes through another of that piece', (L, W, H, t) => {
        const result = generateDieline(box(L, W, H, t));
        expect(summariseClashes(clashesAt(result.panels, 1))).toEqual([]);
    });

    it.each(ENTRIES.map((entry) => [entry.t, entry] as const))('%s mm board: shut, the box is as long, wide and high as Pacdora\'s outer size', (t, entry) => {
        const { at, pieces } = world(box(...DEFAULT, t), 1);
        const [long, high, wide] = [entry.outer[0], entry.outer[2], entry.outer[1]];
        // The bottom box on the ground, the top box on it rim to rim: each half the height, both the whole length and width.
        expect(at('base')).toEqual({ min: [-long / 2, 0, -wide / 2].map(r4), max: [long / 2, high / 2, wide / 2].map(r4), size: [long, high / 2, wide].map(r4) });
        expect(at('lid')).toEqual({ min: [-long / 2, high / 2, -wide / 2].map(r4), max: [long / 2, high, wide / 2].map(r4), size: [long, high / 2, wide].map(r4) });
        // Nothing shows outside the two trays.
        for (const piece of pieces) {
            const b = pieceWorldBounds(piece);
            expect([b.min.x, b.min.y, b.min.z].map((v, k) => v >= [-long / 2, 0, -wide / 2][k] - 1e-6), piece.key).toEqual([true, true, true]);
            expect([b.max.x, b.max.y, b.max.z].map((v, k) => v <= [long / 2, high, wide / 2][k] + 1e-6), piece.key).toEqual([true, true, true]);
        }
    });

    it('opens like a book about the back edge of the rims: upright behind the bottom box half way, flat behind it when open', () => {
        const [long, wide, high] = [208.9, 158.9, 86.3];
        const shut = world(box(), 1), half = world(box(), 0.5), open = world(box(), 0);
        expect(shut.pieces.map((piece) => piece.key)).toEqual(['base', 'lid', 'sleeve-a', 'sleeve-b', 'lid-liner-bottom-rim', 'lid-liner-bottom', 'lid-liner-top-rim', 'lid-liner-top']);
        expect(new Set(shut.pieces.map((piece) => piece.key)).size).toBe(shut.pieces.length);
        // The bottom box, the frame in it and the inside paper's half on it stay put.
        for (const key of ['base', 'sleeve-a', 'sleeve-b', 'lid-liner-bottom-rim', 'lid-liner-bottom']) {
            expect(half.at(key), key).toEqual(shut.at(key));
            expect(open.at(key), key).toEqual(shut.at(key));
        }
        // Half way: the top box stands on its back wall behind the bottom box, from the rims up, its open side to the front.
        expect(half.at('lid')).toEqual({ min: [-long / 2, high / 2, -wide / 2 - high / 2].map(r4), max: [long / 2, high / 2 + wide, -wide / 2].map(r4), size: [long, wide, high / 2].map(r4) });
        // Open: flat behind the bottom box, on the ground, as high as it.
        expect(open.at('lid')).toEqual({ min: [-long / 2, 0, -wide / 2 - wide].map(r4), max: [long / 2, high / 2, -wide / 2].map(r4), size: [long, high / 2, wide].map(r4) });
        // The slider turns the top box evenly, and nothing else of it.
        const lid = (progress: number) => world(box(), progress).pieces.find((piece) => piece.key === 'lid')!;
        expect([1, 0.75, 0.5, 0.25, 0].map((progress) => r4((lid(progress).hingeRotation!.angle * 180) / Math.PI))).toEqual([-0, -45, -90, -135, -180]);
        expect(lid(0.3).hingeRotation!.pivot.map(r4)).toEqual([0, high / 2, -wide / 2].map(r4));
        expect(lid(0.3).hingeRotation!.axis).toEqual([1, 0, 0]);
        expect(lid(0.3).position).toEqual(lid(1).position);
        // The inside paper's other half turns with the top box.
        for (const key of ['lid-liner-top-rim', 'lid-liner-top']) expect(open.pieces.find((piece) => piece.key === key)!.hingeRotation).toEqual(lid(0).hingeRotation);
    });

    it.each(SIZES)('%s × %s × %s in %s mm: the interior frame stands in the bottom box, a lip above its rim all round, under the top box when shut', (L, W, H, t) => {
        const { at, result } = world(box(L, W, H, t), 1);
        const outer = result.sizes!.outer;
        const rim = outer.depth / 2;
        for (const key of ['sleeve-a', 'sleeve-b']) {
            const frame = at(key);
            // On the floor's board, as high as the frame's board: H + 10 - t.
            expect(frame.size[1], key).toBe(r4(H + 10 - t));
            expect(frame.min[1], key).toBeGreaterThan(t - 1e-6);
            expect(frame.min[1], key).toBeLessThan(t * 1.05);
            // Above the rim by some 10 mm less half the board, and below the top box's board.
            expect(frame.max[1] - rim, key).toBeGreaterThan(5);
            expect(frame.max[1], key).toBeLessThan(outer.depth - t);
            // Inside the walls, with the play the frame is cut with.
            expect(Math.abs(frame.min[0]), key).toBeLessThan(outer.length / 2 - t);
            expect(Math.abs(frame.max[0]), key).toBeLessThan(outer.length / 2 - t);
            expect(Math.abs(frame.min[2]), key).toBeLessThan(outer.width / 2 - t);
            expect(Math.abs(frame.max[2]), key).toBeLessThan(outer.width / 2 - t);
            expect(frame.size[0], key).toBeGreaterThan(L - 2 * t - 1);
            expect(frame.size[2], key).toBeGreaterThan(W - 2 * t - 1.5);
        }
    });

    it('covers each back wall with its half of the back paper, and the hinge inside with the inside paper', () => {
        const { pieces, result, at } = world(box(), 0);
        const strip = (id: string) => {
            const pts = result.panels.find((panel) => panel.id === id)!.polygon;
            return { minX: Math.min(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxX: Math.max(...pts.map((q) => q.x)), maxY: Math.max(...pts.map((q) => q.y)) };
        };
        const wall = (key: string) => pieces.find((piece) => piece.key === key)!.result.panels.find((panel) => panel.id === `${key}-back`)!;
        const [top, bottom] = [strip('back-strip-top'), strip('back-strip-bottom')];
        // The top box's back wall shows the paper's upper half, the bottom box's its lower half turned round: the crease on both rims.
        expect(wall('lid').textureBounds).toMatchObject({ minX: top.minX, minY: top.minY, width: top.maxX - top.minX, height: top.maxY - top.minY });
        expect(wall('base').textureBounds).toMatchObject({ minX: bottom.maxX, minY: bottom.maxY, width: bottom.minX - bottom.maxX, height: bottom.minY - bottom.maxY });
        for (const key of ['base', 'lid']) {
            const panels = pieces.find((piece) => piece.key === key)!.result.panels;
            // Three walls of the wrap and the back wall; the wrap's back flap and back ears are under the back paper.
            expect(panels.filter((panel) => panel.side === 'outside').map((panel) => panel.id).sort()).toEqual([`${key}-back`, `${key}-front`, `${key}-left`, `${key}-right`, key === 'lid' ? 'lid-top' : 'base-bottom'].sort());
            expect(panels.some((panel) => /turnin-back|ear-back/.test(panel.id))).toBe(false);
        }
        // Open, the inside paper lies over both rims at the hinge: 2 boards + 1.5 mm across, as long as the paper (204.1 in Pacdora's Info).
        const [near, far] = [at('lid-liner-bottom-rim'), at('lid-liner-top-rim')];
        expect([near.size[0], near.size[2], far.size[0], far.size[2]]).toEqual([204.1, 2.75, 204.1, 2.75]);
        expect([near.min[2], far.max[2]]).toEqual([-79.45, -79.45]);
        expect(Math.abs(near.max[1] - 43.15 - 0.5)).toBeLessThan(0.3);
        expect(Math.abs(far.max[1] - 43.15 - 0.5)).toBeLessThan(0.3);
        // And down the inside of each back wall by the turn-in less half a millimetre.
        expect([at('lid-liner-bottom').size[1], at('lid-liner-top').size[1]]).toEqual([19.5, 19.5]);
        expect(at('lid-liner-bottom').max[1]).toBe(43.15);
        expect(at('lid-liner-top').max[1]).toBe(43.15);
    });
});
