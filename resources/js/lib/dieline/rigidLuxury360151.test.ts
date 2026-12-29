import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatDimension, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import info from '@/fixtures/dielines/luxury-rigid-box-360151-pacdora-info.json';
import type { BoxParams, Pt } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { clashesAt, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { thicknessRange } from '../three/materials';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, validateParams, withBoard } from './index';
import { hasOverallSize } from './size';
import {
    LUXURY_360151_NAMES, LUXURY_360151_PARTS, luxury360151CornerPaper, luxury360151LinerPoint, luxury360151LipTurnIn, luxury360151Sizes, luxury360151SupportFlap,
} from './styles/rigid-luxury-360151';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 360151, "Custom dimensions luxury box rigid box dieline 360151": Manufacture 111.6 × 107.6 × 107.6 mm in
 * 2 mm board, nine loose pieces (the interior box's, the interior support board's and the cover's hard board, inside
 * paper and outside paper). References, all untouched Pacdora readings of 2026-12-23 in fixtures/dielines: five DXF
 * exports at 2 mm, and the editor's Info panel and piece drawings at the default size in 0.5, 1, 1.5, 2 and 3 mm
 * board. The pieces lie apart, and in another order, on Pacdora's DXF sheet than on ours, so each piece is compared on
 * its own, from its own cut corner; the whole sheet is not compared at once.
 */
const box = (L = 111.6, W = 107.6, H = 107.6, board = 2): BoxParams => ({
    style: 'rigid-luxury-360151', construction: 'rigid', unit: 'mm', length: L, width: W, depth: H, thickness: board, rigid: { boardThickness: board, turnIn: 20 },
});
const PARTS = [...LUXURY_360151_PARTS];
const TOLERANCE = 0.02;

const fixtures = 'resources/js/fixtures/dielines/';
const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);

type Line = [Pt, Pt];
type Drawn = { cut: Line[]; crease: Line[]; bleed: Line[] };
const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r4 = (v: number) => Math.round(v * 10000) / 10000;

