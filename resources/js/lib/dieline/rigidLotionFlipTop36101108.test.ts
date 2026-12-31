import { describe, expect, it } from 'vitest';
import lines from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-lines.json';
import inches from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-inches.json';
import limits from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-mode-limits.json';
import modes from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-modes.json';
import raw from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-raw.json';
import edges from '@/fixtures/dielines/print-edges/flip-top-body-lotion-box-36101108.json';
import sweep from '@/fixtures/dielines/sweeps/flip-top-body-lotion-box-36101108.json';
import type { BoxParams, DesignPartKey, DielineResult, Pt } from '@/types/design';
import { rigidBoardRange } from './boardRange';
import { bounds } from './geometry';
import { formDimensionMax, formDimensionMin, generateDieline, shownDimensionMax, shownDimensionMin, validateParams } from './index';
import { manufactureSize, type SizeMode } from './sizeMode';
import { pathLines, type Line } from './pacdoraReading';
import { pacdoraFormSize } from './size';
import { LOTION_FLIP_TOP_36101108_PARTS, generateRigidLotionFlipTop36101108, lotionFlipTop36101108Reliefs, lotionFlipTop36101108Sizes } from './styles/rigidLotionFlipTop36101108';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 36101108, "Flip top body lotion box dieline": Manufacture 184 x 104 x 42.15 mm in 2 mm board, six loose pieces.
 * The numbers of the fixtures were read on Pacdora's own drawing on 30 and 31 December 2026; none is ours.
 */
const box = ([length, width, depth, thickness]: number[]): BoxParams => ({ ...sweep.base, unit: 'mm', length, width, depth, thickness } as BoxParams);
const PARTS = [...LOTION_FLIP_TOP_36101108_PARTS] as DesignPartKey[];
const total = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const boxOf = (points: Pt[]) => bounds([points]);
const label = ([l, w, h, t]: number[]) => `${l} x ${w} x ${h} in ${t} mm`;
/** Where each line and round of a path ends. */
const corners = (path: string): Pt[] => [...path.matchAll(/[MLA]\s*([^MLAZ]+)/g)].map(([, numbers]) => { const [x, y] = numbers.trim().split(/[\s,]+/).map(Number).slice(-2); return { x, y }; });
const wrapRings = (size: number[]) => svgPathToPolylines(generateRigidLotionFlipTop36101108(box(size)).partPaths!.base!.bleedPath, { precise: true, arcSegments: 128 }).length;

/** Each piece's size and its cut and crease lengths, as the page's own drawing has them. */
const sizedAsPacdora = (result: DielineResult, pieces: number[][]) => {
    PARTS.forEach((part, i) => {
        const own = result.partPaths![part]!, cut = pathLines([own.cutPath]), size = boxOf(cut.flat());
        const [w, h, cutLength, creaseLength] = pieces[i];
        expect(Math.abs(size.width - w), `${part} width`).toBeLessThanOrEqual(0.02);
        expect(Math.abs(size.height - h), `${part} height`).toBeLessThanOrEqual(0.02);
        expect(Math.abs(total(cut) - cutLength), `${part} cut`).toBeLessThanOrEqual(0.15);
        expect(Math.abs(total(pathLines(own.creasePaths)) - creaseLength), `${part} creases`).toBeLessThanOrEqual(0.1);
    });
};
const ringArea = (ring: Pt[]) => Math.abs(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + (p.x * q.y - p.y * q.x) / 2; }, 0));
/**
 * The area as the page's lines were summed up: over 3000 points a line, from the corner after the top edge's right end and
 * clockwise, as Pacdora starts it. On a line of 40 m the points lie 13 mm apart and cut every corner, up to 150 mm2 in all.
 */
