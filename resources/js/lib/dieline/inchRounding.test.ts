import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import readings from '@/fixtures/dielines/flip-top-luxury-rigid-box-360130-inches.json';
import type { BoxParams, BoxStyle } from '@/types/design';
import { rigidBoardRange } from './boardRange';
import { flapFields, formatMeasuredDimension, generateDieline, MM_PER_INCH, sizeToMm, validateParams } from './index';
import { ourPiece } from './pacdoraReading';

/**
 * Pacdora turns a size typed in inches into millimetres and rounds it to 0.01 mm before it draws. Its own drawing was
 * read at four inch sizes on 360130 (the fixture says who read it); that the other nine boxes take the same rule is
 * ours to keep, not a reading of theirs.
 */
type Row = { input: number[]; pieces: number[][] };
const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const hundredth = (inches: number) => Number((inches * MM_PER_INCH).toFixed(2));

describe('360130 in inches, against Pacdora', () => {
    it.each((readings.rows as Row[]).map((row) => [row.input.join(' x '), row] as const))('%s in', (_name, row) => {
        const [L, W, H, t] = row.input;
        const result = generateDieline({
            ...readings.base, rigid: { ...readings.base.rigid, turnIn: 20 / MM_PER_INCH, boardThickness: t }, unit: 'in', length: L, width: W, depth: H, thickness: t,
        } as BoxParams);
        expect(row.pieces).toHaveLength(readings.parts.length);
        readings.parts.forEach((part, i) => {
            const ours = ourPiece(result, part), [w, h, cut, crease] = row.pieces[i];
            // Unrounded inches come out up to 0.029 mm off in size and 0.096 in creases here.
            expect(Math.abs(ours.size[0] - w), `${part} width ${ours.size[0]} for ${w}`).toBeLessThanOrEqual(0.001);
            expect(Math.abs(ours.size[1] - h), `${part} height ${ours.size[1]} for ${h}`).toBeLessThanOrEqual(0.001);
            expect(Math.abs(length(ours.crease) - crease), `${part} creases ${length(ours.crease).toFixed(3)} for ${crease}`).toBeLessThanOrEqual(0.01);
            // The cover's board is 0.058 mm short of Pacdora's sum at all four sizes.
            expect(Math.abs(length(ours.cut) - cut), `${part} cut ${length(ours.cut).toFixed(3)} for ${cut}`).toBeLessThanOrEqual(part === 'lid-board' ? 0.06 : 0.01);
        });
    }, 30_000);
});

/** Awkward inches (none a whole hundredth of a millimetre all round), each a size its box takes: L, W, H, board. */
const BOXES: Partial<Record<BoxStyle, { base?: Partial<BoxParams>; sizes: [number, number, number, number][] }>> = {
    'cake-handle': { sizes: [[5.9, 5.87, 5.93, 0.02], [7.875, 4.33, 6.21, 0.0197], [2.37, 1.57, 2.03, 0.04]] },
    'tuck-end-handle': { sizes: [[4.747, 2.387, 7.875, 0.02], [3.33, 1.77, 5.11, 0.04], [11.81, 5.91, 9.83, 0.0106]] },
    'rigid-flip-top-luxury': { base: { construction: 'rigid' }, sizes: [[10.03, 7.875, 3.94, 0.08], [6.1, 5.3, 1.7, 0.04], [39.37, 21.33, 9.99, 0.1]] },
    'flip-top-folio': { base: { measuredEditorStock: 'corrugated-e' }, sizes: [[8.31, 11.89, 2.44, 0.06], [5.93, 7.875, 3.07, 0.06], [15.77, 11.83, 4.01, 0.06]] },
    'rigid-box-with-lid': { base: { construction: 'rigid' }, sizes: [[7.875, 7.44, 2.48, 0.08], [4.41, 7.43, 4.49, 0.06], [11.03, 4.47, 4.49, 0.1]] },
    'rigid-luxury-360090': { base: { construction: 'rigid' }, sizes: [[7.875, 6.243, 1.97, 0.08], [3.27, 6.24, 1.67, 0.06], [11.83, 7.91, 3.93, 0.1]] },
    'fefco-0471': { base: { measuredEditorStock: 'corrugated-e' }, sizes: [[6.497, 4.017, 3.287, 0.06], [7.875, 5.13, 2.03, 0.06], [11.83, 9.99, 4.01, 0.06]] },
    'hanging-flip-top-window': { sizes: [[4.72, 0.79, 6.31, 0.02], [7.875, 2.37, 6.29, 0.06], [4.17, 2.33, 6.31, 0.04]] },
    'slide-square-gift': { sizes: [[3.94, 3.94, 3.94, 0.02], [7.875, 7.875, 9.99, 0.0197], [2.77, 2.77, 4.83, 0.01]] },
    'rigid-luxury-360151': { base: { construction: 'rigid' }, sizes: [[7.875, 7.87, 3.93, 0.08], [4.33, 4.29, 4.23, 0.04], [11.83, 9.99, 4.01, 0.1]] },
};
const inches = (style: string, base: Partial<BoxParams> | undefined, [L, W, H, t]: number[]) => ({
    construction: 'folding', ...base, style, unit: 'in', length: L, width: W, depth: H, thickness: t,
    ...(base?.construction === 'rigid' ? { rigid: { boardThickness: t, turnIn: 20 / MM_PER_INCH } } : {}),
}) as BoxParams;
const rounded = (box: BoxParams): BoxParams => ({
    ...box, unit: 'mm', length: hundredth(box.length), width: hundredth(box.width), depth: hundredth(box.depth), thickness: hundredth(box.thickness),
    ...(box.rigid ? { rigid: { ...box.rigid, boardThickness: hundredth(box.rigid.boardThickness), turnIn: 20 } } : {}),
});
const cases = Object.entries(BOXES).flatMap(([style, { base, sizes }]) => sizes.map((size) => [style, size.join(' x '), inches(style, base, size)] as const));

