import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatDimension, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import info from '@/fixtures/dielines/rigid-box-with-lid-366012-pacdora-info.json';
import sizes from '@/fixtures/dielines/rigid-box-with-lid-366012-pacdora-sizes.json';
import type { BoxParams, Pt } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { clashesAt, summariseClashes } from '../three/foldCollisions';
import { thicknessRange } from '../three/materials';
import { fitRigidBoard } from './boardRange';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, validateParams, withBoard } from './index';
import { hasOverallSize } from './size';
import { BOX_WITH_LID_PARTS, boxWithLidReliefs, boxWithLidSizes, boxWithLidTurnIn } from './styles/rigid-box-with-lid';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 366012, "Rigid box with lid dieline": Manufacture 279 × 189 × 114 mm in 2 mm board, four loose pieces
 * (the tray's board and wrap, the lid's board and wrap). References, all untouched Pacdora readings of 2026-12-23 in
 * fixtures/dielines: five DXF exports at 2 mm, and the editor's Info panel and piece drawings at the default size in
 * 0.5, 1, 1.5, 2, 3 and 5 mm board. The pieces lie apart, and in another order, on Pacdora's DXF sheet than on ours,
 * so each piece is compared on its own, from its own cut corner; the whole sheet is not compared at once.
 */
const SLUG = 'rigid-box-with-lid';
const box = (L = 279, W = 189, H = 114, board = 2): BoxParams => ({
    style: 'rigid-box-with-lid', construction: 'rigid', unit: 'mm', length: L, width: W, depth: H, thickness: board, rigid: { boardThickness: board, turnIn: 20 },
});
const PARTS = [...BOX_WITH_LID_PARTS];
const WRAPS = ['base', 'lid'] as const;
const TOLERANCE = 0.02;

const fixtures = 'resources/js/fixtures/dielines/';
const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);

type Line = [Pt, Pt];
type Drawn = { cut: Line[]; crease: Line[]; bleed: Line[] };
const r2 = (v: number) => Math.round(v * 100) / 100;
const r4 = (v: number) => Math.round(v * 10000) / 10000;

/** Straight pieces of SVG paths; a round is 64 pieces. */
const linesOf = (paths: string[]): Line[] =>
    paths.filter(Boolean).flatMap((d) => svgPathToPolylines(d, { arcSegments: 64 })).flatMap(({ pts, closed }) => {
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
const distinct = (values: number[]) => values.map(r4).sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 1e-3);
const one = <T,>(found: T[], what: string): T => {
    expect(found, what).toHaveLength(1);
    return found[0];
};

/**
 * What a tray's wrap measures, from its lines alone (the same reading for Pacdora's DXF, Pacdora's drawing and ours):
 * its turn-ins, edge strips, walls and face from the creases, and its ears, slots and steps from the straight cuts.
 */
function wrapMeasures({ cut, crease }: { cut: Line[]; crease: Line[] }) {
    const pts = cut.flat();
    const [A, B] = [Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y))];
    const xs = distinct(crease.flat().map((p) => p.x)), ys = distinct(crease.flat().map((p) => p.y));
    // Across: turn-in | edge | ear | slot | face corner | slot … mirrored. Down: turn-in | edge | face corner | side wall's edge | step …
    expect([xs.length, ys.length]).toEqual([12, 10]);
    const [turn, wallTop, earEdge, , corner] = xs;
    const sorted = ([a, b]: Line): Line => (a.x < b.x || (near(a.x, b.x) && a.y < b.y) ? [a, b] : [b, a]);
    const upright = cut.map(sorted).filter(([a, b]) => near(a.x, b.x) && Math.max(a.y, b.y) < B / 2);
    const level = cut.map(sorted).filter(([a, b]) => near(a.y, b.y) && Math.max(a.x, b.x) < A / 2 && Math.max(a.y, b.y) < B / 2);
    // The ear's outer edge: from its turn-in's top down to its foot.
    const earLine = upright.filter(([a]) => near(a.x, earEdge));
    const [earTop, earFoot] = [Math.min(...earLine.map(([a]) => a.y)), Math.max(...earLine.map(([, b]) => b.y))];
    // The slot's two sides: the ear's turn-in ends on one, the wall's turn-in on the other, which runs up to the sheet's top.
    const slotLeft = one(upright.filter(([a]) => a.x > earEdge + 1 && a.x < corner && near(a.y, earTop)), 'the slot\'s side by the ear');
    const slotRight = one(upright.filter(([a]) => a.x > corner && a.x < corner + 5 && near(a.y, 0)), 'the slot\'s side by the wall');
    // The side wall's edge runs from its top crease towards the corner; its turn-in's edge from the sheet's side.
    const sideEdge = one(level.filter(([a, b]) => near(a.x, wallTop) && b.x > earEdge), 'the side wall\'s edge');
    const stepEdge = one(level.filter(([a]) => near(a.x, 0)), 'the side turn-in\'s edge');
    return {
        size: [r4(A), r4(B)],
        turnIn: { left: r4(turn), right: r4(A - xs[11]), top: r4(ys[0]), bottom: r4(B - ys[9]) },
        edge: { left: r4(wallTop - turn), right: r4(xs[11] - xs[10]), top: r4(ys[1] - ys[0]), bottom: r4(ys[9] - ys[8]) },
        wall: { left: r4(corner - wallTop), right: r4(xs[10] - xs[7]), top: r4(ys[2] - ys[1]), bottom: r4(ys[8] - ys[7]) },
        face: [r4(xs[7] - corner), r4(ys[7] - ys[2])],
        ear: { width: r4(corner - earEdge), drop: r4(ys[2] - earFoot), turnIn: r4(ys[0] - earTop) },
        // The slot: half its width either side of the corner line, and how far down from the sheet's top its straight sides run.
        slot: { left: r4(corner - slotLeft[0].x), right: r4(slotRight[0].x - corner), depth: r4(slotRight[1].y), same: near(slotRight[1].y, slotLeft[1].y) },
        // The side wall is this much shorter than the face at each end; its turn-in steps in this much more, starting this far from the edge crease.
        side: { inset: r4(sideEdge[0].y - ys[2]), step: r4(stepEdge[0].y - sideEdge[0].y), from: r4(turn - stepEdge[1].x) },
    };
}

