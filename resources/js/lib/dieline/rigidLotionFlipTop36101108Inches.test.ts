import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { inOtherUnit } from '@/components/editor/UnitSwitch';
import read from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-inches-limits.json';
import type { BoxParams, DesignPartKey, DielineResult, Pt } from '@/types/design';
import { rigidBoardRange } from './boardRange';
import { boardThickness, withBoard } from './boxKind';
import { bounds, fromMm, roundSize } from './geometry';
import { formDimensionMax, formatMeasuredDimension, generateDieline, roundThickness, shownDimensionMin, validateParams } from './index';
import { pathLines, type Line } from './pacdoraReading';
import { manufactureSize, typeSize, type SizeMode } from './sizeMode';
import { LOTION_FLIP_TOP_36101108_PARTS } from './styles/rigidLotionFlipTop36101108';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 36101108 with its unit switch on inches (the fixture says how it was read). Every expected number is the page's. */
type Drawn = { pieces: number[][]; bleed: (number[] | null)[] };
type Row = Drawn & { unit?: 'mm'; /** Set in mm, then the page put on inches. */ switched?: true; size: number[]; board?: number; boardMm?: number; mode?: SizeMode; printed?: number[]; info?: Record<'manufacture' | 'inner' | 'outer', number[]> };
type Side = 'length' | 'width' | 'depth';
type Step = Drawn & { type: [Side, number][]; unitTo?: 'mm'; page?: (number | null)[] };

const PARTS = [...LOTION_FLIP_TOP_36101108_PARTS] as DesignPartKey[];
const total = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const near = (ours: number, theirs: number, within: number, what: string) => expect(Math.abs(ours - theirs), `${what}: ${ours} for ${theirs}`).toBeLessThanOrEqual(within);
/** The same allowances as in millimetres (rigidLotionFlipTop36101108.test.ts). */
const asRead = (result: DielineResult, { pieces, bleed }: Drawn) => PARTS.forEach((part, i) => {
    const own = result.partPaths![part]!, cut = pathLines([own.cutPath]), size = bounds([cut.flat()]), [w, h, cutLength, crease] = pieces[i];
    near(size.width, w, 0.02, `${part} width`);
    near(size.height, h, 0.02, `${part} height`);
    near(total(cut), cutLength, 0.15, `${part} cut`);
    near(total(pathLines(own.creasePaths)), crease, 0.1, `${part} creases`);
    const theirs = bleed[i];
    if (!theirs) return expect(own.bleedPath, part).toBe('');
    const rings: Pt[][] = svgPathToPolylines(own.bleedPath, { precise: true, arcSegments: 128 }).map(({ pts }) => pts), at = bounds([rings.flat()]);
    near(at.width, theirs[0], 0.03, `${part} print edge width`);
    near(at.height, theirs[1], 0.03, `${part} print edge height`);
    near(rings.reduce((sum, ring) => sum + ring.reduce((n, p, k) => n + Math.hypot(ring[(k + 1) % ring.length].x - p.x, ring[(k + 1) % ring.length].y - p.y), 0), 0), theirs[2], 0.15, `${part} print edge`);
});
/** The three numbers on the drawing, smallest first. */
const printed = (p: BoxParams) => pickBasicDimensions(generateDieline(p), 'outside', p).map(({ valueMm }) => parseFloat(formatMeasuredDimension(valueMm, p.unit))).sort((a, b) => a - b);
/** A board typed is held to the range beside its field (BoxSettings.tsx). */
const onBoard = (p: BoxParams, typed: number): BoxParams => {
    const { min, max } = rigidBoardRange(p)!, limit = (mm: number) => roundThickness(fromMm(mm, p.unit), p.unit);
    return { ...p, ...withBoard(p, Math.max(limit(min), Math.min(limit(max), typed)), 'manufacture') } as BoxParams;
};
const box = ({ unit = 'in' as BoxParams['unit'], size: [length, width, depth], board, boardMm, mode }: Pick<Row, 'size' | 'board' | 'boardMm' | 'mode'> & { unit?: BoxParams['unit'] }): BoxParams => {
    const t = fromMm(boardMm ?? 2, unit), start = { style: 'rigid-lotion-flip-top', construction: 'rigid', unit, length, width, depth, thickness: t, rigid: { boardThickness: t, turnIn: fromMm(20, unit) }, ...(mode && { sizeMode: mode }) } as BoxParams;
    const p = { ...start, ...manufactureSize(start, { length, width, depth }) };
    return board === undefined ? p : { ...onBoard(p, board), ...(mode && manufactureSize(onBoard(p, board), { length, width, depth })) };
};

describe('Pacdora 36101108 in inches', () => {
    it.each((read.rows as unknown as Row[]).map((row) => [`${row.size.join(' x ')} ${row.switched ? 'mm switched to in' : (row.unit ?? 'in')}, board ${row.board ?? `${row.boardMm} mm`}${row.mode ? `, ${row.mode}` : ''}`, row] as const))('%s', (_name, row) => {
        const set = box(row.switched ? { ...row, unit: 'mm' } : row), p = row.switched ? { ...set, ...inOtherUnit(set, 'in') } : set, result = generateDieline(p);
        expect(validateParams(p)).toEqual([]);
        asRead(result, row);
        if (row.printed) expect(printed(p)).toEqual([...row.printed].sort((a, b) => a - b));
        if (row.info) for (const [ours, theirs] of [[result.sizes!.knife!, row.info.manufacture], [result.sizes!.inner!, row.info.inner], [result.sizes!.outer!, row.info.outer]] as const) {
            [ours.length, ours.width, ours.depth].forEach((v, i) => near(v / 25.4, theirs[i], 0.00006, `info ${i}`));
        }
    });

    it.each((read.limits as unknown as { start: Row; steps: Step[] }[]).map(({ start, steps }) => [start.size.join(' x '), start, steps] as const))('goes to the same limits from %s in, and back', (_name, start, steps) => {
        let p = box(start);
        for (const step of steps) {
            if (step.unitTo) p = { ...p, ...inOtherUnit(p, step.unitTo) };
            for (const [side, asked] of step.type) {
                // What the size field does with a number out of its range (BoxSettings.tsx).
                p = { ...p, ...typeSize(p, side, Math.max(roundSize(fromMm(shownDimensionMin(p, side), p.unit), p.unit), Math.min(fromMm(formDimensionMax(p, side)!, p.unit), asked))) };
            }
            expect(validateParams(p)).toEqual([]);
            asRead(generateDieline(p), step);
            // The numbers the fields and the drawing go on saying there: heldNumbers.test.tsx.
            expect(boardThickness(p)).toBeGreaterThan(0);
        }
    });
});
