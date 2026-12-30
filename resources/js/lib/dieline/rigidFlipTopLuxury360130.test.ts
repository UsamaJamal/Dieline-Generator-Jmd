import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatDimension, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import info from '@/fixtures/dielines/flip-top-luxury-rigid-box-360130-pacdora-info.json';
import drawings from '@/fixtures/dielines/flip-top-luxury-rigid-box-360130-pacdora-svg.json';
import type { BoxParams, Pt } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { clashesAt, summariseClashes } from '../three/foldCollisions';
import { thicknessRange } from '../three/materials';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, validateParams, withBoard } from './index';
import { hasOverallSize } from './size';
import { FLIP_TOP_LUXURY_PARTS, flipTopLuxurySizes } from './styles/rigid-flip-top-luxury';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 360130, "Flip top luxury rigid box dieline": Manufacture 254 × 200 × 100 mm in 2 mm board, eleven loose pieces.
 * References, all untouched Pacdora readings of 2026-12-23 in fixtures/dielines: five DXF exports at 2 mm, the pieces'
 * own SVG drawings at 2, 1, 3, 0.5 and 5 mm, and the Info panel with each piece's size and creases at 0.5 to 5 mm.
 * The pieces lie apart on Pacdora's sheet, so each is compared on its own, from its own cut corner.
 */
const SLUG = 'flip-top-luxury-rigid-box';
const box = (L = 254, W = 200, H = 100, board = 2): BoxParams => ({
    style: 'rigid-flip-top-luxury', construction: 'rigid', unit: 'mm', length: L, width: W, depth: H, thickness: board, rigid: { boardThickness: board, turnIn: 20, magnet: true },
});
const PARTS = [...FLIP_TOP_LUXURY_PARTS];
const TOLERANCE = 0.02;

const fixtures = 'resources/js/fixtures/dielines/';
const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);

type Line = [Pt, Pt];
type Drawn = { cut: Line[]; crease: Line[]; bleed: Line[] };
const r2 = (v: number) => Math.round(v * 100) / 100;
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
/* Pacdora's DXF exports: eleven pieces stacked up the sheet           */
/* ------------------------------------------------------------------ */

/** The pieces up the DXF sheet. The two side walls' pieces are the same drawings: which is left and which right is by place only. */
const DXF_ORDER = ['left', 'right', 'lid', 'lid-liner', 'lid-board', 'left-a-board', 'left-b-board', 'left-board', 'right-a-board', 'right-b-board', 'right-board'];
const DXF_SIZES: [number, number, number][] = [[254, 200, 100], [220, 170, 80], [300, 200, 100], [300, 240, 100], [300, 240, 130]];
const dxfName = ([L, W, H]: number[]) => `flip-top-luxury-rigid-box-360130-${L}x${W}x${H}-rigid-2mm-reference.dxf`;

/** A reference DXF cut into its pieces: each as a DXF of its own, and as lines from its cut corner, y down. */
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
        const arcs = group.filter((g) => g.arc).map((g) => ({ x: r4(at(g.entity, 10) - x0), y: r4(y1 - at(g.entity, 20)), r: at(g.entity, 40) }));
        return { text, cut: lines('cuts'), crease: lines('folds'), bleed: lines('bleeds'), arcs, entities: group.length };
    }) };
}

