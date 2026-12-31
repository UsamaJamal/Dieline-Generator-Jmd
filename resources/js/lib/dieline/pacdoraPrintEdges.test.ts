import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs } from '@/components/editor/dielineAnnotations';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import { extractPart, generateDieline } from './index';
import { movedCurve } from './styles/fefco0471Drawing';
import { svgPathToPolylines } from './svgPath';

/**
 * The print edge (bleed) and the sheet's own size labels against Pacdora's editor, away from the default size.
 *
 * `pacdoraSweeps.test.ts` holds cut and crease. A bleed can still be wrong there: at 50 x 150 x 20.6 box 11208301 lost the
 * points of its lock hooks and wrote 424 mm under the sheet where Pacdora writes 415, with cut and crease equal. So each
 * file here keeps, per size and stock, the green line's box from the cut's own top left corner, its length and area, and
 * the numbers the page writes. All are Pacdora's; none is ours.
 *
 * To add a box: read it with `__go` of the sweep helper and save `<slug>-<id>.json` in `fixtures/dielines/print-edges/`.
 */
type Row = {
    input: [number, number, number, number];
    /** Per piece: left, top, right, bottom, length, area; null for a piece without a print edge (a board). */
    bleed: ([number, number, number, number, number, number] | null)[];
    /** Every length the page writes on the drawing; left out for a box of several pieces, where it writes no sheet size. */
    labels?: number[];
};
type Reading = {
    id: string; source: string; captured: string; note?: string;
    /** Two outlines read as one piece: the page's points were summed with their direction, so `area` is the two added or, drawn opposite ways, one less the other. */
    twoOutlines?: boolean;
    base: Partial<BoxParams>;
    parts: (string | null)[];
    sets: { stock?: string; rows: Row[] }[];
};

const files = import.meta.glob<Reading>('@/fixtures/dielines/print-edges/*.json', { eager: true, import: 'default' });
const readings = Object.entries(files).map(([path, reading]) => [path.split('/').pop()!.replace('.json', ''), reading] as const);
// The page draws its rounds as curves of its own and rounds coordinates to the hundredth.
const PLACE = 0.03, LENGTH = 0.15, AREA_PER_MM = 0.0005;

const loops = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: 128 }).map(({ pts }) => pts);
const bounds = (points: Pt[]) => points.reduce(([a, b, c, d], p) => [Math.min(a, p.x), Math.min(b, p.y), Math.max(c, p.x), Math.max(d, p.y)], [Infinity, Infinity, -Infinity, -Infinity]);

function printEdgeOf(result: DielineResult, part: string | null) {
    const one = extractPart(result, part), rings = loops(one.bleedPath ?? '');
    if (!rings.length) return null;
    const [x, y] = bounds(loops(one.cutPath).flat()), box = bounds(rings.flat());
    let length = 0;
    const areas = rings.map(() => 0);
    rings.forEach((ring, n) => ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        length += Math.hypot(q.x - p.x, q.y - p.y);
        areas[n] += (p.x * q.y - p.y * q.x) / 2;
    }));
    return { box: [box[0] - x, box[1] - y, box[2] - x, box[3] - y], length, area: Math.abs(areas.reduce((sum, a) => sum + a, 0)), areas };
}

describe('print edges and sheet sizes against Pacdora', () => {
    it('does not cut a tight round into thousands of pieces: the editor would freeze while a size is typed', () => {
        const round = (u: number) => { const t = (u * Math.PI) / 2; return { p: { x: Math.cos(t), y: Math.sin(t) }, d: { x: -Math.sin(t), y: Math.cos(t) } }; };
        for (const bleed of [5, -5]) expect(movedCurve(round, bleed).length).toBeLessThanOrEqual(64);
    });

    it('has readings to check', () => expect(readings.length).toBeGreaterThan(0));

    describe.each(readings)('%s', (_name, reading) => {
        const rows = reading.sets.flatMap((set) => set.rows.map((row) => ({ stock: set.stock, row })));

        it('says where it was read, at several sizes', () => {
            expect(reading.source).toContain(reading.id);
            expect(reading.captured).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            expect(new Set(rows.map(({ row }) => row.input.slice(0, 3).join())).size).toBeGreaterThanOrEqual(8);
        });

        it.each(rows.map(({ stock, row }) => [`${row.input.slice(0, 3).join(' x ')} on ${stock ?? 'the default stock'} ${row.input[3]} mm`, stock, row] as const))('%s', (_size, stock, row) => {
            const [length, width, depth, thickness] = row.input;
            const result = generateDieline({ unit: 'mm', ...reading.base, ...(stock ? { measuredEditorStock: stock } : {}), length, width, depth, thickness } as BoxParams);
            expect(row.bleed).toHaveLength(reading.parts.length);
            reading.parts.forEach((part, i) => {
                const ours = printEdgeOf(result, part), theirs = row.bleed[i], piece = part ?? 'sheet';
                if (!theirs) return expect(ours, piece).toBeNull();
                expect(ours, piece).not.toBeNull();
                ours!.box.forEach((v, k) => expect(Math.abs(v - theirs[k]), `${piece} ${['left', 'top', 'right', 'bottom'][k]} ${v.toFixed(3)} for ${theirs[k]}`).toBeLessThanOrEqual(PLACE));
                expect(Math.abs(ours!.length - theirs[4]), `${piece} length ${ours!.length.toFixed(2)} for ${theirs[4]}`).toBeLessThanOrEqual(LENGTH);
                const [one, two] = ours!.areas, areas = reading.twoOutlines && two !== undefined ? [Math.abs(one) + Math.abs(two), Math.abs(Math.abs(one) - Math.abs(two))] : [ours!.area];
                const near = areas.reduce((best, v) => (Math.abs(v - theirs[5]) < Math.abs(best - theirs[5]) ? v : best));
                expect(Math.abs(near - theirs[5]), `${piece} area ${near.toFixed(2)} for ${theirs[5]}`).toBeLessThanOrEqual(1 + AREA_PER_MM * theirs[4]);
            });
            if (row.labels) for (const spec of buildOverallDimensionSpecs(result)) {
                const mm = spec.labelMm ?? spec.valueMm;
                expect(row.labels.some((v) => Math.abs(v - mm) < 0.051), `sheet size ${mm} among ${row.labels.join(', ')}`).toBe(true);
            }
            // Nothing of the sheet lies left of or above its own corner: exports start there.
            const [x, y] = bounds(loops(result.cutPath).flat());
            expect(Math.min(x, y)).toBeGreaterThanOrEqual(-0.001);
        }, 30_000);
    });
});