/** What the rules give for a wrap whose board wall is `wall` high and whose face is `face`, in board t. */
function wrapRule(face: number[], wall: number, t: number) {
    const { edge, radius, slot, sink, taper } = boxWithLidReliefs(t);
    const four = (v: number) => ({ left: r4(v), right: r4(v), top: r4(v), bottom: r4(v) });
    return {
        size: face.map((v) => r4(v + 2 * (20 + edge + wall))),
        turnIn: four(20), edge: four(edge), wall: four(wall), face: face.map(r4),
        ear: { width: 20, drop: 10, turnIn: r4(20 - edge) },
        slot: { left: slot, right: slot, depth: r4(20 + edge - sink - 2 * radius), same: true },
        side: { inset: radius, step: taper, from: taper },
    };
}

/** What a tray's board measures: its floor and its walls from the creases, and how far the head and foot walls run past the floor. */
function boardMeasures({ cut, crease }: { cut: Line[]; crease: Line[] }) {
    const pts = cut.flat();
    const [A, B] = [Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y))];
    const xs = distinct(crease.flat().map((p) => p.x)), ys = distinct(crease.flat().map((p) => p.y));
    expect([xs.length, ys.length]).toEqual([2, 2]);
    const cutXs = distinct(pts.map((p) => p.x));
    return { size: [r4(A), r4(B)], floor: [r4(xs[1] - xs[0]), r4(ys[1] - ys[0])], wall: [r4(xs[0]), r4(A - xs[1]), r4(ys[0]), r4(B - ys[1])], past: r4(xs[0] - cutXs[1]) };
}

/* ------------------------------------------------------------------ */
/* Pacdora's DXF exports: four pieces stacked up the sheet             */
/* ------------------------------------------------------------------ */

/** The pieces up the DXF sheet. */
const DXF_ORDER = ['base', 'lid', 'base-board', 'lid-board'] as const;
const DXF_SIZES: [number, number, number][] = [[279, 189, 114], [240, 160, 90], [320, 189, 114], [320, 230, 114], [320, 230, 150]];
const dxfName = ([L, W, H]: number[]) => `rigid-box-with-lid-366012-${L}x${W}x${H}-rigid-2mm-reference.dxf`;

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

const drawn = (d: Drawn) => ({ cut: d.cut, crease: d.crease });
const boardWall = (H: number) => Math.max(20, Math.round((H - 15) / 3));