const POINTS_READ = 3000;
const areaAsRead = (ring: Pt[]) => {
    const line = ring.filter((p, i) => Math.hypot(p.x - ring[(i + 1) % ring.length].x, p.y - ring[(i + 1) % ring.length].y) > 1e-9);
    if (line.reduce((s, p, i) => { const q = line[(i + 1) % line.length]; return s + p.x * q.y - p.y * q.x; }, 0) < 0) line.reverse();
    const top = Math.min(...line.map((p) => p.y)), end = line.reduce((best, p, i) => (p.y < top + 1e-6 && (best < 0 || p.x > line[best].x) ? i : best), -1);
    const run = Array.from({ length: line.length + 1 }, (_, i) => line[(end + 1 + i) % line.length]), at = [0];
    for (let i = 1; i < run.length; i++) at.push(at[i - 1] + Math.hypot(run[i].x - run[i - 1].x, run[i].y - run[i - 1].y));
    let k = 1;
    return ringArea(Array.from({ length: POINTS_READ }, (_, i) => {
        const s = (at.at(-1)! * i) / POINTS_READ;
        while (at[k] < s) k++;
        const u = (s - at[k - 1]) / (at[k] - at[k - 1]);
        return { x: run[k - 1].x + (run[k].x - run[k - 1].x) * u, y: run[k - 1].y + (run[k].y - run[k - 1].y) * u };
    }));
};
/** Each paper's print edge: its box, length and area. */
const printedAsPacdora = (result: DielineResult, bleed: (number[] | null)[], unlike: number[] = [], areaOf = ringArea) => {
    PARTS.forEach((part, i) => {
        if (unlike.includes(i)) return;
        const own = result.partPaths![part]!, theirs = bleed[i];
        if (!theirs) return expect(own.bleedPath, part).toBe('');
        const rings = svgPathToPolylines(own.bleedPath, { precise: true, arcSegments: 128 }).map(({ pts }) => pts);
        const cut = boxOf(pathLines([own.cutPath]).flat()), at = boxOf(rings.flat());
        const ours = [at.minX - cut.minX, at.minY - cut.minY, at.maxX - cut.minX, at.maxY - cut.minY];
        ours.forEach((v, k) => expect(Math.abs(v - theirs[k]), `${part} side ${k}`).toBeLessThanOrEqual(0.03));
        const sum = (of: (p: Pt, q: Pt) => number) => rings.map((ring) => Math.abs(ring.reduce((s, p, k) => s + of(p, ring[(k + 1) % ring.length]), 0))).reduce((a, b) => a + b, 0);
        expect(Math.abs(sum((p, q) => Math.hypot(q.x - p.x, q.y - p.y)) - theirs[4]), `${part} bleed length`).toBeLessThanOrEqual(0.15);
        expect(Math.abs(rings.reduce((all, ring) => all + areaOf(ring), 0) - theirs[5]), `${part} bleed area`).toBeLessThanOrEqual(1 + 0.0005 * theirs[4]);
    });
};
/** Every corner of a piece's cut and the place of every crease, both ways. */
const linedAsPacdora = (own: { cutPath: string; creasePaths: string[] }, row: { cut: string; down: number[]; across: number[] }) => {
    const [ours, theirs] = [pathLines([own.cutPath]), pathLines([row.cut])];
    const [at, to] = [boxOf(ours.flat()), boxOf(theirs.flat())];
    const off = (p: Pt, set: Line[], x: number, y: number) => Math.min(...set.map(([a, b]) => {
        const [dx, dy, px, py] = [b.x - a.x, b.y - a.y, p.x + x - a.x, p.y + y - a.y];
        const along = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(px - along * dx, py - along * dy);
    }));
    const [x, y] = [at.minX - to.minX, at.minY - to.minY];
    // The corners only: a half round whose ends are rounded to 0.01 no longer has its own middle.
    expect(corners(row.cut).filter((p) => off(p, ours, x, y) > 0.03)).toEqual([]);
    expect(corners(own.cutPath).filter((p) => off(p, theirs, -x, -y) > 0.03)).toEqual([]);
    const creases = pathLines(own.creasePaths);
    const places = (values: number[]) => [...new Set(values.map((v) => Math.round(v * 100) / 100))].sort((a, b) => a - b);
    const [down, across] = [
        places(creases.filter(([a, b]) => Math.abs(a.x - b.x) < 1e-6).map(([a]) => a.x - x)),
        places(creases.filter(([a, b]) => Math.abs(a.y - b.y) < 1e-6).map(([a]) => a.y - y)),
    ];
    const unlike = (a: number[], b: number[]) => a.filter((v) => !b.some((w) => Math.abs(v - w) <= 0.03));
    expect([unlike(row.down, down), unlike(down, row.down), unlike(row.across, across), unlike(across, row.across)]).toEqual([[], [], [], []]);
};