/** Straight pieces of SVG paths; a round is 256 pieces. */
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
const distinct = (values: number[]) => [...values].sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 1e-3);
type Lines = { cut: Line[]; crease: Line[] };
const sizeOf = ({ cut }: Lines) => [Math.max(...cut.flat().map((p) => p.x)), Math.max(...cut.flat().map((p) => p.y))];
const upright = ([a, b]: Line) => near(a.x, b.x) && !near(a.y, b.y);
const level = ([a, b]: Line) => near(a.y, b.y) && !near(a.x, b.x);
/** Creases longer than a mark, and the marks (0.0001 mm long, at the paper's left edge). */
const folds = ({ crease }: Lines) => crease.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 0.01);
const marks = ({ crease }: Lines) => crease.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) <= 0.01);
const xsOf = (lines: Line[]) => distinct(lines.flat().map((p) => p.x));
const ysOf = (lines: Line[]) => distinct(lines.flat().map((p) => p.y));
/** The slanted cuts, each whole (pieces that go on along one line count as one): its reach across and down. */
function slants({ cut }: Lines) {
    const whole: { key: string; from: number; to: number; ux: number; uy: number }[] = [];
    for (const [a, b] of cut.filter((line) => !upright(line) && !level(line))) {
        const [p, q] = a.x < b.x ? [a, b] : [b, a];
        const len = Math.hypot(q.x - p.x, q.y - p.y);
        const [ux, uy] = [(q.x - p.x) / len, (q.y - p.y) / len];
        // The line it lies on: its direction and how far it passes from the corner; where along it the piece runs.
        const key = `${ux.toFixed(4)} ${uy.toFixed(4)} ${(p.x * uy - p.y * ux).toFixed(2)}`;
        const [from, to] = [p.x * ux + p.y * uy, q.x * ux + q.y * uy];
        const joined = whole.find((w) => w.key === key && from <= w.to + 1e-3 && to >= w.from - 1e-3);
        if (joined) [joined.from, joined.to] = [Math.min(joined.from, from), Math.max(joined.to, to)];
        else whole.push({ key, from, to, ux, uy });
    }
    return whole.map((w) => [r3(Math.abs((w.to - w.from) * w.ux)), r3(Math.abs((w.to - w.from) * w.uy))]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

/**
 * What each piece measures, from its lines alone (the same reading for Pacdora's DXF, Pacdora's drawing and ours).
 */
const MEASURES: Record<string, (piece: Lines) => Record<string, unknown>> = {
    // The interior box's boards: the four lengths across, the walls' height and the front halves'.
    'base-board': (piece) => {
        // Not the two round holes (see `holesOf`): every straight line of these boards is longer than a hole is wide.
        const straight = piece.cut.filter((line) => (upright(line) || level(line)) && Math.hypot(line[1].x - line[0].x, line[1].y - line[0].y) > 12.5);
        const xs = xsOf(straight.filter(upright)), ys = ysOf(straight.filter(level));
        expect([xs.length, ys.length]).toEqual([5, 3]);
        return { back: r3(xs[1]), sides: [r3(xs[2] - xs[1]), r3(xs[3] - xs[2])], front: r3(xs[4] - xs[3]), wall: r3(ys[2]), halves: [r3(ys[1]), r3(ys[2] - ys[1])], creases: piece.crease.length };
    },
    // The interior box's inside paper: walls and corners across, the step by each side wall, the height and the front halves'.
    liner: (piece) => {
        const xs = xsOf(piece.crease), ys = ysOf(piece.crease);
        const [width, height] = sizeOf(piece);
        expect([xs.length, ys.length, marks(piece).length]).toEqual([12, 3, 0]);
        const steps = xsOf(piece.cut.filter(upright)).filter((x) => x > 1 && x < width - 1);
        expect(steps).toHaveLength(2);
        return {
            size: [width, height].map(r3),
            walls: [xs[0], xs[3] - xs[2], xs[6] - xs[5], xs[9] - xs[8], width - xs[11]].map(r3),
            // Irrational: to the hundredth here, and to the ten-thousandth in 'the rules by board'.
            corners: [xs[2] - xs[0], xs[5] - xs[3], xs[8] - xs[6], xs[11] - xs[9]].map(r2),
            // The middle crease is half way.
            middles: [xs[1] - xs[0], xs[4] - xs[3], xs[7] - xs[6], xs[10] - xs[9]].map(r2),
            step: [steps[0] - xs[2], xs[9] - steps[1]].map(r3),
            frontHigh: r3(height - ys[1]),
            creasesFrom: ys.map(r3),
        };
    },
    // The interior box's outside paper.
    base: (piece) => {
        const xs = xsOf(piece.crease), ys = ysOf(piece.crease);
        const [width, height] = sizeOf(piece);
        expect([xs.length, ys.length, marks(piece).length]).toEqual([14, 9, 0]);
        // The front halves' top turn-in ends at the highest level cut that starts left of the first side wall.
        const frontTop = Math.min(...piece.cut.filter(level).filter(([a, b]) => Math.max(a.x, b.x) < xs[4]).map(([a]) => a.y));
        const notch = xsOf(piece.cut.filter(upright)).filter((x) => x > 1 && x < width - 1);
        expect(notch).toHaveLength(2);
        return {
            size: [width, height].map(r3),
            endTurnIn: [xs[0], width - xs[13]].map(r3),
            thinStrip: [xs[1] - xs[0], xs[13] - xs[12], ys[2] - ys[1], ys[5] - ys[4], ys[7] - ys[6]].map(r3),
            fronts: [xs[2] - xs[1], xs[12] - xs[11]].map(r3),
            corners: [xs[4] - xs[2], xs[6] - xs[5], xs[8] - xs[7], xs[11] - xs[9]].map(r3),
            cornerMiddles: [xs[3] - xs[2], xs[11] - xs[10]].map(r3),
            sides: [xs[5] - xs[4], xs[9] - xs[8]].map(r3),
            back: r3(xs[7] - xs[6]),
            turnIn: { top: r3(ys[0]), foot: r3(height - ys[8]), backTop: r3(ys[1]), backFoot: r3(height - ys[7]), frontTop: r3(ys[4] - frontTop) },
            edge: [ys[2] - ys[0], ys[8] - ys[6]].map(r3),
            wall: r3(ys[6] - ys[2]),
            half: r3(ys[6] - ys[5]),
            // The corner crease above a front half stops an edge strip short of the front half's top.
            cornerCreaseShort: r3(ys[5] - ys[3]),
            notch: [notch[0], width - notch[1]].map(r3),
            slants: slants(piece),
        };
    },
    'support-board': (piece) => {
        const ys = ysOf(piece.crease);
        expect([piece.crease.length, ys.length]).toEqual([1, 1]);
        const [width, height] = sizeOf(piece);
        return { width: r3(width), flap: r3(ys[0]), floor: r3(height - ys[0]) };
    },
    'support-liner': (piece) => {
        const ys = ysOf(marks(piece));
        expect([piece.crease.length, ys.length, folds(piece).length]).toEqual([3, 3, 0]);
        const [width, height] = sizeOf(piece);
        return { size: [width, height].map(r3), fold: r3(ys[1]), apart: [ys[1] - ys[0], ys[2] - ys[1]].map(r3), markLength: marks(piece).map(([a, b]) => r4(Math.hypot(b.x - a.x, b.y - a.y))), markAt: [...new Set(marks(piece).flat().map((p) => r4(p.x)))].sort() };
    },
    support: (piece) => {
        const xs = xsOf(piece.crease), ys = ysOf(piece.crease);
        const [width, height] = sizeOf(piece);
        expect([xs.length, ys.length, marks(piece).length]).toEqual([4, 5, 0]);
        return {
            size: [width, height].map(r3),
            turnIn: [xs[0], width - xs[3], ys[0], height - ys[4]].map(r3),
            edge: [xs[1] - xs[0], xs[3] - xs[2], ys[1] - ys[0], ys[4] - ys[3]].map(r3),
            width: r3(xs[2] - xs[1]),
            flap: r3(ys[2] - ys[1]),
            floor: r3(ys[3] - ys[2]),
            slants: slants(piece),
        };
    },
    'lid-board': (piece) => {
        const ys = ysOf(piece.crease);
        const [width, height] = sizeOf(piece);
        expect([piece.crease.length, ys.length]).toEqual([4, 4]);
        const cuts = piece.cut.filter(upright).filter(([a]) => a.x > 1 && a.x < width - 1).map(([a, b]) => [r3(a.x), r3(Math.min(a.y, b.y)), r3(Math.max(a.y, b.y))]).sort((p, q) => p[0] - q[0]);
        return {
            size: [width, height].map(r3),
            faces: [ys[0], ys[1] - ys[0], ys[2] - ys[1], ys[3] - ys[2], height - ys[3]].map(r3),
            slits: cuts,
            // The points along the flap's edge.
            edgePoints: xsOf(piece.cut.filter(level).filter(([a]) => near(a.y, 0))).map(r3),
        };
    },
    'lid-liner': (piece) => {
        const ys = ysOf(marks(piece));
        const [width, height] = sizeOf(piece);
        expect([piece.crease.length, ys.length, folds(piece).length]).toEqual([12, 12, 0]);
        return {
            size: [width, height].map(r3),
            folds: [ys[1], ys[4], ys[7], ys[10]].map(r3),
            apart: [ys[1] - ys[0], ys[2] - ys[1], ys[4] - ys[3], ys[5] - ys[4], ys[7] - ys[6], ys[8] - ys[7], ys[10] - ys[9], ys[11] - ys[10]].map(r3),
            edgePoints: xsOf(piece.cut.filter(level).filter(([a]) => near(a.y, 0))).map(r3),
        };
    },
    lid: (piece) => {
        const xs = xsOf(piece.crease), ys = ysOf(piece.crease);
        const [width, height] = sizeOf(piece);
        expect([xs.length, ys.length, marks(piece).length]).toEqual([4, 8, 0]);
        const sides = piece.cut.filter(upright).filter(([a]) => near(a.x, 0) || near(a.x, width)).map(([a, b]) => [Math.min(a.y, b.y), Math.max(a.y, b.y)]);
        expect(sides).toHaveLength(2);
        return {
            size: [width, height].map(r3),
            turnIn: { left: r3(xs[0]), right: r3(width - xs[3]), flap: r3(ys[0]), lip: r3(height - ys[7]) },
            edge: [xs[1] - xs[0], xs[3] - xs[2], ys[1] - ys[0], ys[7] - ys[6]].map(r3),
            width: r3(xs[2] - xs[1]),
            faces: [ys[2] - ys[1], ys[3] - ys[2], ys[4] - ys[3], ys[5] - ys[4], ys[6] - ys[5]].map(r3),
            // How far the side turn-ins' ends are in from the board's ends.
            slant: sides.flatMap(([from, to]) => [from - ys[1], ys[6] - to]).map(r3),
            slants: slants(piece),
        };
    },
};

/**
 * The strip over a board's edge as read on Pacdora at every tenth of a millimetre (29 December 2026): the board and 0.5, to the tenth
 * below, and a tenth less at six boards.
 */
const SHORT_STRIPS = [6, 14, 19, 24, 29, 34];
const strip = (t: number) => { const tenths = Math.floor(Math.round(t * 100) / 10); return (tenths + 5 - (SHORT_STRIPS.includes(Math.round(t * 1000) / 100) ? 1 : 0)) / 10; };

/** What the rules give each piece to measure, at a size and a board: written out here, not taken from the generator. */
function rules(L: number, W: number, H: number, t: number): Record<string, Record<string, unknown>> {
    const [back, side, wall] = [L - 6 - 2 * t, W - 1 - 4 * t, H - 1 - 2 * t];
    const [front, half] = [back / 2, wall / 2];
    const g = Math.sqrt((2 * t + 1) ** 2 - t * t) - t - 0.65;
    const e = t + 0.5, tenth = strip(t), thin = t - 0.3, corner = 2 * t + 1;
    const flap = Math.min(H, L) / 2, floor = W - 2 - 6 * t, width = L - 6 - 3 * t;
    const lip = H / 4, coverFlap = H - lip - t, length = coverFlap + 2 * W + H + lip;
    // The longer boxes (160 and 260 long read; 140.6 and under are not): holes 20 down and a quarter of the front half across, the flap's turn-in 20.
    const long = L >= 150;
    const hole = long ? { across: Math.max(20, Math.ceil((L - 16) / 8)), down: 20 } : { across: 16, down: 16 };
    const lipTurn = Math.min(20, lip - t);
    const flapTurn = Math.min(long ? 20 : 15, lip - t);
    const sideTurn = Math.min(20, W / 4);
    const supportTurn = Math.min(20, flap / 2);
    const tan10 = sideTurn * Math.tan(Math.PI / 18);
    const point = (L / 4) * (1 - 9 / (coverFlap - 2 * t));
    const markApart = 0.25 + Math.SQRT2 * t;
    // The front halves' end turn-in and its strip: 15.5 + t, and never over half a front half and 0.5.
    const x0 = Math.min(15.5 + t, half / 2 + 0.5);
    const pairs = (list: number[][]) => list.map((p) => p.map(r3)).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    return {
        'base-board': { back: r3(back), sides: [r3(side), r3(side)], front: r3(front), wall: r3(wall), halves: [r3(half), r3(half)], creases: 0 },
        liner: {
            size: [r3(2 * front + 2 * side + back + 4 * g), r3(wall - 6)],
            walls: [front, side, back, side, front].map(r3),
            corners: Array(4).fill(r2(g)),
            middles: Array(4).fill(r2(g / 2)),
            step: [3, 3],
            frontHigh: r3(wall - 6 - half),
            creasesFrom: [0, r3(half), r3(wall - 6)],
        },
        base: {
            size: [r3(2 * x0 + 2 * front + 2 * side + back + 4 * corner), r3(H + 40)],
            endTurnIn: [r3(x0 - thin), r3(x0 - thin)],
            thinStrip: Array(5).fill(r3(thin)),
            fronts: [r3(front), r3(front)],
            corners: Array(4).fill(r3(corner)),
            cornerMiddles: [r3(e), r3(e)],
            sides: [r3(side), r3(side)],
            back: r3(back),
            turnIn: { top: 20, foot: 20, backTop: 20.8, backFoot: 20.8, frontTop: r3(x0 - thin) },
            edge: [r3(e), r3(e)],
            wall: r3(wall),
            half: r3(half),
            cornerCreaseShort: r3(e),
            notch: [r3(front + corner), r3(front + corner)],
            // 45° each: the two slits, the cuts by the front halves' ends, and the cuts by the side walls' tops and at the foot's two ends.
            slants: pairs([...Array(2).fill([x0, x0]), ...Array(2).fill([2 * x0 - e, 2 * x0 - e]), ...Array(4).fill([x0 + 20, x0 + 20])]),
        },
        'support-board': { width: r3(width), flap: r3(flap), floor: r3(floor) },
        'support-liner': { size: [r3(width - 6), r3(flap + floor - 6)], fold: r3(flap - 3), apart: [r3(markApart), r3(markApart)], markLength: [0.0001, 0.0001, 0.0001], markAt: [0, 0.0001] },
        support: {
            size: [r3(width + 2 * tenth + 2 * supportTurn), r3(flap + floor + 2 * tenth + 2 * supportTurn)],
            turnIn: Array(4).fill(r3(supportTurn)),
            edge: Array(4).fill(r3(tenth)),
            width: r3(width),
            flap: r3(flap),
            floor: r3(floor),
            slants: pairs(Array(4).fill([2 * supportTurn + tenth, 2 * supportTurn + tenth])),
        },
        'lid-board': {
            size: [r3(L), r3(length)],
            faces: [coverFlap, W, H, W, lip].map(r3),
            slits: [-1, 1].map((way) => [r3(L / 2 + way * hole.across), r3(hole.down - 5.75 + t / 2), r3(hole.down - 5.5 + t / 2 + Math.SQRT2 * t)]),
            edgePoints: [0, L / 4, (3 * L) / 4, L].map(r3),
        },
        'lid-liner': {
            size: [r3(L - 6), r3(length - 6)],
            folds: [coverFlap, coverFlap + W, coverFlap + W + H, coverFlap + 2 * W + H].map((y) => r3(y - 3)),
            apart: Array(8).fill(r3(t + 0.8)),
            edgePoints: [0, point, L - 6 - point, L - 6].map(r3),
        },
        lid: {
            size: [r3(L + 2 * tenth + 2 * sideTurn), r3(length + 2 * tenth + flapTurn + lipTurn)],
            turnIn: { left: r3(sideTurn), right: r3(sideTurn), flap: r3(flapTurn), lip: r3(lipTurn) },
            edge: Array(4).fill(r3(tenth)),
            width: r3(L),
            faces: [coverFlap, W, H, W, lip].map(r3),
            slant: Array(4).fill(r3(tan10)),
            // The flap's turn-in is cut at 45° across it and the edge strip, the lip's as far; the side turn-ins' four ends slant 10°.
            slants: pairs([...Array(2).fill([flapTurn + tenth, flapTurn + tenth]), ...Array(2).fill([lipTurn + tenth, lipTurn + tenth]), ...Array(4).fill([sideTurn, tan10])]),
        },
    };
}

/* ------------------------------------------------------------------ */
/* Pacdora's DXF exports: nine pieces stacked up the sheet             */
/* ------------------------------------------------------------------ */

/** The pieces up the DXF sheet. */
const DXF_ORDER = ['support-liner', 'support', 'liner', 'base', 'lid-liner', 'lid', 'support-board', 'base-board', 'lid-board'] as const;
const DXF_SIZES: [number, number, number][] = [[111.6, 107.6, 107.6], [140.6, 107.6, 107.6], [140.6, 130.6, 107.6], [140.6, 130.6, 80.6], [90.6, 100.6, 120.6]];
const dxfName = ([L, W, H]: number[]) => `luxury-rigid-box-360151-${L}x${W}x${H}-rigid-2mm-reference.dxf`;

/** A reference DXF cut into its pieces: each as a DXF of its own, and as lines and rounds from its cut corner, y down. */
function referencePieces(size: number[]) {
    const dxf = readFileSync(fixtures + dxfName(size), 'utf8').replaceAll('\r', '');
    const [header, records] = dxf.split('\nENTITIES\n');
    const entities = records.split('  0\nENDSEC')[0].split(/(?= {2}0\n(?:LINE|ARC)\n)/).filter((entity) => entity.trim());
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

/** The round holes of one of our pieces (drawn as 128 straight pieces each): centre and radius. */
function holesOf({ cut }: Lines) {
    const round = cut.filter((line) => !upright(line) && !level(line) && Math.hypot(line[1].x - line[0].x, line[1].y - line[0].y) < 1);
    const groups: Pt[][] = [];
    for (const [a, b] of round) {
        const group = groups.find((g) => g.some((p) => Math.hypot(p.x - a.x, p.y - a.y) < 13));
        if (group) group.push(a, b);
        else groups.push([a, b]);
    }
    return groups.map((g) => {
        const [x0, x1, y0, y1] = [Math.min(...g.map((p) => p.x)), Math.max(...g.map((p) => p.x)), Math.min(...g.map((p) => p.y)), Math.max(...g.map((p) => p.y))];
        return { x: r2((x0 + x1) / 2), y: r2((y0 + y1) / 2), r: r2((x1 - x0) / 2) };
    }).sort((a, b) => a.x - b.x);
}

describe('luxury rigid box vs Pacdora 360151: the DXF exports at 2 mm', { timeout: 240_000 }, () => {
    it('has all five reference sizes', () => {
        expect(readdirSync(fixtures).filter((f) => f.includes('-360151-') && f.endsWith('-reference.dxf')).sort()).toEqual(DXF_SIZES.map(dxfName).sort());
    });

    describe.each(DXF_SIZES)('%s × %s × %s mm', (L, W, H) => {
        const reference = referencePieces([L, W, H]);
        const result = generateDieline(box(L, W, H));
        const rule = rules(L, W, H, 2);

        it('is nine pieces of 259 lines and rounds', () => {
            expect(reference.count).toBe(259);
            expect(reference.pieces.map((piece) => piece.entities)).toEqual([13, 30, 29, 70, 23, 56, 6, 19, 13]);
            // Cut lines, cut rounds, folds, bleed lines.
            expect(reference.pieces.map((piece) => piece.counts)).toEqual([
                [6, 0, 3, 4], [9, 0, 13, 8], [9, 0, 12, 8], [20, 0, 36, 14], [7, 0, 12, 4], [16, 0, 28, 12], [5, 0, 1, 0], [15, 4, 0, 0], [9, 0, 4, 0],
            ]);
        });

        it.each(DXF_ORDER.map((part, i) => [part, i] as const))('%s: cut, crease and bleed lines within 0.02 mm', (part, i) => {
            const piece = reference.pieces[i];
            const local = extractPart(result, part);
            const { layers, referenceOverallMm: size } = compareDielineDxf(piece.text, dielineToDxf(local), TOLERANCE);
            // The cut's own size to the ten-thousandth; the sheet's panels are kept to the hundredth (the inside paper's corner creases are irrational).
            expect(ours(result, part).size, 'cut size').toEqual([r4(size.width), r4(size.height)]);
            expect([r2(local.overallSize.width), r2(local.overallSize.height)], 'sheet size').toEqual([r2(size.width), r2(size.height)]);
            const board = part.endsWith('-board');
            expect(layers.cut.status, JSON.stringify(layers.cut)).toBe('sampled match');
            // The interior box's boards are loose: no crease. The other two boards are creased; no board has a bleed.
            expect(layers.crease.status, JSON.stringify(layers.crease)).toBe(part === 'base-board' ? 'absent in both; not checked' : 'sampled match');
            expect(layers.bleed.status, JSON.stringify(layers.bleed)).toBe(board ? 'absent in both; not checked' : 'sampled match');
            // Straight lines are the same lines; our two round holes are 128 straight pieces each, two thousandths off Pacdora's arcs.
            for (const name of ['cut', 'crease', 'bleed'] as const) {
                if (!layers[name].referenceToCandidate) continue;
                const worst = Math.max(layers[name].referenceToCandidate.maxMm, layers[name].candidateToReference.maxMm);
                expect(worst, name).toBeLessThan(name === 'cut' && part === 'base-board' ? 0.003 : 0.0002);
            }
        });

        it.each(DXF_ORDER.map((part, i) => [part, i] as const))('%s: walls, flaps, turn-ins, edge strips, corners and slits, measured on the reference, are the rules\' and ours', (part, i) => {
            const theirs = MEASURES[part](reference.pieces[i]);
            expect(theirs).toEqual(rule[part]);
            expect(MEASURES[part](ours(result, part)), 'ours').toEqual(theirs);
        });

        it('the two holes: 6 mm rounds, 16 mm from the top of each front half and from the ends that meet in the middle of the front', () => {
            const board = reference.pieces[7];
            const { back, side, front, half } = luxury360151Sizes(box(L, W, H)).box;
            expect(board.arcs.map((arc) => [arc.r, arc.layer])).toEqual(Array(4).fill([6, 'cuts']));
            const centres = [...new Set(board.arcs.map((arc) => `${r2(arc.x)} ${r2(arc.y)}`))].sort();
            const x = back + 2 * side;
            expect(centres).toEqual([`${r2(x + 16)} 16`, `${r2(x + front - 16)} ${r2(half + 16)}`].sort());
            expect(holesOf(ours(result, 'base-board'))).toEqual([{ x: r2(x + 16), y: 16, r: 6 }, { x: r2(x + front - 16), y: r2(half + 16), r: 6 }]);
        });
    });

    it('the support board\'s flap is half the height, and half the length where the box is higher than long: 53.8, 53.8, 53.8, 40.3, 45.3 on the reference', () => {
        const flaps = DXF_SIZES.map((size) => (MEASURES['support-board'](referencePieces(size).pieces[6]) as { flap: number }).flap);
        expect(flaps).toEqual([53.8, 53.8, 53.8, 40.3, 45.3]);
        expect(DXF_SIZES.map(([L, , H]) => r3(luxury360151SupportFlap(L, H)))).toEqual(flaps);
        // Half the height alone gives 60.3 on the last, which is higher (120.6) than long (90.6).
        expect(DXF_SIZES.map(([, , H]) => r3(H / 2))).toEqual([53.8, 53.8, 53.8, 40.3, 60.3]);
    });

    it('the cover paper turns in 20 mm over the lip, and 18.15 mm on the 80.6 high box (lip 20.15, board 2)', () => {
        const turns = DXF_SIZES.map((size) => (MEASURES.lid(referencePieces(size).pieces[5]) as { turnIn: { lip: number; flap: number; left: number } }).turnIn);
        expect(turns.map((turn) => turn.lip)).toEqual([20, 20, 20, 18.15, 20]);
        expect(turns.map((turn) => [turn.flap, turn.left])).toEqual(Array(5).fill([15, 20]));
        expect(DXF_SIZES.map(([, , H]) => r3(luxury360151LipTurnIn(H / 4, 2)))).toEqual(turns.map((turn) => turn.lip));
    });

    it('the points of the cover\'s inside paper along the flap\'s edge, as read: 24.539, 30.915, 30.915, 29.34, 20.236', () => {
        const points = DXF_SIZES.map((size) => (MEASURES['lid-liner'](referencePieces(size).pieces[4]) as { edgePoints: number[] }).edgePoints[1]);
        expect(points).toEqual([24.539, 30.915, 30.915, 29.34, 20.236]);
        expect(DXF_SIZES.map(([L, W, H]) => r3(luxury360151LinerPoint(luxury360151Sizes(box(L, W, H)))))).toEqual(points);
    });

    it('controls: a box 0.1 mm longer, wider or higher, or a board 0.1 mm thicker, fails every piece against the default export', () => {
        const reference = referencePieces([111.6, 107.6, 107.6]);
        const failing = (params: BoxParams) => DXF_ORDER.filter((part, i) => {
            const { layers } = compareDielineDxf(reference.pieces[i].text, dielineToDxf(extractPart(generateDieline(params), part)), TOLERANCE);
            return layers.cut.status !== 'sampled match' || (part !== 'base-board' && layers.crease.status !== 'sampled match');
        });
        expect(failing(box())).toEqual([]);
        expect(failing(box(111.7, 107.6, 107.6))).toEqual([...DXF_ORDER]);
        expect(failing(box(111.6, 107.7, 107.6))).toEqual([...DXF_ORDER]);
        expect(failing(box(111.6, 107.6, 107.7))).toEqual([...DXF_ORDER]);
        expect(failing(box(111.6, 107.6, 107.6, 2.1))).toEqual([...DXF_ORDER]);
        // Another size's export fails too.
        const other = referencePieces([140.6, 130.6, 80.6]);
        expect(DXF_ORDER.filter((part, i) => compareDielineDxf(other.pieces[i].text, dielineToDxf(extractPart(generateDieline(box()), part)), TOLERANCE).layers.cut.status !== 'sampled match')).toEqual([...DXF_ORDER]);
    });
});

/* ------------------------------------------------------------------ */
/* Pacdora's editor: each piece's own drawing, and the Info panel      */
/* ------------------------------------------------------------------ */

/** A piece as Pacdora drew it on its canvas: cut in #2028b0, creases as red lines, the bleed 3 mm up and left of its own corner. */
function pacdoraDrawing(svg: string): Drawn {
    const drawing = svg.includes('knife-size-arrows') ? svg.slice(0, svg.indexOf('knife-size-arrows')) : svg;
    const tags = drawing.match(/<(?:path|line)\b[^>]*>/g) ?? [];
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

type Entry = { t: number; label: string; inputs: number[]; pieces: { w: number; h: number }[]; inner: number[]; outer: number[]; svgs: string[] };
const ENTRIES = Object.values(info.entries as Record<string, Entry>).sort((a, b) => a.t - b.t);
const atBoard = (t: number) => generateDieline({ ...box(), ...withBoard(box(), t, 'manufacture') });
const [L0, W0, H0] = [111.6, 107.6, 107.6];

describe('luxury rigid box vs Pacdora 360151: every board thickness', { timeout: 240_000 }, () => {
    it('has the nine pieces in Pacdora\'s order, each named as there, no name twice', () => {
        const result = generateDieline(box());
        expect(result.parts).toEqual(PARTS);
        expect(result.parts).toHaveLength(9);
        // The fourth name was not read from Pacdora's page: the Info file gives it with a note in brackets, which is left off here.
        // Every name is Pacdora's own; the support board's, first inferred, was read on its page on 25 December 2026.
        expect(result.sheetLabels?.map((l) => l.text)).toEqual(info.pieceNames);
        expect(info.pieceNames[3]).toBe('Interior support board');
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([...LUXURY_360151_NAMES]);
        expect(new Set(result.sheetLabels?.map((l) => l.text)).size).toBe(9);
        expect(new Set(result.panels.map((p) => p.part))).toEqual(new Set(PARTS));
        expect(new Set(result.panels.map((p) => p.id)).size).toBe(result.panels.length);
        // Each name is over its own piece, the pieces in order along their rows.
        PARTS.forEach((part, i) => {
            const pts = result.panels.filter((q) => q.part === part).flatMap((q) => q.polygon);
            const label = result.sheetLabels![i];
            expect(label.x, part).toBeGreaterThanOrEqual(Math.min(...pts.map((q) => q.x)) - 0.01);
            expect(label.x, part).toBeLessThanOrEqual(Math.max(...pts.map((q) => q.x)) + 0.01);
            expect(label.y, part).toBeLessThan(Math.min(...pts.map((q) => q.y)));
        });
        // The boards to cut: the interior box's five loose boards, the support board and the cover, each one piece.
        expect(result.chipboard?.map((c) => [c.part, c.width, c.height, c.quantity])).toEqual([
            ['base-board', 101.6, 102.6, 1], ['base-board', 98.6, 102.6, 2], ['base-board', 50.8, 51.3, 2], ['support-board', 99.6, 147.4, 1], ['lid-board', 111.6, 428.4, 1],
        ]);
        expect(new Set(result.chipboard?.map((c) => c.name)).size).toBe(5);
    });

    it('counts: panels, creases and cut outlines of each piece', () => {
        const result = generateDieline(box());
        const count = (part: string) => result.panels.filter((p) => p.part === part).length;
        expect(PARTS.map(count)).toEqual([5, 9, 13, 2, 2, 6, 5, 5, 17]);
        // Pacdora's own counts of creases (its DXF's folds): none on the loose boards, 12, 36, 1, 3, 13, 4, 12, 28.
        expect(PARTS.map((part) => extractPart(result, part).creasePaths.length)).toEqual([0, 12, 36, 1, 3, 13, 4, 12, 28]);
        expect(result.creasePaths).toHaveLength(109);
        // The interior box's boards: one outline, two holes and four cuts between the boards; its outside paper and two slits; the cover's board and two slits.
        expect(PARTS.map((part) => svgPathToPolylines(extractPart(result, part).cutPath).length)).toEqual([7, 1, 3, 1, 1, 1, 3, 1, 1]);
        // Straight cut lines as in Pacdora's DXF (9, 20, 5, 6, 9, 7, 16), the boards' with their dividing cuts, and two holes of 128 pieces.
        expect(PARTS.map((part) => ours(result, part).cut.length)).toEqual([8 + 2 * 128, 8, 16, 4, 4, 8, 8, 6, 12]);
        expect(PARTS.map((part) => ours(result, part).bleed.length)).toEqual([0, 8, 14, 0, 4, 8, 0, 4, 12]);
    });

    it('reads Pacdora at 0.5, 1, 1.5, 2 and 3 mm, at the default size', () => {
        expect(ENTRIES.map((e) => e.t)).toEqual([0.5, 1, 1.5, 2, 3]);
        expect(info.input).toEqual([L0, W0, H0]);
        for (const entry of ENTRIES) {
            expect(entry.label).toBe('Manufacture dimensions');
            // L, W, H, the board, then the three sizes written on the canvas.
            expect(entry.inputs).toEqual([L0, W0, H0, entry.t, L0, W0, H0]);
            expect(entry.svgs).toHaveLength(9);
            expect(entry.pieces).toHaveLength(9);
        }
    });

    describe.each(ENTRIES.map((entry) => [entry.t, entry] as const))('%s mm board', (t, entry) => {
        const result = atBoard(t);
        const rule = rules(L0, W0, H0, t);

        it('inner and outer size as Pacdora\'s Info shows them', () => {
            const { inner, knife, outer } = result.sizes!;
            expect([inner.length, inner.width, inner.depth]).toEqual(entry.inner);
            expect([outer.length, outer.width, outer.depth]).toEqual(entry.outer);
            expect(knife).toEqual({ length: L0, width: W0, depth: H0 });
            expect(entry.inner).toEqual([r2(L0 - 6 - 2 * t), r2(W0 - 3 * t), r2(H0 - 3 * t)]);
            expect(entry.outer).toEqual([111.9, 107.9, 107.9]);
        });

        it('each piece\'s size as Pacdora\'s Info shows it', () => {
            PARTS.forEach((part, i) => {
                const own = ours(result, part);
                expect([r2(own.size[0]), r2(own.size[1])], part).toEqual([entry.pieces[i].w, entry.pieces[i].h]);
                const sheet = extractPart(result, part).overallSize;
                expect([r2(sheet.width), r2(sheet.height)], `${part} sheet`).toEqual([entry.pieces[i].w, entry.pieces[i].h]);
            });
        });

        it.each(PARTS.map((part, i) => [part, i] as const))('%s: cut, crease and bleed lines within 0.02 mm of Pacdora\'s drawing, both ways', (part, i) => {
            const theirs = pacdoraDrawing(entry.svgs[i]);
            const own = ours(result, part);
            expect(theirs.cut.length).toBeGreaterThan(0);
            for (const layer of ['cut', 'crease', 'bleed'] as const) {
                expect(theirs[layer].length > 0, `${layer} drawn`).toBe(own[layer].length > 0);
                if (!theirs[layer].length) continue;
                expect(furthest(theirs[layer], own[layer]), `Pacdora's ${layer} on ours`).toBeLessThanOrEqual(TOLERANCE);
                expect(furthest(own[layer], theirs[layer]), `our ${layer} on Pacdora's`).toBeLessThanOrEqual(TOLERANCE);
                // In fact the same lines: only our two round holes (128 straight pieces each) lie two thousandths off Pacdora's.
                expect(gap(theirs[layer], own[layer]), `${layer}, both ways`).toBeLessThan(layer === 'cut' && part === 'base-board' ? 0.003 : 0.0002);
            }
            expect(gap(theirs.cut, own.cut)).toBeLessThanOrEqual(TOLERANCE);
            // Boards carry no bleed; the interior box's loose boards no crease.
            expect(theirs.bleed.length > 0).toBe(!part.endsWith('-board'));
            expect(theirs.crease).toHaveLength([0, 12, 36, 1, 3, 13, 4, 12, 28][i]);
        });

        it.each(PARTS.map((part, i) => [part, i] as const))('%s: walls, flaps, turn-ins, edge strips, corners and slits, measured on Pacdora\'s drawing, are the rules\' and ours', (part, i) => {
            const theirs = MEASURES[part](pacdoraDrawing(entry.svgs[i]));
            expect(theirs).toEqual(rule[part]);
            expect(MEASURES[part](ours(result, part)), 'ours').toEqual(theirs);
        });

        it('the two holes are 6 mm rounds 16 mm from the front halves\' tops and meeting ends', () => {
            const cuts = [...entry.svgs[0].matchAll(/<path[^>]*stroke="#2028b0"[^>]*\sd="([^"]*)"/g)].map((m) => m[1]).join(' ');
            const radii = [...cuts.matchAll(/A\s*([\d.]+)[\s,]+([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
            // Each hole is two half rounds.
            expect(radii).toHaveLength(4);
            for (const radius of radii) expect(radius).toEqual([6, 6]);
            const { back, side, front, half } = luxury360151Sizes({ ...box(), ...withBoard(box(), t, 'manufacture') }).box;
            const x = back + 2 * side;
            const expected = [{ x: r2(x + 16), y: 16, r: 6 }, { x: r2(x + front - 16), y: r2(half + 16), r: 6 }];
            expect(holesOf(pacdoraDrawing(entry.svgs[0]))).toEqual(expected);
            expect(holesOf(ours(result, 'base-board'))).toEqual(expected);
        });
    });

    it('the rules by board, as read on the five drawings', () => {
        const read = (part: string, i: number) => ENTRIES.map((entry) => MEASURES[part](pacdoraDrawing(entry.svgs[i])) as Record<string, never>);
        // The corner of the interior box's inside paper: √((2t + 1)² − t²) − t − 0.65.
        const corners = ENTRIES.map((entry) => {
            const xs = xsOf(pacdoraDrawing(entry.svgs[1]).crease);
            return [xs[2] - xs[0], xs[1] - xs[0]];
        });
        const asRead = [0.786492, 1.178427, 1.558099, 1.932576, 2.674555];
        corners.forEach(([corner, middle], i) => {
            expect(Math.abs(corner - asRead[i]), `${ENTRIES[i].t}`).toBeLessThan(1e-4);
            expect(Math.abs(middle - asRead[i] / 2), `${ENTRIES[i].t} middle`).toBeLessThan(1e-4);
            expect(Math.abs(luxury360151CornerPaper(ENTRIES[i].t) - asRead[i]), `${ENTRIES[i].t} rule`).toBeLessThan(1e-6);
        });
        // The cover's inside paper: its two points along the flap's edge.
        expect(read('lid-liner', 7).map((m) => (m.edgePoints as number[])[1])).toEqual([24.73, 24.668, 24.605, 24.539, 24.398]);
        // The support board's flap does not change with the board; its width and floor do.
        expect(read('support-board', 3).map((m) => [m.width, m.flap, m.floor])).toEqual([[104.1, 53.8, 102.6], [102.6, 53.8, 99.6], [101.1, 53.8, 96.6], [99.6, 53.8, 93.6], [96.6, 53.8, 87.6]]);
        // The cover's paper turns in 20 at the sides, 15 over the flap and 20 over the lip at every board (lip 26.9 less the board is over 20).
        expect(read('lid', 8).map((m) => m.turnIn)).toEqual(Array(5).fill({ left: 20, right: 20, flap: 15, lip: 20 }));
    });

    it('takes boards from 0.5 to 3 mm at the default size, as Pacdora does', () => {
        expect(info.thicknessRange).toEqual([0.5, 3]);
        expect(thicknessRange(box(), 'wrap-paper')).toEqual({ min: 0.5, max: 3, fixed: false });
        expect(thicknessRange(box(), '')).toEqual({ min: 0.5, max: 3, fixed: false });
        // Read again on 28 December 2026: 5 mm, not the 3 mm first noted (the top follows the size, rigidBoardRange.test.ts).
        expect(thicknessRange(box(260, 190, 150), '')).toEqual({ min: 0.5, max: 5, fixed: false });
        for (const t of info.thicknessRange) {
            const params = { ...box(), ...withBoard(box(), t, 'manufacture') };
            expect(validateParams(params)).toEqual([]);
            expect(generateDieline(params).panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
        }
    });

    it('draws every board between the ones drawn above by the same rules', () => {
        for (const t of [0.75, 0.8, 1.25, 1.3, 1.75, 2.5, 2.6, 2.75]) {
            const result = atBoard(t);
            const rule = rules(L0, W0, H0, t);
            for (const part of PARTS) expect(MEASURES[part](ours(result, part)), `${part} at ${t}`).toEqual(rule[part]);
        }
    });

    it('draws other sizes by the same rules, with no line out of place (not verified against Pacdora)', () => {
        for (const [L, W, H, t] of [[160, 120, 80, 1], [260, 190, 150, 3], [200, 150, 100, 2], [120, 90, 70, 0.5]]) {
            const result = generateDieline(box(L, W, H, t));
            const rule = rules(L, W, H, t);
            for (const part of PARTS) expect(MEASURES[part](ours(result, part)), `${part} at ${L} ${W} ${H} ${t}`).toEqual(rule[part]);
        }
    });
});

describe('luxury rigid box 360151 in the editor', { timeout: 60_000 }, () => {
    const SLUG = 'luxury-rigid-box-360151';
    const result = generateDieline(box());

    it('opens on 2 mm board under wrap paper, in manufacture size', () => {
        expect(info.id).toBe('360151');
        expect(info.mode).toBe('manufacture');
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), SLUG)?.material).toBe('wrap-paper');
        expect(validateParams(box())).toEqual([]);
        expect(hasOverallSize(box())).toBe(false);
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
        // Only the cover's board carries any: three.
        expect(theirs.map((arrows) => arrows.length)).toEqual([0, 0, 0, 0, 0, 0, 3, 0, 0]);
        const pts = sheet.panels.filter((q) => q.part === 'lid-board').flatMap((q) => q.polygon);
        const [x, y] = [Math.min(...pts.map((q) => q.x)), Math.min(...pts.map((q) => q.y))];
        const own = dims.map((dim) => (dim.orientation === 'horizontal'
            ? { text: formatDimension(dim.valueMm, 'mm'), way: 'horizontal', from: r2(dim.x1 - x), to: r2(dim.x2 - x), at: r2(dim.y1 - y) }
            : { text: formatDimension(dim.valueMm, 'mm'), way: 'vertical', from: r2(dim.y1 - y), to: r2(dim.y2 - y), at: r2(dim.x1 - x) }));
        expect(own).toEqual(theirs[6]);
        expect(theirs[6].map((arrow) => arrow.text)).toEqual(entry.inputs.slice(4).map((v) => `${v} mm`));
        // The length across the top a quarter down it; the height down the back at two thirds of the length; the width down the bottom at three quarters.
        const flap = 0.75 * H0 - t;
        expect(theirs[6]).toEqual([
            { text: '111.6 mm', way: 'horizontal', from: 0, to: 111.6, at: r2(flap + W0 / 4) },
            { text: '107.6 mm', way: 'vertical', from: r2(flap + W0), to: r2(flap + W0 + H0), at: 74.4 },
            { text: '107.6 mm', way: 'vertical', from: r2(flap + W0 + H0), to: r2(flap + 2 * W0 + H0), at: 83.7 },
        ]);
    });

    it('writes each size wholly inside the cover\'s board, on the inside of the sheet too', () => {
        const dims = pickBasicDimensions(result, 'outside', box());
        const pts = result.panels.filter((q) => q.part === 'lid-board').flatMap((q) => q.polygon);
        const piece = { minX: Math.min(...pts.map((q) => q.x)), maxX: Math.max(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxY: Math.max(...pts.map((q) => q.y)) };
        for (const dim of dims) {
            const letters = formatDimension(dim.valueMm, 'mm').length;
            expect(dim.fontSizeMm! * letters * 0.6).toBeLessThan(piece.maxX - piece.minX);
            expect(dim.fontSizeMm).toBe(dims[0].fontSizeMm);
            for (const [px, py] of [[dim.x1, dim.y1], [dim.x2, dim.y2]]) {
                expect(px).toBeGreaterThanOrEqual(piece.minX - 1e-6);
                expect(px).toBeLessThanOrEqual(piece.maxX + 1e-6);
                expect(py).toBeGreaterThanOrEqual(piece.minY - 1e-6);
                expect(py).toBeLessThanOrEqual(piece.maxY + 1e-6);
            }
        }
        expect(pickBasicDimensions(result, 'inside', box()).map((d) => d.valueMm)).toEqual([111.6, 107.6, 107.6]);
    });

    it('writes sheet sizes to the hundredth', () => {
        expect(formatSheetStatSize(SLUG, { width: 408.13, height: 96.6 })).toBe('408.13 × 96.6');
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
        for (const layer of ['cut', 'crease', 'bleed'] as const) expect(all[layer], layer).toHaveLength(PARTS.reduce((sum, part) => sum + ours(result, part)[layer].length, 0));
        boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(a.x1 + 6 < b.x0 || b.x1 + 6 < a.x0 || a.y1 + 6 < b.y0 || b.y1 + 6 < a.y0).toBe(true)));
        expect(result.dxfBleed).toBe(true);
        expect(result.combinedSheet).toBe(true);
    });
});

describe('luxury rigid box 360151 in 3D (stages looked at on Pacdora\'s 3D view, 25 December 2026)', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const bounds = (p: number, sheet = result, t = 2) => Object.fromEntries(buildAssembly('rigid-luxury-360151', sheet, p, t).map((piece) => [piece.key, pieceWorldBounds(piece)]));
    const size = (b: ReturnType<typeof pieceWorldBounds>) => [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map(r2);

    it('folds every piece without a panel passing through another, at the sizes and boards read', () => {
        expect(summariseClashes(clashesAt(result.panels, 1))).toEqual([]);
        for (const [L, W, H] of DXF_SIZES) expect(summariseClashes(clashesAt(generateDieline(box(L, W, H)).panels, 1)), `${L} ${W} ${H}`).toEqual([]);
        for (const t of [0.5, 1, 1.5, 3]) expect(summariseClashes(clashesAt(atBoard(t).panels, 1)), `${t} mm`).toEqual([]);
        for (const [L, W, H, t] of [[75, 65, 45, 1], [160, 120, 60, 3], [260, 190, 150, 3], [260, 190, 150, 0.5]]) expect(summariseClashes(clashesAt(generateDieline(box(L, W, H, t)).panels, 1)), `${L} ${W} ${H} ${t}`).toEqual([]);
    });

    it('shut: the cover round the interior box, as big outside as Pacdora\'s Info gives it', () => {
        const pieces = buildAssembly('rigid-luxury-360151', result, 1, 2);
        expect(pieces.map((p) => p.key)).toEqual(['lid', 'base-back', 'base-left', 'base-right', 'base-front-left', 'base-front-right', 'support']);
        expect(pieces.every((p) => [...p.position, p.orientation.x, p.orientation.y, p.orientation.z, p.orientation.w].every(Number.isFinite))).toBe(true);
        const shut = bounds(1);
        // Length × height × width of the cover: Pacdora's outer 111.9 × 107.9 × 107.9 (length, width, height).
        expect(size(shut.lid)).toEqual([info.entries.t2.outer[0], info.entries.t2.outer[2], info.entries.t2.outer[1]]);
        expect(r2(shut.lid.min.y)).toBe(0);
        // The interior box's boards: the back wall 101.6 long and 102.6 high, the side walls 98.6 long, each front half 50.8 × 51.3.
        expect(size(shut['base-back'])).toEqual([101.6, 102.6, 0]);
        expect(size(shut['base-left'])).toEqual([0, 102.6, 98.6]);
        expect(size(shut['base-right'])).toEqual([0, 102.6, 98.6]);
        expect(size(shut['base-front-left'])).toEqual([50.8, 51.3, 0]);
        expect(size(shut['base-front-right'])).toEqual([50.8, 51.3, 0]);
        // Every inside piece is inside the cover, standing on its bottom board (2 mm) and under its top board.
        for (const key of Object.keys(shut).filter((k) => k !== 'lid')) {
            const b = shut[key];
            expect(b.min.x, key).toBeGreaterThan(shut.lid.min.x + 2);
            expect(b.max.x, key).toBeLessThan(shut.lid.max.x - 2);
            expect(b.min.z, key).toBeGreaterThan(shut.lid.min.z + 1.9);
            expect(b.max.z, key).toBeLessThan(shut.lid.max.z - 1.9);
            expect(b.min.y, key).toBeGreaterThanOrEqual(2);
            expect(b.max.y, key).toBeLessThan(shut.lid.max.y - 2);
        }
        // The side walls stand outside the back wall's ends, the two front halves meet in the middle of the front.
        expect(r2(shut['base-left'].min.x)).toBe(r2(shut['base-back'].max.x + 2));
        expect(r2(shut['base-right'].max.x)).toBe(r2(shut['base-back'].min.x - 2));
        expect(Math.abs(shut['base-front-left'].min.x)).toBeLessThan(1e-6);
        expect(Math.abs(shut['base-front-right'].max.x)).toBeLessThan(1e-6);
        expect(shut['base-front-left'].min.z).toBeGreaterThan(shut['base-left'].max.z);
        // The support board lies between the walls, 3 mm clear of the back wall's and the front halves' 2 mm boards
        // (the walls' bounds are their outside faces), its flap standing at the back.
        expect(size(shut.support)).toEqual([99.6, 53.8, 93.6]);
        expect(r2(shut.support.min.z - shut['base-back'].max.z)).toBe(2 + 3);
        expect(r2(shut['base-front-left'].min.z - shut.support.max.z)).toBe(2 + 3);
        const support = pieces.find((piece) => piece.key === 'support')!;
        const flap = support.result.panels.find((panel) => panel.id === 'support-flap')!;
        const alone = pieceWorldBounds({ ...support, result: { ...support.result, panels: [{ ...flap, parentId: undefined, hinge: undefined, foldAngle: 0 }] } });
        // Laid flat where the sheet has it, the flap is behind the floor: it is hinged along the floor's back edge.
        expect(alone.max.z).toBeLessThan(shut.support.min.z + 1e-6);
        expect(shut.support.min.x).toBeGreaterThan(shut['base-right'].max.x);
        expect(shut.support.max.x).toBeLessThan(shut['base-left'].min.x);
        expect(shut.support.min.z).toBeGreaterThan(shut['base-back'].max.z + 2);
        expect(shut.support.max.z).toBeLessThan(shut['base-front-left'].min.z - 2);
    });

    it('is as big outside as Pacdora\'s Info gives it at every board read and at other sizes', () => {
        for (const entry of ENTRIES) {
            const b = bounds(1, atBoard(entry.t), entry.t).lid;
            expect(size(b), `${entry.t}`).toEqual([entry.outer[0], entry.outer[2], entry.outer[1]]);
        }
        for (const [L, W, H] of DXF_SIZES) expect(size(bounds(1, generateDieline(box(L, W, H))).lid)).toEqual([r2(L + 0.3), r2(H + 0.3), r2(W + 0.3)]);
    });

    it('has the top straight up from the back at half and half way down at three quarters, as seen on Pacdora (28 December 2026)', () => {
        const angle = (p: number) => buildAssembly('rigid-luxury-360151', result, p, 2)[0].result.panels.find((panel) => panel.id === 'lid-top')!.foldAngle;
        expect([0.42, 0.5, 0.75, 1].map(angle)).toEqual([0, 0, 45, 90]);
    });

    it('tips the interior box over without its back wall passing through the support board\'s flap', () => {
        for (const [L, W, H, t] of [[111.6, 107.6, 107.6, 2], [75, 65, 45, 1], [160, 120, 60, 3], [260, 190, 150, 2], [260, 190, 150, 0.5]]) {
            const sheet = generateDieline(box(L, W, H, t));
            for (let p = 0; p <= 0.42; p += 0.02) {
                const pieces = buildAssembly('rigid-luxury-360151', sheet, p, t);
                const [back, support] = ['base-back', 'support'].map((key) => pieces.find((piece) => piece.key === key)!);
                const flap = panelMatrices(buildFoldTree(support.result.panels), 1).get('support-flap')!;
                // How far the flap's corners are inside the back wall's outside face, measured square to it.
                const ys = back.result.panels[0].polygon.map((q) => q.y), wall = [Math.min(...ys), Math.max(...ys)];
                const into = toWorld({ x: 0, y: 0 }).set(0, 1, 0).applyQuaternion(back.orientation);
                const from = toWorld({ x: 0, y: 0 }).set(...back.position);
                for (const q of support.result.panels.find((panel) => panel.id === 'support-flap')!.polygon) {
                    const at = toWorld(q).applyMatrix4(flap).add(toWorld({ x: 0, y: 0 }).set(...support.position));
                    const height = at.clone().sub(from).dot(into);
                    const down = at.clone().sub(from).applyQuaternion(back.orientation.clone().invert()).z;
                    // Only where the wall is: past its foot there is nothing to meet.
                    if (down > wall[0] - 1 && down < wall[1] + 1) expect(height, `${L}x${W}x${H} ${t} mm at ${p.toFixed(2)}`).toBeGreaterThan(t);
                }
            }
        }
    });

    it('opens as Pacdora\'s 3D does: the top lifts to stand straight up from the back, then the cover lies down flat and the interior box comes out in front', () => {
        const [shut, made, mid, open] = [bounds(1), bounds(0.42), bounds(0.21), bounds(0)];
        const k = 107.9 / 107.6;
        // Made up, the top and its flap stand straight up from the back: the cover is as high as the back, the top and the flap together; nothing inside has moved.
        expect(r2(made.lid.max.y)).toBe(r2((107.6 + 107.6 + 0.75 * 107.6 - 2) * k));
        expect(r2(made.lid.min.z)).toBe(r2(shut.lid.min.z));
        expect(r2(made.lid.max.z)).toBe(r2(shut.lid.max.z));
        for (const key of Object.keys(shut).filter((name) => name !== 'lid')) {
            expect(made[key].min.toArray().map(r2), key).toEqual(shut[key].min.toArray().map(r2));
            expect(made[key].max.toArray().map(r2), key).toEqual(shut[key].max.toArray().map(r2));
        }
        // Between shut and made up the top is part way: higher than shut, lower than upright.
        const lifting = bounds(0.78);
        expect(lifting.lid.max.y).toBeGreaterThan(shut.lid.max.y + 20);
        expect(lifting.lid.max.y).toBeLessThan(made.lid.max.y - 20);
        // Fully open the cover is one flat strip: lip, bottom, back, top and flap in a line on the ground.
        expect(open.lid.max.y).toBeLessThan(3);
        expect(r2(open.lid.max.z - open.lid.min.z)).toBe(r2((107.6 / 4 + 3 * 107.6 + 0.75 * 107.6 - 2) * k));
        expect(r2(open.lid.max.z - shut.lid.max.z)).toBe(r2((107.6 / 4) * k));
        // The interior box has tipped over with the lip its front stands against: it lies on its front on the flat lip, its back wall on top.
        for (const key of ['base-back', 'base-left', 'base-right', 'base-front-left', 'base-front-right']) {
            const [x, y, z] = size(shut[key]);
            expect(size(open[key]), key).toEqual([x, z, y]);
            expect(open[key].min.z, key).toBeGreaterThan(shut.lid.max.z - 0.5);
            expect(r2(open[key].min.x), key).toBe(r2(shut[key].min.x));
        }
        expect(r2(open['base-front-left'].min.y)).toBe(2);
        expect(r2(open['base-back'].max.y)).toBe(r2(107.6 - 2));
        // The support board stays on the cover's bottom, its flap leaning forward over its floor at 45 degrees.
        expect(r2(open.support.min.z)).toBe(r2(shut.support.min.z));
        expect(r2(open.support.max.z)).toBe(r2(shut.support.max.z));
        expect(r2(open.support.max.y - open.support.min.y)).toBe(r2(53.8 * Math.SQRT1_2));
        // Half way in, the back and the lip are half up and the interior box is half tipped over.
        expect(mid.lid.max.y).toBeGreaterThan(100);
        expect(mid['base-back'].min.y).toBeGreaterThan(shut['base-back'].min.y + 10);
        expect(mid['base-back'].max.z).toBeGreaterThan(shut['base-back'].max.z + 30);
    });
});