/** What a side wall's wrap measures, from its lines alone. */
function sideWrapMeasures({ cut, crease }: { cut: Line[]; crease: Line[] }) {
    const pts = cut.flat();
    const [A, B] = [Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y))];
    const xs = crease.flat().map((p) => p.x), ys = crease.flat().map((p) => p.y);
    const near = (v: number, w: number) => Math.abs(v - w) < 1e-3;
    const one = (found: Line[], what: string) => {
        expect(found, what).toHaveLength(1);
        return found[0];
    };
    const sorted = ([a, b]: Line): Line => (a.x < b.x || (a.x === b.x && a.y < b.y) ? [a, b] : [b, a]);
    const upper = cut.map(sorted).filter(([a, b]) => Math.max(a.y, b.y) < B / 2);
    // The top right corner's cut runs from the top edge to the right edge.
    const corner = one(upper.filter(([a, b]) => near(Math.min(a.y, b.y), 0) && near(b.x, A) && !near(a.x, A)), 'corner cut');
    // The square's lining: up from the wall's line, then at 45° to the line under the top turn-in.
    const rise = one(upper.filter(([a, b]) => near(a.x, Math.min(...xs)) && near(b.x, a.x)), 'lining rise');
    const slant = one(upper.filter(([a, b]) => near(a.x, Math.min(...xs)) && !near(b.x, a.x) && near(b.x - a.x, a.y - b.y)), 'lining slant');
    // The lining's turn-in tapers from its crease to the sheet's left edge.
    const taper = one(upper.filter(([a, b]) => near(a.x, 0) && near(b.x, Math.min(...xs))), 'turn-in taper');
    // The top turn-in's end slants up from the lining to the top edge.
    const end = one(upper.filter(([a, b]) => near(b.y, 0) && a.y > 0 && !near(b.x, A) && b.x > a.x && a.x > Math.min(...xs) && !near(b.x - a.x, a.y - b.y)), 'top turn-in end');
    const deg = (dy: number, dx: number) => (Math.atan2(dy, dx) * 180) / Math.PI;
    return {
        size: [r4(A), r4(B)],
        turnIn: { left: r4(Math.min(...xs)), right: r4(A - Math.max(...xs)), top: r4(Math.min(...ys)), bottom: r4(B - Math.max(...ys)) },
        corner: [r4(corner[1].x - corner[0].x), r4(Math.abs(corner[1].y - corner[0].y))],
        rise: r4(Math.abs(rise[1].y - rise[0].y)),
        slant: r4(slant[1].x - slant[0].x),
        taperDeg: r2(deg(Math.abs(taper[1].y - taper[0].y), taper[1].x - taper[0].x)),
        endDeg: r2(deg(Math.abs(end[1].y - end[0].y), end[1].x - end[0].x)),
    };
}

/** What the cover's wrap measures: the paper past the board's edge on each side, and its corner cuts. */
function coverWrapMeasures({ cut, crease }: { cut: Line[]; crease: Line[] }) {
    const pts = cut.flat();
    const [A, B] = [Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y))];
    const distinct = (values: number[]) => [...new Set(values.map(r4))].sort((a, b) => a - b);
    const xs = distinct(crease.flat().map((p) => p.x)), ys = distinct(crease.flat().map((p) => p.y));
    const corners = cut.filter(([a, b]) => Math.abs(a.x - b.x) > 1e-3 && Math.abs(a.y - b.y) > 1e-3).map(([a, b]) => [r4(Math.abs(a.x - b.x)), r4(Math.abs(a.y - b.y))]);
    return {
        size: [r4(A), r4(B)],
        // The second line in from each edge is the board's edge; the first is where the paper leaves it.
        turnIn: { left: xs[1], right: r4(A - xs[xs.length - 2]), top: ys[1], bottom: r4(B - ys[ys.length - 2]) },
        edge: { left: r4(xs[1] - xs[0]), right: r4(xs[xs.length - 1] - xs[xs.length - 2]), top: r4(ys[1] - ys[0]), bottom: r4(ys[ys.length - 1] - ys[ys.length - 2]) },
        corners,
    };
}

const drawn = (d: Drawn) => ({ cut: d.cut, crease: d.crease });