describe('flip top body lotion box, Pacdora 36101108', () => {
    it('has its six pieces in the page\'s order', () => {
        expect(sweep.parts).toEqual(PARTS);
        expect(generateRigidLotionFlipTop36101108(box([184, 104, 42.15, 2])).parts).toEqual(PARTS);
        expect(sweep.sets[0].rows.length).toBeGreaterThan(80);
    });

    it.each(sweep.sets[0].rows.map((row) => [label(row.input), row] as const))('cuts and creases %s as Pacdora', (_name, row) => {
        sizedAsPacdora(generateRigidLotionFlipTop36101108(box(row.input)), row.pieces);
    });

    it.each(edges.sets[0].rows.map((row) => [label(row.input), row] as const))('prints past the cut of %s as Pacdora', (_name, row) => {
        printedAsPacdora(generateRigidLotionFlipTop36101108(box(row.input)), row.bleed);
    });

    it.each(edges.summed.map((row) => [label(row.input), row] as const))('prints past the cut of %s as Pacdora, its area summed as the page was', (_name, row) => {
        printedAsPacdora(generateRigidLotionFlipTop36101108(box(row.input)), row.bleed, [], areaAsRead);
    });

    // The sums above cannot see a mark in the wrong place; the lines themselves can.
    it.each(lines.rows.map((row) => [`${label(row.input)}, ${PARTS[row.piece]}`, row] as const))('draws the lines of %s where Pacdora does', (_name, row) => {
        linedAsPacdora(generateRigidLotionFlipTop36101108(box(row.input)).partPaths![PARTS[row.piece]]!, row);
    });

    // The point that Pacdora keeps or leaves out, 0.1 mm in from the back wall's right end: all that ours has otherwise (see the document).
    it.each(raw.rows.map((row) => [label(row.input), row] as const))('prints round the tray of %s as Pacdora, corner by corner, but for that one point', (_name, row) => {
        const wrap = generateRigidLotionFlipTop36101108(box(row.input)).partPaths!.base!, theirs = corners(row.bleed).map((p) => ({ x: p.x + row.bleedAt[0], y: p.y + row.bleedAt[1] }));
        const lines = pathLines([wrap.bleedPath]), own = pathLines([row.bleed]).map(([a, b]) => [a, b].map((p) => ({ x: p.x + row.bleedAt[0], y: p.y + row.bleedAt[1] })) as Line);
        const away = (p: Pt, set: Line[]) => Math.min(...set.map(([a, b]) => { const [x, y] = [b.x - a.x, b.y - a.y], u = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1))); return Math.hypot(p.x - a.x - u * x, p.y - a.y - u * y); }));
        const off = [...theirs.map((p) => ({ p, d: away(p, lines) })), ...corners(wrap.bleedPath).map((p) => ({ p, d: away(p, own) }))].filter(({ d }) => d > 0.01);
        const { width } = boxOf(theirs), end = (width - row.input[0] - 0.7) / 2 + row.input[0] + 0.7;
        for (const { p, d } of off) expect([d < 0.11, Math.abs(p.x - end) < 6, p.y < row.input[2] + 6], `${p.x}, ${p.y}: ${d}`).toEqual([true, true, true]);
    });

    it.each(modes.modes.map((row) => [`${label(row.typed)}, ${row.mode}`, row] as const))('draws %s dimensions typed as the manufacture size Pacdora makes of them', (_name, row) => {
        const { manufacture, inner, outer } = row.info, [length, width, depth, t] = row.typed;
        expect(row.mode === 'inner' ? inner : outer).toEqual([length, width, depth]);
        const typed = { ...box(row.typed), sizeMode: row.mode as 'inner' | 'outer' }, params = { ...typed, ...manufactureSize(typed, { length, width, depth }) };
        expect([params.length, params.width, params.depth]).toEqual(manufacture.map((v) => expect.closeTo(v, 6)));
        expect(rigidBoardRange(params)!.max).toBeGreaterThanOrEqual(t);
        const result = generateRigidLotionFlipTop36101108(params);
        sizedAsPacdora(result, row.pieces);
        // The tray's wrap in 3 mm inside: one point at one corner, see the document.
        printedAsPacdora(result, row.bleed, row.unlike);
    });

    it.each(limits.rows.map((row) => [`${row.shown.join(' x ')} ${row.mode}, ${row.board} mm`, row] as const))('draws %s and offers its boards as Pacdora, held to the least and the most', (_name, row) => {
        const start = { ...box([...row.shown, row.board]), sizeMode: row.mode as SizeMode }, [length, width, depth] = (['length', 'width', 'depth'] as const).map((side, i) =>
            Math.max(shownDimensionMin(start, side), Math.min(shownDimensionMax(start, side) ?? Infinity, row.shown[i])));
        // The board goes by the width typed, the drawing by one and a half times the box's length at most (`showing` in sizeMode.ts).
        const typed = { ...start, ...manufactureSize(start, { length, width, depth }) }, params = { ...typed, ...pacdoraFormSize(typed) }, result = generateDieline(params);
        expect(rigidBoardRange(typed)!.max).toBe(row.top);
        expect(validateParams(params)).toEqual([]);
        sizedAsPacdora(result, row.pieces);
        PARTS.forEach((part, i) => {
            const theirs = row.bleed[i], { bleedPath } = result.partPaths![part]!;
            if (!theirs) return expect(bleedPath, part).toBe('');
            const print = pathLines([bleedPath]), { width: w, height: h } = boxOf(print.flat());
            [w, h, total(print)].forEach((v, k) => expect(Math.abs(v - theirs[k]), `${part} bleed ${k}: ${v} for ${theirs[k]}`).toBeLessThanOrEqual([0.03, 0.03, 0.15][k]));
        });
    });

    const inInches = ([length, width, depth, thickness]: number[]) => ({ ...box([]), unit: 'in', length, width, depth, thickness, rigid: { boardThickness: thickness, turnIn: 20 / 25.4 } }) as BoxParams;
    /** The drawing of a size typed in inches: the pieces in mm, and each print edge's box and length. */
    const drawnFromInches = (params: BoxParams, row: { pieces: number[][]; bleed: (number[] | null)[] }) => {
        const result = generateRigidLotionFlipTop36101108(params);
        sizedAsPacdora(result, row.pieces);
        PARTS.forEach((part, i) => {
            const theirs = row.bleed[i], { bleedPath } = result.partPaths![part]!;
            if (!theirs) return expect(bleedPath, part).toBe('');
            const print = pathLines([bleedPath]), { width, height } = boxOf(print.flat());
            [width, height, total(print)].forEach((v, k) => expect(Math.abs(v - theirs[k]), `${part} bleed ${k}`).toBeLessThanOrEqual([0.03, 0.03, 0.15][k]));
        });
    };
    it.each(inches.rows.map((row) => [row.typed.join(' x '), row] as const))('draws %s in as Pacdora', (_name, row) => drawnFromInches(inInches(row.typed), row));

    it('draws an Inner size typed in inches as Pacdora, and its Info in inches', () => {
        const size = ([length, width, depth]: number[]) => ({ length, width, depth });
        const said = (params: BoxParams) => { const { inner, outer, knife } = generateRigidLotionFlipTop36101108(params).sizes!; return [knife, inner, outer].map((s) => [s.length, s.width, s.depth].map((v) => Number((v / 25.4).toFixed(4)))); };
        const typed = { ...inInches(inches.inner.typed), sizeMode: 'inner' as const }, params = { ...typed, ...manufactureSize(typed, size(inches.inner.typed)) };
        drawnFromInches(params, inches.inner);
        for (const [box, info] of [[params, inches.inner.info], [inInches(inches.info[0].typed), inches.info[0]]] as const) expect(said(box)).toEqual([info.manufacture, info.inner, info.outer]);
    });

    it('has one magnet, two over 100 mm long and three from 160', () => {
        const magnets = (length: number) => lotionFlipTop36101108Sizes(box([length, 60, 40, 2])).magnets;
        expect(magnets(100)).toEqual([50]);
        expect(magnets(101)).toEqual([27.5, 73.5]);
        expect(magnets(159)).toEqual([27.5, 131.5]);
        expect(magnets(160)).toEqual([27.5, 80, 132.5]);
    });

    it('cuts the tray\'s wrap in two over 100 mm high, while the length and twice the width stay under 640', () => {
        expect([[184, 104, 100, 2], [184, 104, 100.5, 2], [184, 104, 160, 2]].map(wrapRings)).toEqual([1, 2, 2]);
        expect([[184, 227.5, 120, 2], [184, 228, 120, 2]].map(wrapRings)).toEqual([2, 1]);
    });

    it('takes the strip over a board\'s edge to the nearest tenth', () => {
        const edge = (t: number) => lotionFlipTop36101108Reliefs(t).edge;
        expect([0.5, 0.63, 2, 5].map(edge)).toEqual([0.9, 1, 2.4, 5.4]);
        // Every board ending in a half tenth was read: up to the next tenth, but for these six.
        const halves = Array.from({ length: 45 }, (_, i) => (55 + 10 * i) / 100);
        expect(halves.filter((t) => edge(t) < t + 0.4)).toEqual([0.85, 1.15, 1.65, 2.15, 2.65, 3.15]);
    });

    it('draws a width over one and a half times the length as that, as Pacdora does', () => {
        expect(pacdoraFormSize(box([60, 104, 42.15, 2]))).toEqual({ width: 90 });
        expect(pacdoraFormSize(box([184, 276, 42.15, 2]))).toEqual({});
    });

    it('is at most 2000 mm and two boards wide when typed, and stays that wide on a thinner board, as on Pacdora', () => {
        expect([2, 4].map((t) => formDimensionMax(box([2000, 2000, 500, t]), 'width'))).toEqual([2004, 2008]);
        expect(validateParams(box([2000, 2008, 2000, 1]))).toEqual([]);
        expect(validateParams(box([2000, 2011, 2000, 1]))).not.toEqual([]);
    });

    it('goes no smaller than Pacdora draws, and draws its smallest box', () => {
        const smallest = box([50, 50, 25, 0.5]);
        expect((['length', 'width', 'depth'] as const).map((key) => formDimensionMin(smallest, key))).toEqual([50, 50, 25]);
        expect(validateParams(smallest)).toEqual([]);
        expect(generateDieline(smallest).cutPath).not.toMatch(/NaN|Infinity/);
    });
});