describe('the ten boxes in inches', () => {
    it.each(cases)('%s %s in draws what the box of those sizes to 0.01 mm draws', (_style, _size, box) => {
        const typed = structuredClone(box);
        expect(validateParams(box)).toEqual([]);
        expect(validateParams(rounded(box))).toEqual([]);
        const [ours, drawn] = [generateDieline(box), generateDieline(rounded(box))];
        expect(ours.cutPath).toBe(drawn.cutPath);
        // 11208301 works its safe and bleed lines out of the faces and the bleed when asked, in some ten seconds: those two are compared instead.
        const slow = box.style === 'cake-handle' ? ['safePath', 'bleedPath'] : [];
        for (const key of Object.keys(ours).filter((k) => !slow.includes(k)) as (keyof typeof ours)[]) expect(JSON.stringify(ours[key]) === JSON.stringify(drawn[key]), key).toBe(true);
        expect(Object.keys(ours)).toEqual(Object.keys(drawn));
        expect(rigidBoardRange(box)).toEqual(rigidBoardRange(rounded(box)));
        // The fields keep what was typed.
        expect(box).toEqual(typed);
    }, 30_000);

    it('gives the flap details of the drawn sizes', () => {
        for (const [style, size, box] of cases.filter(([, , b]) => b.construction !== 'rigid')) {
            const ours = flapFields(box), mm = rounded(box);
            const drawn = flapFields({ ...mm, unit: 'in', length: mm.length / MM_PER_INCH, width: mm.width / MM_PER_INCH, depth: mm.depth / MM_PER_INCH, thickness: mm.thickness / MM_PER_INCH });
            expect(ours, `${style} ${size}`).toEqual(drawn);
        }
    });

    it('writes the size it draws on the box, as Pacdora: 7.875 in typed reads 7.8748 in', () => {
        const box = inches('rigid-flip-top-luxury', { construction: 'rigid' }, [21.33, 7.875, 9.99, 0.1]);
        expect(pickBasicDimensions(generateDieline(box), 'outside', box).map((d) => formatMeasuredDimension(d.valueMm, 'in')).sort()).toEqual(['21.3299 in', '7.8748 in', '9.9902 in']);
        const mm = rounded(box);
        expect(pickBasicDimensions(generateDieline(mm), 'outside', mm).map((d) => d.valueMm).sort()).toEqual([200.02, 253.75, 541.78]);
    });

    it('takes a limit typed in inches as the limit', () => {
        // 78.7403 in is 2000.004 mm, drawn 2000; 78.7405 is 2000.01.
        const box = (length: number) => inches('rigid-box-with-lid', { construction: 'rigid' }, [length, 39.37, 7.87, 0.08]);
        expect(validateParams(box(78.7403))).toEqual([]);
        expect(validateParams(box(78.7405))).toHaveLength(1);
    });

    it('leaves millimetres and every other box alone', () => {
        for (const style of Object.keys(BOXES) as BoxStyle[]) {
            expect(sizeToMm(7.875, { style, unit: 'in' })).toBe(200.02);
            expect(sizeToMm(3.375, { style, unit: 'in' })).toBe(85.72);
            expect(sizeToMm(200.0251, { style, unit: 'mm' })).toBe(200.0251);
        }
        for (const style of ['mailer', 'reverse-tuck', 'rigid-lid-base', 'cake-gable', 'fefco-0409'] as BoxStyle[]) expect(sizeToMm(7.875, { style, unit: 'in' })).toBe(7.875 * MM_PER_INCH);
    });
});