describe('flip top luxury rigid box vs Pacdora 360130: the DXF exports at 2 mm', { timeout: 120_000 }, () => {
    it('has all five reference sizes', () => {
        expect(readdirSync(fixtures).filter((f) => f.includes('-360130-') && f.endsWith('-reference.dxf')).sort()).toEqual(DXF_SIZES.map(dxfName).sort());
    });

    describe.each(DXF_SIZES)('%s × %s × %s mm', (L, W, H) => {
        const reference = referencePieces([L, W, H]);
        const result = generateDieline(box(L, W, H));

        it('is eleven pieces of 239 lines and rounds', () => {
            expect(reference.count).toBe(239);
            expect(reference.pieces).toHaveLength(11);
            expect(reference.pieces.reduce((sum, piece) => sum + piece.entities, 0)).toBe(239);
        });

        it.each(DXF_ORDER.map((part, i) => [part, i] as const))('%s: cut, crease and bleed lines within 0.02 mm', (part, i) => {
            const piece = reference.pieces[i];
            const local = extractPart(result, part);
            const { layers, referenceOverallMm: size } = compareDielineDxf(piece.text, dielineToDxf(local), TOLERANCE);
            expect([r4(local.overallSize.width), r4(local.overallSize.height)], 'cut size').toEqual([r4(size.width), r4(size.height)]);
            const board = part.endsWith('-board');
            expect(layers.cut.status, JSON.stringify(layers.cut)).toBe('sampled match');
            // Only the cover's board is creased; the boards have no bleed.
            expect(layers.crease.status, JSON.stringify(layers.crease)).toBe(board && part !== 'lid-board' ? 'absent in both; not checked' : 'sampled match');
            expect(layers.bleed.status, JSON.stringify(layers.bleed)).toBe(board ? 'absent in both; not checked' : 'sampled match');
        });

        it('has the reference\'s magnets: four rounds of 7.5 mm in the cover board', () => {
            const s = flipTopLuxurySizes(box(L, W, H));
            const centres = [...new Set(reference.pieces[4].arcs.map((arc) => `${arc.x} ${arc.y} ${arc.r}`))].sort();
            const front = s.cover.height - s.cover.front + 30;
            expect(centres).toEqual([-1, 1].flatMap((way) => [30, front].map((y) => `${r4(s.cover.width / 2 + way * s.magnetApart)} ${r4(y)} 7.5`)).sort());
        });

        it('side wrap turn-ins and corner cuts, measured on the reference, are ours', () => {
            const s = flipTopLuxurySizes(box(L, W, H));
            for (const [part, i] of [['left', 0], ['right', 1]] as const) {
                const theirs = sideWrapMeasures(reference.pieces[i]);
                expect(sideWrapMeasures(drawn(ours(result, part))), part).toEqual(theirs);
                const turn = Math.min(H / 5, 25);
                expect(theirs.turnIn, part).toEqual({ left: turn, right: turn, top: turn, bottom: turn });
                expect(theirs.corner, part).toEqual([r4(2 * turn - Math.SQRT1_2), r4(2 * turn - Math.SQRT1_2)]);
                expect(theirs.rise, part).toBe(r4(H / 5));
                expect(theirs.slant, part).toBe(r4(0.8 * H + 2));
                expect([theirs.taperDeg, theirs.endDeg], part).toEqual([10, 35]);
                expect(s.side.turn).toBe(turn);
            }
        });

        it('cover wrap turn-ins and corner cuts, measured on the reference, are ours', () => {
            const theirs = coverWrapMeasures(reference.pieces[2]);
            expect(coverWrapMeasures(drawn(ours(result, 'lid')))).toEqual(theirs);
            expect(theirs.turnIn).toEqual({ left: 20, right: 20, top: 20, bottom: 20 });
            expect(theirs.edge).toEqual({ left: 2, right: 2, top: 2, bottom: 2 });
            expect(theirs.corners).toEqual([[36, 36], [36, 36], [36, 36], [36, 36]]);
        });

        it('boards and lining, measured on the reference, are ours', () => {
            const size = (i: number) => {
                const pts = reference.pieces[i].cut.flat();
                return [r4(Math.max(...pts.map((p) => p.x))), r4(Math.max(...pts.map((p) => p.y)))];
            };
            // Squares H − 3, walls H × W, the cover's board, and its lining a board's thickness smaller all round.
            for (const i of [5, 6, 8, 9]) expect(size(i)).toEqual([H - 3, H - 3]);
            for (const i of [7, 10]) expect(size(i)).toEqual([H, W]);
            expect(size(4)).toEqual([L + 5.5, 2 * W + 3 * H + 27.5]);
            expect(size(3)).toEqual([L + 1.5, 2 * W + 3 * H + 23.5]);
            DXF_ORDER.forEach((part, i) => expect(ours(result, part).size, part).toEqual(size(i)));
        });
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

type Entry = { t: number; label: string; inputs: number[]; pieces: { w: number; h: number }[]; inner: number[]; outer: number[]; svgs: string[] };
const ENTRIES = Object.values(drawings.entries as Record<string, Entry>);
type Reading = { inner: number[]; outer: number[]; pieces: { piece: string; cut: number[]; creaseCoords: number[] }[] };
const READINGS = Object.entries(info.thickness as Record<string, Reading>).map(([t, reading]) => [Number(t), reading] as const).sort((a, b) => a[0] - b[0]);
const atBoard = (t: number) => generateDieline({ ...box(), ...withBoard(box(), t, 'manufacture') });

describe('flip top luxury rigid box vs Pacdora 360130: every board thickness', { timeout: 120_000 }, () => {
    it('has the eleven pieces in Pacdora\'s order, each named as there', () => {
        const result = generateDieline(box());
        expect(result.parts).toEqual(PARTS);
        expect(result.parts).toHaveLength(11);
        expect(result.sheetLabels?.map((l) => l.text)).toEqual(drawings.pieceNames);
        expect(info.thickness['2'].pieces.map((p) => p.piece)).toEqual(drawings.pieceNames);
        expect(new Set(result.panels.map((p) => p.part))).toEqual(new Set(PARTS));
        // Seven boards to cut: four squares, two walls and the cover.
        expect(result.chipboard?.map((c) => [c.part, c.width, c.height, c.quantity])).toEqual([
            ['left-a-board', 97, 97, 1], ['left-b-board', 97, 97, 1], ['right-a-board', 97, 97, 1], ['right-b-board', 97, 97, 1],
            ['left-board', 100, 200, 1], ['right-board', 100, 200, 1], ['lid-board', 259.5, 727.5, 1],
        ]);
    });

    it('reads the drawings at 2, 1, 3, 0.5 and 5 mm, at the default size', () => {
        expect(ENTRIES.map((e) => e.t)).toEqual([2, 1, 3, 0.5, 5]);
        for (const entry of ENTRIES) {
            expect(entry.label).toBe('Manufacture dimensions');
            expect(entry.inputs.slice(0, 4)).toEqual([254, 200, 100, entry.t]);
            expect(entry.svgs).toHaveLength(11);
        }
    });

    describe.each(ENTRIES.map((entry) => [entry.t, entry] as const))('%s mm board, drawn by Pacdora', (t, entry) => {
        const result = atBoard(t);
        it.each(PARTS.map((part, i) => [part, i] as const))('%s: cut, crease and bleed lines within 0.02 mm', (part, i) => {
            const theirs = pacdoraDrawing(entry.svgs[i]);
            const own = ours(result, part);
            expect(own.size).toEqual([entry.pieces[i].w, entry.pieces[i].h]);
            expect(theirs.cut.length).toBeGreaterThan(0);
            expect(gap(theirs.cut, own.cut), 'cut').toBeLessThanOrEqual(TOLERANCE);
            expect(gap(theirs.crease, own.crease), 'crease').toBeLessThanOrEqual(TOLERANCE);
            expect(gap(theirs.bleed, own.bleed), 'bleed').toBeLessThanOrEqual(TOLERANCE);
            // Boards carry no bleed; only the cover's board and the papers are creased.
            expect(theirs.bleed.length > 0).toBe(!part.endsWith('-board'));
            expect(theirs.crease.length > 0).toBe(!part.endsWith('-board') || part === 'lid-board');
        });

        it('wrap turn-ins and corner cuts, measured on Pacdora\'s drawing, are ours', () => {
            const side = sideWrapMeasures(pacdoraDrawing(entry.svgs[3]));
            expect(sideWrapMeasures(drawn(ours(result, 'left')))).toEqual(side);
            expect(sideWrapMeasures(pacdoraDrawing(entry.svgs[7]))).toEqual(side);
            expect(side.turnIn).toEqual({ left: 20, right: 20, top: 20, bottom: 20 });
            expect(side.corner).toEqual([r4(40 - Math.SQRT1_2), r4(40 - Math.SQRT1_2)]);
            expect([side.rise, side.slant, side.taperDeg, side.endDeg]).toEqual([20, 80 + t, 10, 35]);
            const cover = coverWrapMeasures(pacdoraDrawing(entry.svgs[9]));
            expect(coverWrapMeasures(drawn(ours(result, 'lid')))).toEqual(cover);
            expect(cover.turnIn).toEqual({ left: 20, right: 20, top: 20, bottom: 20 });
            expect(cover.edge).toEqual({ left: t, right: t, top: t, bottom: t });
            expect(cover.corners).toEqual(Array(4).fill([40 - 2 * t, 40 - 2 * t]));
        });
    });

    describe.each(READINGS)('%s mm board, Pacdora\'s Info panel', (t, reading) => {
        const result = atBoard(t);
        it('inner and outer size as Pacdora shows them', () => {
            const { inner, knife, outer } = result.sizes!;
            expect([inner.length, inner.width, inner.depth]).toEqual(reading.inner);
            expect([outer.length, outer.width, outer.depth]).toEqual(reading.outer);
            expect(knife).toEqual({ length: 254, width: 200, depth: 100 });
        });

        it.each(PARTS.map((part, i) => [part, i] as const))('%s: its size and every crease', (part, i) => {
            const own = ours(result, part);
            expect(reading.pieces[i].piece).toBe(drawings.pieceNames[i]);
            expect(own.size).toEqual(reading.pieces[i].cut);
            const coords = [...new Set(own.crease.flat().flatMap((p) => [r2(p.x), r2(p.y)]))].sort((a, b) => a - b);
            expect(coords).toEqual(reading.pieces[i].creaseCoords);
        });
    });

    it('1.5 mm is the check thickness: it is in the Info readings and in none of the drawings', () => {
        expect(READINGS.map(([t]) => t)).toEqual([0.5, 1, 1.5, 2, 3, 5]);
        expect(ENTRIES.map((e) => e.t)).not.toContain(1.5);
        const s = flipTopLuxurySizes({ ...box(), ...withBoard(box(), 1.5, 'manufacture') });
        expect([s.square, s.cover.width, s.cover.height, s.side.width, s.side.height]).toEqual([97.5, 258.5, 722.5, 243, 449]);
    });

    it('takes boards from 0.5 to 5 mm, as Pacdora does', () => {
        expect(info.thicknessRange).toEqual([0.5, 5]);
        expect(info.defaultThickness).toBe(2);
        expect(thicknessRange(box(), 'wrap-paper')).toEqual({ min: 0.5, max: 5, fixed: false });
        for (const t of info.thicknessRange) {
            const params = { ...box(), ...withBoard(box(), t, 'manufacture') };
            expect(validateParams(params)).toEqual([]);
            expect(generateDieline(params).panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
        }
    });
});

describe('flip top luxury rigid box in the editor', { timeout: 60_000 }, () => {
    const result = generateDieline(box());

    it('opens on 2 mm board under wrap paper, in manufacture size', () => {
        expect(info.input).toEqual([254, 200, 100]);
        expect(info.mode).toBe('manufacture');
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), SLUG)?.material).toBe('wrap-paper');
    });

    it('writes the three sizes Pacdora writes: 200 on the left wall board, 100 on the right one, 254 across the cover board', () => {
        // The canvas labels follow the Details values in the page's number fields.
        expect(ENTRIES[0].inputs.slice(4)).toEqual([200, 100, 254]);
        expect(hasOverallSize(box())).toBe(false);
        const panel = (id: string) => {
            const pts = result.panels.find((p) => p.id === id)!.polygon;
            return { x: Math.min(...pts.map((p) => p.x)), y: Math.min(...pts.map((p) => p.y)), w: Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)), h: Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y)) };
        };
        const dims = pickBasicDimensions(result, 'outside', box());
        expect(dims.map((d) => [d.valueMm, d.orientation])).toEqual([[200, 'vertical'], [100, 'horizontal'], [254, 'horizontal']]);
        const [left, right, bottom] = [panel('left-board'), panel('right-board'), panel('lid-board-bottom')];
        // As on Pacdora's canvas: a quarter across the left board, three quarters down the right one and down the cover's bottom.
        expect([dims[0].x1 - left.x, dims[0].y1 - left.y, dims[0].y2 - left.y].map(r4)).toEqual([25, 0, 200]);
        expect([dims[1].x1 - right.x, dims[1].x2 - right.x, dims[1].y1 - right.y].map(r4)).toEqual([0, 100, 150]);
        expect([dims[2].x1 - bottom.x, dims[2].x2 - bottom.x, dims[2].y1 - bottom.y + 419].map(r4)).toEqual([2.75, 256.75, 573.125]);
        expect(pickBasicDimensions(result, 'inside', box()).map((d) => d.valueMm)).toEqual([200, 100, 254]);
    });

    it.each(ENTRIES.map((entry) => [entry.t, entry] as const))('%s mm board: each size label reads as on Pacdora\'s canvas, and its arrow is where Pacdora\'s is', (t, entry) => {
        const params = { ...box(), ...withBoard(box(), t, 'manufacture') };
        const sheet = generateDieline(params);
        const dims = pickBasicDimensions(sheet, 'outside', params);
        expect(dims).toHaveLength(3);
        // Pacdora's arrow on a piece: its label, the line's two ends, and where the line lies across (its heads are wider).
        const theirs = entry.svgs.map((svg) => {
            const at = svg.indexOf('knife-size-arrows');
            // Every piece has the group; it is empty where Pacdora writes no size.
            const drawn = at < 0 ? null : /<path[^>]*\sd="([^"]*)"/.exec(svg.slice(at));
            if (!drawn) return null;
            const d = drawn[1];
            expect(d).toMatch(/^[\sML\d.,e-]*$/);
            const text = /<text[^>]*>([\s\S]*?)<\/text>/.exec(svg.slice(at))![1].replace(/<[^>]+>/g, '').trim();
            const values = (d.match(/-?\d+\.?\d*(?:e-?\d+)?/g) ?? []).map(Number);
            const xs = values.filter((_, i) => i % 2 === 0), ys = values.filter((_, i) => i % 2 === 1);
            const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
            return x1 - x0 > y1 - y0 ? { text, way: 'horizontal', from: r2(x0), to: r2(x1), at: r2((y0 + y1) / 2) } : { text, way: 'vertical', from: r2(y0), to: r2(y1), at: r2((x0 + x1) / 2) };
        });
        // Only the two wall boards and the cover's board carry one.
        expect(theirs.map((arrow, i) => (arrow ? PARTS[i] : null)).filter(Boolean)).toEqual(['left-board', 'right-board', 'lid-board']);
        (['left-board', 'right-board', 'lid-board'] as const).forEach((part, i) => {
            const pts = sheet.panels.filter((q) => q.part === part).flatMap((q) => q.polygon);
            const [x, y] = [Math.min(...pts.map((q) => q.x)), Math.min(...pts.map((q) => q.y))];
            const dim = dims[i];
            const own = dim.orientation === 'horizontal'
                ? { text: formatDimension(dim.valueMm, 'mm'), way: 'horizontal', from: r2(dim.x1 - x), to: r2(dim.x2 - x), at: r2(dim.y1 - y) }
                : { text: formatDimension(dim.valueMm, 'mm'), way: 'vertical', from: r2(dim.y1 - y), to: r2(dim.y2 - y), at: r2(dim.x1 - x) };
            expect(own, part).toEqual(theirs[PARTS.indexOf(part)]);
        });
        expect(theirs.filter(Boolean).map((arrow) => arrow!.text)).toEqual(['200 mm', '100 mm', '254 mm']);
    });

    it('writes sheet sizes to the hundredth', () => {
        expect(formatSheetStatSize(SLUG, { width: 259.5, height: 727.5 })).toBe('259.5 × 727.5');
        expect(formatSheetStatSize(SLUG, { width: 97.75, height: 97.75 })).toBe('97.75 × 97.75');
    });

    it('shows on the whole sheet the same lines as on each piece', () => {
        const all = { cut: linesOf([result.cutPath]), crease: linesOf(result.creasePaths), bleed: linesOf([result.bleedPath]) };
        for (const part of PARTS) {
            const pts = result.panels.filter((p) => p.part === part).flatMap((p) => p.polygon);
            const [dx, dy] = [Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y))];
            const own = ours(result, part);
            const moved = (lines: Line[]) => lines.map(([a, b]): Line => [{ x: a.x + dx, y: a.y + dy }, { x: b.x + dx, y: b.y + dy }]);
            for (const layer of ['cut', 'crease', 'bleed'] as const) expect(own[layer].length ? furthest(moved(own[layer]), all[layer]) : 0, `${part} ${layer}`).toBeLessThan(0.001);
        }
        expect(result.dxfBleed).toBe(true);
        expect(result.combinedSheet).toBe(true);
    });
});

