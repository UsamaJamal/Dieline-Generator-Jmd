import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { ourPiece } from './pacdoraReading';

/**
 * Range sweeps: every box read on Pacdora's own editor across its sizes, not only at the default.
 *
 * A rule fitted to two or three sizes can be wrong everywhere else (156260 drew five slots at a width of 602 where
 * Pacdora draws three: its count had been fitted at 302 and 350 only). So each box keeps a file in
 * `fixtures/dielines/sweeps/` with what Pacdora's drawing showed at many sizes, smaller and larger than the default in
 * each direction: per piece the cut's extent and the summed lengths of its cut and crease lines, as the page's own paths
 * give them. Counts, caps and steps all move those three numbers. The numbers are Pacdora's; none is ours.
 *
 * To add a box: read it (docs/pacdora-parity.md, "Range sweep"), save `<slug>-<id>.json` there. This test picks it up.
 */
type Row = {
    input: [number, number, number, number];
    pieces: [number, number, number, number][];
    /** This row's own allowance on the cut length, with `why`: only where the page's own measure of its drawing is known to be off. */
    cutWithin?: number;
    why?: string;
};
type Sweep = {
    id: string;
    source: string;
    captured: string;
    note?: string;
    /** What the box is in our generator, without its size. */
    base: Partial<BoxParams>;
    /** Our name of each of Pacdora's pieces, in the page's order; null for a box of one piece. */
    parts: (string | null)[];
    /** A direction Pacdora itself does not let the user set freely, with the reason. */
    tied?: Partial<Record<'length' | 'width' | 'depth', string>>;
    /** How far our cut length may be from theirs: our rounds are short straight pieces. */
    cutWithin?: number;
    /** A set may change the box the rows are drawn with (a rigid box's own board, say). */
    sets: { stock?: string; base?: Partial<BoxParams>; rows: Row[] }[];
};

const files = import.meta.glob<Sweep>('@/fixtures/dielines/sweeps/*.json', { eager: true, import: 'default' });
const sweeps = Object.entries(files).map(([path, sweep]) => [path.split('/').pop()!.replace('.json', ''), sweep] as const);
// A piece has dozens of creases, each drawn to the hundredth: their sum may be a tenth out.
const SIZE = 0.02, CREASE = 0.1, CUT = 0.15;
const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);

describe('range sweeps against Pacdora', () => {
    it('has a sweep to check', () => {
        expect(sweeps.length).toBeGreaterThan(0);
    });

    describe.each(sweeps)('%s', (_name, sweep) => {
        const rows = sweep.sets.flatMap((set) => set.rows.map((row) => ({ stock: set.stock, base: set.base, row })));

        it('says where it was read', () => {
            expect(sweep.source).toContain(sweep.id);
            expect(sweep.captured).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        });

        it('covers smaller, standard and larger sizes in every direction', () => {
            expect(rows.length).toBeGreaterThanOrEqual(12);
            (['length', 'width', 'depth'] as const).forEach((side, i) => {
                if (sweep.tied?.[side]) return;
                const values = [...new Set(rows.map(({ row }) => row.input[i]))].sort((a, b) => a - b);
                expect(values.length, `${side}: ${values.join(', ')}`).toBeGreaterThanOrEqual(4);
                expect(values[values.length - 1] / values[0], `${side}: ${values.join(', ')}`).toBeGreaterThanOrEqual(2);
            });
        });

        it.each(rows.map(({ stock, base, row }) => [`${row.input.slice(0, 3).join(' x ')} on ${stock ?? 'the default stock'} ${row.input[3]} mm`, stock, row, base] as const))('%s', (_size, stock, row, base) => {
            const [L, W, H, t] = row.input;
            const result = generateDieline({ unit: 'mm', ...sweep.base, ...base, ...(stock ? { measuredEditorStock: stock } : {}), length: L, width: W, depth: H, thickness: t } as BoxParams);
            expect(row.pieces).toHaveLength(sweep.parts.length);
            sweep.parts.forEach((part, i) => {
                const ours = ourPiece(result, part), [w, h, cut, crease] = row.pieces[i];
                const piece = part ?? 'sheet';
                expect(Math.abs(ours.size[0] - w), `${piece} width ${ours.size[0]} for ${w}`).toBeLessThanOrEqual(SIZE);
                expect(Math.abs(ours.size[1] - h), `${piece} height ${ours.size[1]} for ${h}`).toBeLessThanOrEqual(SIZE);
                expect(Math.abs(length(ours.crease) - crease), `${piece} creases ${length(ours.crease).toFixed(2)} for ${crease}`).toBeLessThanOrEqual(CREASE);
                expect(Math.abs(length(ours.cut) - cut), `${piece} cut ${length(ours.cut).toFixed(2)} for ${cut}`).toBeLessThanOrEqual(row.cutWithin ?? sweep.cutWithin ?? CUT);
            });
            // A drawing takes well under a second; the limit is for a machine that is busy with other tests.
        }, 30_000);
    });
});
