import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import more from '@/fixtures/dielines/book-box-with-handle-361030-modes-and-inches.json';
import lines from '@/fixtures/dielines/book-box-with-handle-361030-lines.json';
import edges from '@/fixtures/dielines/print-edges/book-box-with-handle-361030.json';
import sweep from '@/fixtures/dielines/sweeps/book-box-with-handle-361030.json';
import type { BoxParams, DesignPartKey, DielineResult, Pt } from '@/types/design';
import { rigidBoardRange } from './boardRange';
import { bounds, measuredDimensionValue } from './geometry';
import { formDimensionMin, generateDieline, validateParams } from './index';
import { manufactureSize } from './sizeMode';
import { pathLines, type Line } from './pacdoraReading';
import { BOOK_HANDLE_361030_PARTS, bookHandle361030Reliefs, bookHandle361030Sizes, generateRigidBookHandle361030 } from './styles/rigidBookHandle361030';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 361030, "Book box with handle dieline": Manufacture 184 x 104 x 42 mm in 2 mm board, ten loose pieces.
 * The numbers of both fixtures were read on Pacdora's own drawing on 30 December 2026; none is ours.
 */
const box = ([length, width, depth, thickness]: number[]): BoxParams => ({ ...sweep.base, unit: 'mm', length, width, depth, thickness } as BoxParams);
const PARTS = [...BOOK_HANDLE_361030_PARTS] as DesignPartKey[];
const total = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const boxOf = (points: Pt[]) => bounds([points]);
const label = ([l, w, h, t]: number[]) => `${l} x ${w} x ${h} in ${t} mm`;
/** Where each line and round of a path ends. */
const corners = (path: string): Pt[] => [...path.matchAll(/[MLA]\s*([^MLAZ]+)/g)].map(([, numbers]) => { const [x, y] = numbers.trim().split(/[\s,]+/).map(Number).slice(-2); return { x, y }; });
const wrapRings = (size: number[]) => svgPathToPolylines(generateRigidBookHandle361030(box(size)).partPaths!.base!.bleedPath, { precise: true, arcSegments: 128 }).length;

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
/** Each paper's print edge: its box, length and area. */
const printedAsPacdora = (result: DielineResult, bleed: (number[] | null)[]) => {
    PARTS.forEach((part, i) => {
        const own = result.partPaths![part]!, theirs = bleed[i];
        if (!theirs) return expect(own.bleedPath, part).toBe('');
        const rings = svgPathToPolylines(own.bleedPath, { precise: true, arcSegments: 128 }).map(({ pts }) => pts);
        const cut = boxOf(pathLines([own.cutPath]).flat()), at = boxOf(rings.flat());
        const ours = [at.minX - cut.minX, at.minY - cut.minY, at.maxX - cut.minX, at.maxY - cut.minY];
        ours.forEach((v, k) => expect(Math.abs(v - theirs[k]), `${part} side ${k}`).toBeLessThanOrEqual(0.03));
        const sum = (of: (p: Pt, q: Pt) => number) => rings.map((ring) => Math.abs(ring.reduce((s, p, k) => s + of(p, ring[(k + 1) % ring.length]), 0))).reduce((a, b) => a + b, 0);
        expect(Math.abs(sum((p, q) => Math.hypot(q.x - p.x, q.y - p.y)) - theirs[4]), `${part} bleed length`).toBeLessThanOrEqual(0.15);
        expect(Math.abs(sum((p, q) => (p.x * q.y - p.y * q.x) / 2) - theirs[5]), `${part} bleed area`).toBeLessThanOrEqual(1 + 0.0005 * theirs[4]);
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

describe('book box with handle, Pacdora 361030', () => {
    it('has its ten pieces in the page\'s order', () => {
        expect(sweep.parts).toEqual(PARTS);
        expect(generateRigidBookHandle361030(box([184, 104, 42, 2])).parts).toEqual(PARTS);
        expect(sweep.sets[0].rows.length).toBeGreaterThan(200);
    });

    it.each(sweep.sets[0].rows.map((row) => [label(row.input), row] as const))('cuts and creases %s as Pacdora', (_name, row) => {
        sizedAsPacdora(generateRigidBookHandle361030(box(row.input)), row.pieces);
    });

    it.each(edges.sets[0].rows.map((row) => [label(row.input), row] as const))('prints past the cut of %s as Pacdora', (_name, row) => {
        printedAsPacdora(generateRigidBookHandle361030(box(row.input)), row.bleed);
    });

    // The sums above cannot see a mark in the wrong place; the lines themselves can.
    it.each(lines.rows.map((row) => [`${label(row.input)}, ${PARTS[row.piece]}`, row] as const))('draws the lines of %s where Pacdora does', (_name, row) => {
        linedAsPacdora(generateRigidBookHandle361030(box(row.input)).partPaths![PARTS[row.piece]]!, row);
    });

    it.each(more.modes.map((row) => [`${label(row.typed)}, ${row.mode}`, row] as const))('draws %s dimensions typed as the manufacture size Pacdora makes of them', (_name, row) => {
        const { manufacture, inner, outer } = row.info, [length, width, depth, t] = row.typed;
        expect(row.mode === 'inner' ? inner : outer).toEqual([length, width, depth]);
        const typed = { ...box(row.typed), sizeMode: row.mode as 'inner' | 'outer' }, params = { ...typed, ...manufactureSize(typed, { length, width, depth }) };
        expect([params.length, params.width, params.depth]).toEqual(manufacture.map((v) => expect.closeTo(v, 6)));
        expect(rigidBoardRange(params)!.max).toBeGreaterThanOrEqual(t);
        const result = generateRigidBookHandle361030(params);
        sizedAsPacdora(result, row.pieces);
        printedAsPacdora(result, row.bleed);
    });

    const inInches = ([length, width, depth, thickness]: number[]) => ({ ...box([]), unit: 'in', length, width, depth, thickness, rigid: { boardThickness: thickness, turnIn: 20 / 25.4 } }) as BoxParams;
    it.each(more.inches.map((row) => [row.typed.join(' x '), row] as const))('draws %s in as Pacdora', (_name, row) => {
        const params = inInches(row.typed), result = generateRigidBookHandle361030(params);
        sizedAsPacdora(result, row.pieces);
        printedAsPacdora(result, row.bleed);
        // The three numbers on the drawing: 7.875 typed is written 7.8748.
        const [L, H, W] = pickBasicDimensions(result, 'outside', params).map(({ valueMm }) => measuredDimensionValue(valueMm, 'in'));
        expect([L, W, H]).toEqual(row.label);
        // Pacdora's form counts 0.0394 in to a millimetre.
        expect(rigidBoardRange(params)!.max * 0.0394).toBeCloseTo(row.rangeTop, 6);
    });

    it.each(more.inchModes.map((row) => [`${row.typed.join(' x ')} in, ${row.mode}`, row] as const))('draws %s as Pacdora, an exact half going down', (_name, row) => {
        const [length, width, depth] = row.typed, typed = { ...inInches(row.typed), sizeMode: row.mode as 'inner' | 'outer' | 'manufacture' };
        const params = { ...typed, ...manufactureSize(typed, { length, width, depth }) }, result = generateRigidBookHandle361030(params);
        sizedAsPacdora(result, row.pieces);
        const [L, H, W] = pickBasicDimensions(result, 'outside', params).map(({ valueMm }) => measuredDimensionValue(valueMm, 'in'));
        if (row.label) expect([L, W, H]).toEqual(row.label);
    });

    it.each(more.inchLines.map((row) => [`${row.typed.join(' x ')} in, ${PARTS[row.piece]}`, row] as const))('draws the lines of %s where Pacdora does', (_name, row) => {
        linedAsPacdora(generateRigidBookHandle361030(inInches(row.typed)).partPaths![PARTS[row.piece]]!, row);
    });

    it('sets the second magnet against the first on a box up to 90 mm long', () => {
        const second = (length: number) => bookHandle361030Sizes(box([length, 104, 42, 2])).magnets[1];
        expect([50, 80, 88, 90, 90.1, 91, 99.5, 184].map(second)).toEqual([42.5, 42.5, 42.5, 42.5, 62.6, 63.5, 72, 156.5].map((v) => expect.closeTo(v, 6)));
    });

    it('cuts the tray\'s wrap in two over 100 mm high, while the length and twice the width stay under 640', () => {
        expect([[184, 104, 100, 2], [184, 104, 100.5, 2], [184, 104, 1000, 2]].map(wrapRings)).toEqual([1, 2, 2]);
        expect([[431, 104, 120, 2], [432, 104, 120, 2], [432, 103.9, 120, 2], [184, 228, 120, 2]].map(wrapRings)).toEqual([2, 1, 2, 1]);
    });

    it('steps the turn-in and the ears where Pacdora does', () => {
        const sizes = (size: number[]) => { const { turnIn, ear } = bookHandle361030Sizes(box(size)); return [turnIn, ear]; };
        expect(sizes([99.5, 104, 42, 2])).toEqual([15, 20]);
        expect(sizes([100, 104, 42, 2])).toEqual([20, 20]);
        expect(sizes([184, 104, 31, 2])).toEqual([15, 15]);
        expect(sizes([184, 104, 149.8, 2])).toEqual([20, 20]);
        expect(sizes([184, 104, 150, 2])).toEqual([20, 25]);
    });

    it('takes the strip over a board\'s edge in tenths', () => {
        expect([0.55, 0.63, 0.75, 0.95, 1.05, 1.45, 2].map((t) => bookHandle361030Reliefs(t).edge)).toEqual([0.7, 0.7, 0.9, 1, 1.2, 1.5, 2.1]);
    });

    it('goes no smaller than Pacdora\'s form, and draws its smallest box', () => {
        const smallest = box([50, 50, 25, 0.5]);
        expect((['length', 'width', 'depth'] as const).map((key) => formDimensionMin(smallest, key))).toEqual([50, 50, 25]);
        expect(validateParams(smallest)).toEqual([]);
        expect(generateDieline(smallest).cutPath).not.toMatch(/NaN|Infinity/);
    });
});