describe('flip top luxury rigid box in 3D (its stages compared with Pacdora\'s by eye)', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const bounds = (p: number) => Object.fromEntries(buildAssembly('rigid-flip-top-luxury', result, p, 2).map((piece) => [piece.key, pieceWorldBounds(piece)]));

    it('folds every piece without a panel passing through another', () => {
        expect(summariseClashes(clashesAt(result.panels, 1))).toEqual([]);
    });

    it('stands the two side walls inside the cover, on its bottom board', () => {
        const pieces = buildAssembly('rigid-flip-top-luxury', result, 1, 2);
        expect(pieces.map((p) => p.key).sort()).toEqual(['left', 'lid', 'right']);
        expect(pieces.every((p) => [...p.position, p.orientation.x, p.orientation.y, p.orientation.z, p.orientation.w].every(Number.isFinite))).toBe(true);
        const { lid, left, right } = bounds(1);
        const size = (b: typeof lid) => [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map(r2);
        // Shut, the cover is its board's width, the back and the flap high, and the top deep with the flap in front of the front wall.
        expect(size(lid)).toEqual([259.5, 105.5, 208]);
        // A wall is its board (100 high, 204 with the wrap's two edges) and its squares, folded in along the front and the back.
        for (const wall of [left, right]) {
            expect([size(wall)[1], size(wall)[2]]).toEqual([100, 204]);
            expect(wall.min.y).toBeGreaterThanOrEqual(lid.min.y - 0.001);
            expect(wall.max.y).toBeLessThan(lid.max.y - 2);
            expect(wall.min.z).toBeGreaterThan(lid.min.z + 0.5);
            expect(wall.max.z).toBeLessThan(lid.max.z - 0.5);
            expect(wall.min.x).toBeGreaterThan(lid.min.x);
            expect(wall.max.x).toBeLessThan(lid.max.x);
        }
        // The walls are L apart outside, and their squares do not reach each other.
        expect(r2(Math.max(left.max.x, right.max.x) - Math.min(left.min.x, right.min.x))).toBe(254);
        expect(Math.max(left.min.x, right.min.x)).toBeGreaterThan(Math.min(left.max.x, right.max.x));
    });

    it('opens evenly with the slider to upright, its flap straightening with it, as seen on Pacdora (28 December 2026)', () => {
        // Pacdora from the side: the top at 45 degrees half way with its flap half straightened, upright in line with the back when open.
        for (const p of [0, 0.25, 0.5, 0.75, 1]) {
            const panels = buildAssembly('rigid-flip-top-luxury', result, p, 2).find((piece) => piece.key === 'lid')!.result.panels;
            const angle = (id: string) => panels.find((panel) => panel.id === id)!.foldAngle;
            expect([angle('lid-top'), angle('lid-flap')], `at ${p}`).toEqual([90 * p, 90 * p]);
        }
    });

    it('opens the top with its flap; the walls and the rest of the cover stay', () => {
        const [shut, half, open] = [bounds(1), bounds(0.5), bounds(0)];
        expect(open.lid.max.y).toBeGreaterThan(shut.lid.max.y + 50);
        expect(half.lid.max.y).toBeGreaterThan(shut.lid.max.y);
        for (const key of ['left', 'right']) {
            expect(open[key].min.toArray().map(r2)).toEqual(shut[key].min.toArray().map(r2));
            expect(open[key].max.toArray().map(r2)).toEqual(shut[key].max.toArray().map(r2));
        }
    });
});