describe('rigid box with lid vs Pacdora 366012: the DXF exports at 2 mm', { timeout: 120_000 }, () => {
    it('has all five reference sizes', () => {
        expect(readdirSync(fixtures).filter((f) => f.includes('-366012-') && f.endsWith('-reference.dxf')).sort()).toEqual(DXF_SIZES.map(dxfName).sort());
    });

    describe.each(DXF_SIZES)('%s × %s × %s mm', (L, W, H) => {
        const reference = referencePieces([L, W, H]);
        const result = generateDieline(box(L, W, H));

        it('is four pieces of 328 lines and rounds: two wraps of 144, two boards of 20', () => {
            expect(reference.count).toBe(328);
            expect(reference.pieces.map((piece) => piece.entities)).toEqual([144, 144, 20, 20]);
            // Cut lines, cut rounds, folds, bleed lines.
            expect(reference.pieces.map((piece) => piece.counts)).toEqual([[68, 16, 24, 36], [68, 16, 24, 36], [16, 0, 4, 0], [16, 0, 4, 0]]);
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
            // Straight lines are the same lines; our rounds are 32 straight pieces each, a thousandth off Pacdora's arcs.
            for (const name of ['cut', 'crease', 'bleed'] as const) {
                if (!layers[name].referenceToCandidate) continue;
                const worst = Math.max(layers[name].referenceToCandidate.maxMm, layers[name].candidateToReference.maxMm);
                expect(worst, name).toBeLessThan(name === 'cut' && !board ? 0.002 : 0.0001);
            }
        });

        it.each(WRAPS.map((part, i) => [part, i] as const))('%s wrap: turn-ins, edge strips, walls, ears, slots and steps, measured on the reference, are the rules\' and ours', (part, i) => {
            const theirs = wrapMeasures(reference.pieces[i]);
            // The tray's wrap: its face 0.15 over the tray outside, its wall 1.26 over the board's at 2 mm. The lid's: 1.95 + 4t over the floor, 1.3 over its board's wall.
            const rule = part === 'base' ? wrapRule([L + 4.15, W + 4.15], H + 1.26, 2) : wrapRule([L + 9.95, W + 9.95], boardWall(H) + 1.3, 2);
            expect(theirs).toEqual(rule);
            expect(theirs.turnIn).toEqual({ left: 20, right: 20, top: 20, bottom: 20 });
            expect(theirs.edge).toEqual({ left: 2.1, right: 2.1, top: 2.1, bottom: 2.1 });
            expect(theirs.ear).toEqual({ width: 20, drop: 10, turnIn: 17.9 });
            expect(theirs.slot).toEqual({ left: 2, right: 2, depth: 19.1, same: true });
            expect(theirs.side).toEqual({ inset: 1, step: 0.5, from: 0.5 });
            expect(wrapMeasures(drawn(ours(result, part))), 'ours').toEqual(theirs);
        });

        it.each(WRAPS.map((part, i) => [part, i] as const))('%s wrap: eight round reliefs of 1 mm (sixteen arcs), at the face\'s corners and at the slots\' ends', (part, i) => {
            const piece = reference.pieces[i];
            const { size: [A, B], wall, turnIn, edge } = wrapMeasures(piece);
            expect(piece.arcs.map((arc) => [arc.r, arc.layer])).toEqual(Array(16).fill([1, 'cuts']));
            const corner = turnIn.left + edge.left + wall.left;
            // A round's centre 1.7 out from each corner of the face along the head or foot wall's line, and one on each corner line 2 above the wall's top crease.
            const centres = [...new Set(piece.arcs.map((arc) => `${arc.x} ${arc.y}`))].sort();
            const mirror = (x: number, y: number) => [[x, y], [A - x, y], [x, B - y], [A - x, B - y]].map(([cx, cy]) => `${r4(cx)} ${r4(cy)}`);
            expect(centres).toEqual([...mirror(corner - 1.7, corner), ...mirror(corner, turnIn.top + edge.top - 2)].sort());
        });

        it('boards, measured on the reference, are the rules\' and ours', () => {
            const [base, lid] = [boardMeasures(reference.pieces[2]), boardMeasures(reference.pieces[3])];
            const d = boardWall(H);
            expect(base).toEqual({ size: [L + 2 * H, W + 2 * H], floor: [L, W], wall: [H, H, H, H], past: 2 });
            expect(lid).toEqual({ size: [r4(L + 5.8 + 2 * d), r4(W + 5.8 + 2 * d)], floor: [r4(L + 5.8), r4(W + 5.8)], wall: [d, d, d, d], past: 2 });
            expect(boardMeasures(drawn(ours(result, 'base-board')))).toEqual(base);
            expect(boardMeasures(drawn(ours(result, 'lid-board')))).toEqual(lid);
            DXF_ORDER.forEach((part, i) => {
                const pts = reference.pieces[i].cut.flat();
                const xs = [...pts.map((p) => p.x), ...reference.pieces[i].arcs.map((arc) => arc.x)];
                expect(ours(result, part).size[0], part).toBe(r4(Math.max(...xs)));
            });
        });
    });

    it('the lid\'s wall is a third of the height over 15 mm: 25, 33 and 45 mm on the reference at 90, 114 and 150', () => {
        const walls = DXF_SIZES.map(([L, W, H]) => [H, boardMeasures(referencePieces([L, W, H]).pieces[3]).wall[0]]);
        expect(walls).toEqual([[114, 33], [90, 25], [114, 33], [114, 33], [150, 45]]);
        for (const [H, wall] of walls) expect(boxWithLidSizes(box(279, 189, H)).lid.wall).toBe(wall);
    });

    it('controls: a box 0.1 mm longer, wider or higher fails against the default export', () => {
        const reference = referencePieces([279, 189, 114]);
        const failing = (params: BoxParams) => DXF_ORDER.filter((part, i) => {
            const { layers } = compareDielineDxf(reference.pieces[i].text, dielineToDxf(extractPart(generateDieline(params), part)), TOLERANCE);
            return layers.cut.status !== 'sampled match' || layers.crease.status !== 'sampled match';
        });
        expect(failing(box())).toEqual([]);
        expect(failing(box(279.1, 189, 114))).toEqual([...DXF_ORDER]);
        expect(failing(box(279, 189.1, 114))).toEqual([...DXF_ORDER]);
        // A tenth higher changes the tray only: the lid's wall is taken to the whole millimetre. Three higher changes the lid too.
        expect(failing(box(279, 189, 114.1))).toEqual(DXF_ORDER.filter((part) => part.startsWith('base')));
        expect(failing(box(279, 189, 117))).toEqual([...DXF_ORDER]);
        expect(failing(box(279, 189, 114, 2.1))).toEqual([...DXF_ORDER]);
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
    return [...cut.matchAll(/A\s*([\d.]+)\s*,\s*([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
};

type Entry = { t: number; label: string; inputs: number[]; pieces: { w: number; h: number }[]; inner: number[]; outer: number[]; svgs: string[] };
const ENTRIES = Object.values(info.entries as Record<string, Entry>).sort((a, b) => a.t - b.t);
const atBoard = (t: number) => generateDieline({ ...box(), ...withBoard(box(), t, 'manufacture') });

describe('rigid box with lid vs Pacdora 366012: every board thickness', { timeout: 120_000 }, () => {
    it('has the four pieces in Pacdora\'s order, each named as there, no name twice', () => {
        const result = generateDieline(box());
        expect(result.parts).toEqual(PARTS);
        expect(result.parts).toHaveLength(4);
        expect(result.sheetLabels?.map((l) => l.text)).toEqual(info.pieceNames);
        expect(new Set(info.pieceNames).size).toBe(4);
        expect(new Set(result.sheetLabels?.map((l) => l.text)).size).toBe(4);
        expect(new Set(result.panels.map((p) => p.part))).toEqual(new Set(PARTS));
        expect(new Set(result.panels.map((p) => p.id)).size).toBe(result.panels.length);
        // Two boards to cut, each one piece.
        expect(result.chipboard?.map((c) => [c.part, c.width, c.height, c.quantity])).toEqual([['base-board', 507, 417, 1], ['lid-board', 350.8, 260.8, 1]]);
        expect(new Set(result.chipboard?.map((c) => c.name)).size).toBe(2);
    });

    it('counts: panels, creases and cut outlines of each piece', () => {
        const result = generateDieline(box());
        const count = (part: string) => result.panels.filter((p) => p.part === part).length;
        // A board: the floor and four walls. A wrap: the face, four walls, four turn-ins, four ears and their four turn-ins.
        expect(PARTS.map(count)).toEqual([5, 17, 5, 17]);
        expect(PARTS.map((part) => extractPart(result, part).creasePaths.length)).toEqual([4, 24, 4, 24]);
        expect(result.creasePaths).toHaveLength(56);
        // A board's outline and its four short cuts; a wrap is one outline.
        expect(PARTS.map((part) => svgPathToPolylines(extractPart(result, part).cutPath).length)).toEqual([5, 1, 5, 1]);
        // A wrap's outline: 68 straight lines and eight rounds of 32 pieces (Pacdora draws each round as two arcs). Its bleed: 36 lines.
        expect(ours(result, 'base').cut).toHaveLength(68 + 8 * 32);
        expect(ours(result, 'lid').cut).toHaveLength(68 + 8 * 32);
        expect(ours(result, 'base').bleed).toHaveLength(36);
        expect(ours(result, 'base-board').cut).toHaveLength(16);
    });

    it('reads Pacdora at 0.5, 1, 1.5, 2, 3 and 5 mm, at the default size', () => {
        expect(ENTRIES.map((e) => e.t)).toEqual([0.5, 1, 1.5, 2, 3, 5]);
        expect(info.input).toEqual([279, 189, 114]);
        for (const entry of ENTRIES) {
            expect(entry.label).toBe('Manufacture dimensions');
            // L, W, H, the board, then the three sizes written on the canvas.
            expect(entry.inputs).toEqual([279, 189, 114, entry.t, 279, 114, 189]);
            expect(entry.svgs).toHaveLength(4);
            expect(entry.pieces).toHaveLength(4);
        }
    });

    describe.each(ENTRIES.map((entry) => [entry.t, entry] as const))('%s mm board', (t, entry) => {
        const result = atBoard(t);
        const s = boxWithLidSizes({ ...box(), ...withBoard(box(), t, 'manufacture') });

        it('inner and outer size as Pacdora\'s Info shows them', () => {
            const { inner, knife, outer } = result.sizes!;
            expect([inner.length, inner.width, inner.depth]).toEqual(entry.inner);
            expect([outer.length, outer.width, outer.depth]).toEqual(entry.outer);
            expect(knife).toEqual({ length: 279, width: 189, depth: 114 });
            expect(entry.outer).toEqual([r2(279 + 4 * t + 1.95), r2(189 + 4 * t + 1.95), r2(114 + 2 * t + 0.45)]);
        });

        it('each piece\'s size as Pacdora\'s Info shows it', () => {
            PARTS.forEach((part, i) => {
                const own = ours(result, part);
                expect([r2(own.size[0]), r2(own.size[1])], part).toEqual([entry.pieces[i].w, entry.pieces[i].h]);
                const sheet = extractPart(result, part).overallSize;
                expect([r2(sheet.width), r2(sheet.height)], `${part} sheet`).toEqual([entry.pieces[i].w, entry.pieces[i].h]);
            });
            // The rules: boards L + 2H and the lid's 1.8 + 2t more with 33 mm walls; wraps their face and twice turn-in, edge and wall.
            const wall = r2(114 + 0.43 + (Math.SQRT2 - 1) * t);
            expect(entry.pieces.map((p) => [p.w, p.h])).toEqual([
                [507, 417],
                [r2(279 + 2 * t + 0.15 + 2 * (20.1 + t + wall)), r2(189 + 2 * t + 0.15 + 2 * (20.1 + t + wall))],
                [r2(279 + 2 * t + 1.8 + 66), r2(189 + 2 * t + 1.8 + 66)],
                [r2(279 + 4 * t + 1.95 + 2 * (20.1 + t + 33.5 + 0.4 * t)), r2(189 + 4 * t + 1.95 + 2 * (20.1 + t + 33.5 + 0.4 * t))],
            ]);
            expect([s.base.wrap.wall, r4(s.lid.wrap.wall), s.lid.wall]).toEqual([wall, r4(33.5 + 0.4 * t), 33]);
        });

        it.each(PARTS.map((part, i) => [part, i] as const))('%s: cut, crease and bleed lines within 0.02 mm of Pacdora\'s drawing', (part, i) => {
            const theirs = pacdoraDrawing(entry.svgs[i]);
            const own = ours(result, part);
            expect(theirs.cut.length).toBeGreaterThan(0);
            expect(gap(theirs.cut, own.cut), 'cut').toBeLessThanOrEqual(TOLERANCE);
            expect(gap(theirs.crease, own.crease), 'crease').toBeLessThanOrEqual(TOLERANCE);
            expect(gap(theirs.bleed, own.bleed), 'bleed').toBeLessThanOrEqual(TOLERANCE);
            // Boards carry no bleed; every piece is creased.
            expect(theirs.bleed.length > 0).toBe(!part.endsWith('-board'));
            expect(theirs.crease).toHaveLength(part.endsWith('-board') ? 4 : 24);
        });

        it('wrap turn-ins, edge strips, walls, ears, slots, steps and rounds, measured on Pacdora\'s drawing, are the rules\' and ours', () => {
            const reliefs = boxWithLidReliefs(t);
            WRAPS.forEach((part) => {
                const svg = entry.svgs[PARTS.indexOf(part)];
                const theirs = wrapMeasures(pacdoraDrawing(svg));
                const tray = s[part];
                expect(theirs, part).toEqual(wrapRule([tray.wrap.length, tray.wrap.width], tray.wrap.wall, t));
                expect(wrapMeasures(drawn(ours(result, part))), `our ${part}`).toEqual(theirs);
                expect(theirs.turnIn, part).toEqual({ left: 20, right: 20, top: 20, bottom: 20 });
                expect(theirs.edge.left, part).toBe(r4(t + 0.1));
                expect(theirs.ear, part).toEqual({ width: 20, drop: 10, turnIn: r4(19.9 - t) });
                expect(drawnRadii(svg), part).toEqual(Array(16).fill([reliefs.radius, reliefs.radius]));
            });
            // The small cuts at this board, as read on the drawing: radius and side inset, half slot, turn-in step.
            const read = wrapMeasures(pacdoraDrawing(entry.svgs[1]));
            const expected: Record<string, number[]> = { 0.5: [0.5, 1.5, 0.125], 1: [0.5, 1.5, 0.25], 1.5: [0.5, 1.5, 0.5], 2: [1, 2, 0.5], 3: [1.5, 2, 1], 5: [1.5, 2, 1.5] };
            expect([read.side.inset, read.slot.left, read.side.step]).toEqual(expected[String(t)]);
            expect([reliefs.radius, reliefs.slot, reliefs.taper]).toEqual(expected[String(t)]);
        });

        it('boards, measured on Pacdora\'s drawing, are the rules\' and ours', () => {
            const [base, lid] = [boardMeasures(pacdoraDrawing(entry.svgs[0])), boardMeasures(pacdoraDrawing(entry.svgs[2]))];
            expect(base).toEqual({ size: [507, 417], floor: [279, 189], wall: [114, 114, 114, 114], past: t });
            expect(lid).toEqual({ size: [r4(346.8 + 2 * t), r4(256.8 + 2 * t)], floor: [r4(280.8 + 2 * t), r4(190.8 + 2 * t)], wall: [33, 33, 33, 33], past: t });
            expect(boardMeasures(drawn(ours(result, 'base-board')))).toEqual(base);
            expect(boardMeasures(drawn(ours(result, 'lid-board')))).toEqual(lid);
        });
    });

    it('takes the boards Pacdora takes at every size read, from 0.5 mm to a top that follows the size', () => {
        expect(sizes.boardRangeTop.length).toBeGreaterThan(120);
        for (const [L, W, H, top] of sizes.boardRangeTop) expect(thicknessRange({ ...box(), length: L, width: W, depth: H }, ''), `${L} x ${W} x ${H}`).toEqual({ min: 0.5, max: top, fixed: false });
        const inches = { ...box(), unit: 'in' as const, length: 199 / 25.4, width: 189 / 25.4, depth: 63 / 25.4 };
        expect(thicknessRange(inches, '')?.max).toBe(4);
    });

    it('brings a board that is too thick for a smaller size down to that size\'s top', () => {
        const smaller = { ...box(), length: 150 }, thick = { ...smaller, ...withBoard(smaller, 5, 'manufacture') };
        const fitted = { ...thick, ...fitRigidBoard(thick) };
        expect([fitted.thickness, fitted.rigid?.boardThickness]).toEqual([3, 3]);
        expect(fitRigidBoard(box())).toEqual({});
    });

    it('takes boards from 0.5 to 5 mm at its default size, as Pacdora does', () => {
        expect(info.thicknessRange).toEqual([0.5, 5]);
        expect(thicknessRange(box(), 'wrap-paper')).toEqual({ min: 0.5, max: 5, fixed: false });
        expect(thicknessRange(box(), '')).toEqual({ min: 0.5, max: 5, fixed: false });
        for (const t of info.thicknessRange) {
            const params = { ...box(), ...withBoard(box(), t, 'manufacture') };
            expect(validateParams(params)).toEqual([]);
            expect(generateDieline(params).panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
        }
    });

    it('draws every board between the ones read, with no line out of place (rules there are not verified)', () => {
        for (const t of [0.75, 1.25, 1.75, 2.5, 3.5, 4, 4.5]) {
            const result = atBoard(t);
            const rule = boxWithLidReliefs(t);
            const s = boxWithLidSizes({ ...box(), ...withBoard(box(), t, 'manufacture') });
            for (const part of WRAPS) expect(wrapMeasures(drawn(ours(result, part))), `${part} at ${t}`).toEqual(wrapRule([s[part].wrap.length, s[part].wrap.width], s[part].wrap.wall, t));
            expect(rule.radius).toBeGreaterThanOrEqual(0.5);
            expect(rule.radius).toBeLessThanOrEqual(1.5);
        }
    });

    it('takes a tray from the editor\'s lowest size, 20 mm, which Pacdora draws too (its own lowest was not read)', () => {
        expect(validateParams(box(279, 189, 20))).toEqual([]);
        expect(validateParams(box(279, 189, 19))).toHaveLength(1);
        expect(boxWithLidSizes(box(279, 189, 20)).lid.wall).toBe(20);
        expect(boxWithLidSizes(box(279, 189, 20)).turnIn).toBe(10);
    });
});

/* ------------------------------------------------------------------ */
/* Other sizes, read on Pacdora's drawing after the first formulas     */
/* ------------------------------------------------------------------ */

type Reading = { size: [number, number]; upright: Line[]; level: Line[]; slanted: Line[]; crease: Line[] };
/** One piece of the sizes fixture: "size X Y V x:y1-y2 … H y:x1-x2 … [S x1,y1-x2,y2 …] [C x1,y1-x2,y2 …]". */
function reading(text: string): Reading {
    const after = (key: string) => (new RegExp(` ${key} (.*?)(?= [VHSC] |$)`).exec(text)?.[1] ?? '').split(' ').filter(Boolean);
    const numbers = (item: string) => item.split(/[:,]|(?<=\d)-/).map(Number);
    const ends = (items: string[]) => items.map(numbers).map(([x1, y1, x2, y2]): Line => [{ x: x1, y: y1 }, { x: x2, y: y2 }]);
    return {
        size: /^size (\S+) (\S+)/.exec(text)!.slice(1).map(Number) as [number, number],
        upright: after('V').map(numbers).map(([x, y1, y2]): Line => [{ x, y: y1 }, { x, y: y2 }]),
        level: after('H').map(numbers).map(([y, x1, x2]): Line => [{ x: x1, y }, { x: x2, y }]),
        slanted: ends(after('S')),
        crease: ends(after('C')),
    };
}
/**
 * The same reading of one of our pieces: its straight upright and level cuts wholly inside the top left quarter, and
 * the creases that start there. A line that reaches the quarter's far side is left out: Pacdora may draw it in one
 * piece across the middle, which its reading leaves out too.
 */
function ourReading(piece: ReturnType<typeof ours>, reader: string) {
    const [X, Y] = piece.size;
    const inside = ([a, b]: Line) => Math.max(a.x, b.x) < X / 2 - 0.01 && Math.max(a.y, b.y) < Y / 2 - 0.01;
    const starts = ([a, b]: Line) => (a.x + a.y <= b.x + b.y ? a : b);
    return {
        upright: piece.cut.filter(inside).filter(([a, b]) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) > 0.3),
        // The first reader lost the lines that start on the sheet's left edge (see the fixture's note).
        level: piece.cut.filter(inside).filter(([a, b]) => Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.x - b.x) > 0.3 && (reader !== 'first' || Math.min(a.x, b.x) > 1e-6)),
        crease: piece.crease.filter((line) => starts(line).x < X / 2 - 0.01 && starts(line).y < Y / 2 - 0.01),
    };
}
/** How far the lines of `from` (their ends and middles) lie from the lines of `to`. */
const off = (from: Line[], to: Line[]) => Math.max(0, ...from.flatMap(([a, b]) => [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b]).map((p) => Math.min(Infinity, ...to.map((line) => toSegment(p, line)))));
/** Pacdora's reading against our piece, both ways. */
function expectSame(theirs: Reading, piece: ReturnType<typeof ours>, reader: string) {
    expect(piece.size.map((v, k) => Math.abs(v - theirs.size[k]) <= TOLERANCE), `${piece.size} against ${theirs.size}`).toEqual([true, true]);
    const mine = ourReading(piece, reader);
    for (const key of ['upright', 'level', 'slanted'] as const) expect(off(theirs[key], piece.cut), `Pacdora's ${key} cuts on ours`).toBeLessThanOrEqual(TOLERANCE);
    expect(off(theirs.crease, piece.crease), 'Pacdora\'s creases on ours').toBeLessThanOrEqual(TOLERANCE);
    for (const key of ['upright', 'level'] as const) expect(off(mine[key], theirs[key]), `our ${key} cuts on Pacdora's`).toBeLessThanOrEqual(TOLERANCE);
    if (theirs.crease.length) expect(off(mine.crease, theirs.crease), 'our creases on Pacdora\'s').toBeLessThanOrEqual(TOLERANCE);
}

describe('rigid box with lid vs Pacdora 366012: other sizes and boards, read on Pacdora\'s drawing', () => {
    const probes = sizes.probes as [number, number, number, number, number | null, number][];

    it('turns in 20 mm on a box 200 mm long or longer and 15 mm on a shorter one, never over half the height', () => {
        expect(probes).toHaveLength(22);
        for (const [L, , H, , turn] of probes) if (turn !== null) expect([L, H, boxWithLidTurnIn(L, H)]).toEqual([L, H, turn]);
        // The width does not count; the length's step is at 200; the height's half is taken to the whole millimetre below.
        expect([boxWithLidTurnIn(199, 90), boxWithLidTurnIn(200, 90), boxWithLidTurnIn(80, 90), boxWithLidTurnIn(320, 150)]).toEqual([15, 20, 15, 20]);
        expect([20, 25, 30, 33, 35, 40].map((H) => boxWithLidTurnIn(200, H))).toEqual([10, 12, 15, 16, 17, 20]);
        expect([20, 25, 30, 35].map((H) => boxWithLidTurnIn(199, H))).toEqual([10, 12, 15, 15]);
    });

    it('the lid\'s wall is a third of the height over 15 mm, to the whole millimetre, and at least 20 mm', () => {
        for (const [L, W, H, board, , wall] of probes) expect([H, boxWithLidSizes(box(L, W, H, board)).lid.wall]).toEqual([H, wall]);
        expect([20, 40, 70, 75, 78, 90, 114, 130, 131, 150].map(boardWall)).toEqual([20, 20, 20, 20, 21, 25, 33, 38, 39, 45]);
    });

    it('the small cuts at nine more boards are the rules\'', () => {
        for (const [t, radius, gap, slot, sink, taper] of sizes.reliefs) {
            const rule = boxWithLidReliefs(t);
            expect([t, rule.radius, rule.gap, rule.slot, rule.sink, rule.taper].map(r4)).toEqual([t, radius, gap, slot, sink, taper]);
        }
    });

    describe.each(sizes.entries.map((entry) => [entry.input.join(' × '), entry] as const))('%s', (_, entry) => {
        const [L, W, H, board] = entry.input;
        const result = generateDieline(box(L, W, H, board));

        it.each(entry.parts.map((part, i) => [part, i] as const))('%s: size, straight cuts and creases are Pacdora\'s, and ours has no others', (part, i) => {
            expectSame(reading(entry.pieces[i]), ours(result, part), entry.reader);
        });

        it('reads the rules\' turn-in and lid wall', () => {
            const wraps = entry.parts.flatMap((part, i) => (part === 'base' || part === 'lid' ? [reading(entry.pieces[i])] : []));
            for (const wrap of wraps) expect(Math.min(...wrap.crease.flatMap(([a, b]) => [a.x, b.x]))).toBe(boxWithLidTurnIn(L, H));
            const lidBoard = entry.parts.indexOf('lid-board');
            if (lidBoard >= 0) expect(Math.min(...reading(entry.pieces[lidBoard]).crease.flatMap(([a, b]) => [a.x, b.x]))).toBe(boardWall(H));
        });
    });

    it.each(sizes.boards.map(([board, text]) => [board, text] as [number, string]))('199 × 140 × 131 in %s mm board: the tray wrap\'s straight cuts are Pacdora\'s', (board, text) => {
        expectSame(reading(text), ours(generateDieline(box(199, 140, 131, board)), 'base'), 'second');
    });

    it('controls: the old rules fail these readings', () => {
        // 0.2 mm on a slot's depth, 0.5 mm on a turn-in's step, 5 mm on a turn-in: each is far over the tolerance.
        const wrap = reading(sizes.entries.find((entry) => entry.input.join() === '230,140,90,2.5')!.pieces[1]);
        const shifted = { ...wrap, upright: wrap.upright.map(([a, b]): Line => [a, { x: b.x, y: b.y + 0.2 }]) };
        expect(off(shifted.upright, ours(generateDieline(box(230, 140, 90, 2.5)), 'base').cut)).toBeGreaterThan(TOLERANCE);
        const short = reading(sizes.entries.find((entry) => entry.input.join() === '80,100,90,1')!.pieces[1]);
        expect(off(short.crease, ours(generateDieline(box(279, 100, 90, 1)), 'base').crease)).toBeGreaterThan(1);
    });
});

describe('rigid box with lid in the editor', { timeout: 60_000 }, () => {
    const result = generateDieline(box());

    it('opens on 2 mm board under wrap paper, in manufacture size', () => {
        expect(info.id).toBe('366012');
        expect(info.mode).toBe('manufacture');
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), SLUG)?.material).toBe('wrap-paper');
        expect(validateParams(box())).toEqual([]);
    });

    it('writes the three sizes Pacdora writes on the tray\'s board: 279 across the floor, 114 up the head wall, 189 down the floor', () => {
        expect(hasOverallSize(box())).toBe(false);
        const panel = (id: string) => {
            const pts = result.panels.find((p) => p.id === id)!.polygon;
            return { x: Math.min(...pts.map((p) => p.x)), y: Math.min(...pts.map((p) => p.y)) };
        };
        const dims = pickBasicDimensions(result, 'outside', box());
        expect(dims.map((d) => [d.valueMm, d.orientation])).toEqual([[279, 'horizontal'], [114, 'vertical'], [189, 'vertical']]);
        const floor = panel('base-board-floor');
        // Three quarters down the floor, and three quarters across it.
        expect([dims[0].x1 - floor.x, dims[0].x2 - floor.x, dims[0].y1 - floor.y].map(r4)).toEqual([0, 279, 141.75]);
        expect([dims[1].x1 - floor.x, dims[1].y1 - floor.y, dims[1].y2 - floor.y].map(r4)).toEqual([209.25, -114, 0]);
        expect([dims[2].x1 - floor.x, dims[2].y1 - floor.y, dims[2].y2 - floor.y].map(r4)).toEqual([209.25, 0, 189]);
        expect(pickBasicDimensions(result, 'inside', box()).map((d) => d.valueMm)).toEqual([279, 114, 189]);
    });

    it.each(ENTRIES.map((entry) => [entry.t, entry] as const))('%s mm board: each size label reads as on Pacdora\'s canvas, and its arrow is where Pacdora\'s is', (t, entry) => {
        const params = { ...box(), ...withBoard(box(), t, 'manufacture') };
        const sheet = generateDieline(params);
        const dims = pickBasicDimensions(sheet, 'outside', params);
        expect(dims).toHaveLength(3);
        // Pacdora's arrows on a piece: each one's label, the line's two ends, and where the line lies across (its heads are wider).
        const theirs = entry.svgs.map((svg) => {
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
        // Only the tray's board carries any: three.
        expect(theirs.map((arrows) => arrows.length)).toEqual([3, 0, 0, 0]);
        const pts = sheet.panels.filter((q) => q.part === 'base-board').flatMap((q) => q.polygon);
        const [x, y] = [Math.min(...pts.map((q) => q.x)), Math.min(...pts.map((q) => q.y))];
        const own = dims.map((dim) => (dim.orientation === 'horizontal'
            ? { text: formatDimension(dim.valueMm, 'mm'), way: 'horizontal', from: r2(dim.x1 - x), to: r2(dim.x2 - x), at: r2(dim.y1 - y) }
            : { text: formatDimension(dim.valueMm, 'mm'), way: 'vertical', from: r2(dim.y1 - y), to: r2(dim.y2 - y), at: r2(dim.x1 - x) }));
        expect(own).toEqual(theirs[0]);
        expect(theirs[0].map((arrow) => arrow.text)).toEqual(entry.inputs.slice(4).map((v) => `${v} mm`));
        expect(theirs[0]).toEqual([
            { text: '279 mm', way: 'horizontal', from: 114, to: 393, at: 255.75 },
            { text: '114 mm', way: 'vertical', from: 0, to: 114, at: 323.25 },
            { text: '189 mm', way: 'vertical', from: 114, to: 303, at: 323.25 },
        ]);
    });

    it('writes sheet sizes to the hundredth', () => {
        expect(formatSheetStatSize(SLUG, { width: 557.87, height: 467.87 })).toBe('557.87 × 467.87');
        expect(formatSheetStatSize(SLUG, { width: 401.75, height: 311.75 })).toBe('401.75 × 311.75');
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

describe('rigid box with lid in 3D (its lift compared with Pacdora\'s by eye)', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const bounds = (p: number) => Object.fromEntries(buildAssembly('rigid-box-with-lid', result, p, 2).map((piece) => [piece.key, pieceWorldBounds(piece)]));
    const size = (b: ReturnType<typeof pieceWorldBounds>) => [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map(r2);

    it('folds every piece without a panel passing through another, at the sizes and boards read', () => {
        expect(summariseClashes(clashesAt(result.panels, 1))).toEqual([]);
        for (const [L, W, H] of DXF_SIZES) expect(summariseClashes(clashesAt(generateDieline(box(L, W, H)).panels, 1)), `${L} ${W} ${H}`).toEqual([]);
        for (const t of [0.5, 5]) expect(summariseClashes(clashesAt(atBoard(t).panels, 1)), `${t} mm`).toEqual([]);
        // And at the other sizes and boards read on Pacdora's drawing, down to the lowest tray.
        for (const { input: [L, W, H, t] } of sizes.entries) expect(summariseClashes(clashesAt(generateDieline(box(L, W, H, t)).panels, 1)), `${L} ${W} ${H} ${t}`).toEqual([]);
        for (const [L, W, H, t] of [[199, 250, 20, 1], [100, 80, 25, 1], [80, 60, 40, 0.5], [150, 100, 20, 2]]) expect(summariseClashes(clashesAt(generateDieline(box(L, W, H, t)).panels, 1)), `${L} ${W} ${H} ${t}`).toEqual([]);
    });

    it('shut: the tray on the ground, the lid over its rim, the box as big outside as Pacdora\'s Info gives it', () => {
        const pieces = buildAssembly('rigid-box-with-lid', result, 1, 2);
        expect(pieces.map((p) => p.key)).toEqual(['base', 'lid']);
        expect(pieces.every((p) => [...p.position, p.orientation.x, p.orientation.y, p.orientation.z, p.orientation.w].every(Number.isFinite))).toBe(true);
        const { base, lid } = bounds(1);
        // The tray is its wrap's face (283.15 × 193.15) and its wrap's wall high; the lid 288.95 × 198.95 and its wrap's wall high.
        expect(size(base)).toEqual([283.15, 115.26, 193.15]);
        expect(size(lid)).toEqual([288.95, 34.3, 198.95]);
        expect(r2(base.min.y)).toBe(0);
        // The outside of the box, 288.95 × 198.95 × 118.45.
        expect(r2(lid.max.y)).toBe(118.45);
        expect([r2(lid.max.x - lid.min.x), r2(lid.max.z - lid.min.z), r2(lid.max.y)]).toEqual(info.entries.t2.outer);
        // The lid is round the tray, with room each side, and its top is over the tray's rim.
        expect(lid.min.x).toBeLessThan(base.min.x - 2);
        expect(lid.max.x).toBeGreaterThan(base.max.x + 2);
        expect(lid.min.z).toBeLessThan(base.min.z - 2);
        expect(lid.max.z).toBeGreaterThan(base.max.z + 2);
        expect(lid.max.y - 2).toBeGreaterThanOrEqual(base.max.y);
        expect(lid.min.y).toBeLessThan(base.max.y - 30);
        expect(r2((lid.min.x + lid.max.x) / 2 - (base.min.x + base.max.x) / 2)).toBe(0);
        expect(r2((lid.min.z + lid.max.z) / 2 - (base.min.z + base.max.z) / 2)).toBe(0);
    });

    it('opens by lifting the lid straight off; the tray stays', () => {
        const [shut, half, open] = [bounds(1), bounds(0.5), bounds(0)];
        expect(open.lid.min.y).toBeGreaterThan(shut.base.max.y);
        expect(half.lid.max.y).toBeGreaterThan(shut.lid.max.y);
        expect(open.lid.max.y).toBeGreaterThan(half.lid.max.y);
        // Pacdora's 3D view (28 December 2026, 279 x 189 x 114 and 400 x 300 x 60, by eye): open, the lid's rim is about the
        // tray's own height above the tray's rim; half way it is half as far up.
        const high = shut.base.max.y - shut.base.min.y;
        expect(Math.abs(open.lid.min.y - shut.base.max.y - high)).toBeLessThan(0.1 * high);
        expect(half.lid.min.y - shut.lid.min.y).toBeCloseTo((open.lid.min.y - shut.lid.min.y) / 2, 6);
        for (const state of [half, open]) {
            expect([state.lid.min.x, state.lid.max.x, state.lid.min.z, state.lid.max.z].map(r2)).toEqual([shut.lid.min.x, shut.lid.max.x, shut.lid.min.z, shut.lid.max.z].map(r2));
            expect(state.base.min.toArray().map(r2)).toEqual(shut.base.min.toArray().map(r2));
            expect(state.base.max.toArray().map(r2)).toEqual(shut.base.max.toArray().map(r2));
        }
    });
});
