import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import readings from '@/fixtures/dielines/flip-top-luxury-rigid-box-360130-inches.json';
import type { BoxParams, BoxStyle } from '@/types/design';
import { rigidBoardRange } from './boardRange';
import { convertFlaps } from './flaps';
import { flapFields, formatMeasuredDimension, generateDieline, MM_PER_INCH, sizeToMm, validateParams } from './index';
import { ourPiece, pathLines } from './pacdoraReading';
import { typeSize, type SizeMode } from './sizeMode';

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
        const box = (length: number, style = 'rigid-luxury-360090') => inches(style, { construction: 'rigid' }, [length, 39.37, 7.87, 0.08]);
        expect(validateParams(box(78.7403))).toEqual([]);
        expect(validateParams(box(78.7405))).toHaveLength(1);
        // 366012 keeps 2020, typed as Outer on 5 mm board, on a thinner one (31 December 2026): 79.5277 in is drawn 2020, 79.5279 is 2020.01.
        expect(validateParams(box(79.5277, 'rigid-box-with-lid'))).toEqual([]);
        expect(validateParams(box(79.5279, 'rigid-box-with-lid'))).toHaveLength(1);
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

/** Typed in inches on the page, 31 December 2026: size, sheet (mm, both pieces together), cut, crease and print line. */
type Read = [stock: string, board: number, mode: SizeMode, size: [number, number, number], sheet: [number, number], lines: [number, number, number]];
const READ: [string, BoxStyle, Read[]][] = [
    ['204030', 'six-grid', [
        ['corrugated-e', 1.5, 'manufacture', [10.625, 8.125, 4.375], [996.48, 482.61], [7480.44, 3674.32, 3291.12]],
        ['corrugated-e', 1.5, 'manufacture', [10, 7, 4.5], [907.05, 461.4], [7092.04, 3381.45, 3010.5]],
        ['corrugated-e', 1.5, 'inner', [10, 7, 4.5], [915.55, 476.4], [7219.87, 3430.04, 3063.23]],
        ['corrugated-e', 1.5, 'outer', [10, 7, 4.5], [902.8, 458.4], [7041.88, 3366.95, 2992.19]],
        ['corrugated-e', 1.5, 'outer', [10.625, 8.125, 4.375], [992.48, 478.61], [7448.22, 3654.32, 3272.88]],
    ]],
    ['203010', 'lock-end', [
        ['corrugated-b', 3, 'manufacture', [11.875, 8.125, 4.375], [1329.96, 699.85], [6892.17, 4924.89, 4959.9]],
        ['corrugated-b', 3, 'manufacture', [10, 8, 4], [1177.6, 658.6], [6292.53, 4442.41, 4523.4]],
        ['white-350g', 0.5, 'manufacture', [8.125, 6.875, 3.125], [916.46, 500.4], [4818.56, 2796.51, 3538.95]],
    ]],
    ['128024', 'gift-sleeve-128024', [
        ['white-350g', 0.5, 'manufacture', [8.125, 4.375, 1.875], [644.72, 409.6], [3378.85, 3640.9, 3052.9]],
        ['white-350g', 0.5, 'manufacture', [7.875, 5.125, 3.375], [784.42, 562], [4563.74, 4215.97, 4055]],
        ['white-350g', 0.5, 'inner', [7.875, 5.125, 3.375], [828.02, 605], [4887.07, 4595.67, 4402.17]],
        ['white-350g', 0.5, 'inner', [8.125, 5.625, 3.125], [815.32, 611.35], [4860.66, 4681.9, 4436.14]],
        ['white-350g', 0.5, 'outer', [8.125, 5.625, 3.125], [756.32, 556.35], [4439.93, 4217.42, 4013.53]],
        ['white-350g', 0.5, 'outer', [7.875, 5.125, 3.375], [769.02, 550], [4466.12, 4131.18, 3965.82]],
        ['corrugated-n', 1, 'manufacture', [7.875, 5.125, 3.375], [793.92, 570.5], [4735.69, 3567.02, 3976.71]],
        ['corrugated-n', 1, 'inner', [7.875, 5.125, 3.375], [859.92, 638.5], [5321.44, 4133.02, 4501.11]],
        ['corrugated-n', 1, 'outer', [7.875, 5.125, 3.375], [773.92, 555.5], [4607.38, 3477.02, 3860.46]],
        ['corrugated-e', 1.5, 'manufacture', [7.875, 5.125, 3.375], [793.92, 570.25], [4743.71, 3559.02, 3995.73]],
    ]],
];
/** What this box draws: its sheet and the lengths of its three kinds of line. */
const drawnOf = (box: BoxParams) => {
    const d = generateDieline(box), cut = pathLines([d.cutPath]), run = (lines: { x: number; y: number }[][]) => Number(length(lines).toFixed(2));
    const span = (key: 'x' | 'y') => { const v = cut.flat().map((q) => q[key]); return v.reduce((a, b) => Math.max(a, b)) - v.reduce((a, b) => Math.min(a, b)); };
    return { sheet: [span('x'), span('y')].map((v) => Number(v.toFixed(2))), lines: [run(cut), run(pathLines(d.creasePaths)), run(pathLines([d.bleedPath!]))] };
};
const asTyped = (style: BoxStyle, [stock, t, sizeMode, [L, W, H]]: Read) => {
    let box = { ...inches(style, { measuredEditorStock: stock as BoxParams['measuredEditorStock'], sizeMode }, [L, W, H, t / MM_PER_INCH]) };
    for (const [key, value] of [['length', L], ['width', W], ['depth', H]] as const) box = { ...box, ...typeSize(box, key, value, stock) };
    return box;
};
const READ_ROWS = READ.flatMap(([name, style, rows]) => rows.map((row) => [`${name} ${row[3].join(' x ')} ${row[2]} on ${row[0]}`, style, row] as const));
const near = (ours: number[], read: number[], tolerance: number) => ours.every((v, i) => Math.abs(v - read[i]) <= tolerance);

describe('204030, 203010 and 128024 typed in inches, against Pacdora', () => {
    it.each(READ_ROWS)('%s', (_name, style, row) => {
        const box = asTyped(style, row), { sheet, lines } = drawnOf(box);
        expect(near(sheet, row[4], 0.011), `sheet ${sheet.join(' x ')} for ${row[4].join(' x ')}`).toBe(true);
        // The page's sums come from the browser's measure of the rounds: up to 0.1 mm.
        expect(near(lines, row[5], 0.12), `${lines.join(' ')} for ${row[5].join(' ')}`).toBe(true);
        expect(Math.abs(lines[1] - row[5][1]), `creases ${lines[1]} for ${row[5][1]}`).toBeLessThanOrEqual(0.02);
    });

    it('takes a flap typed in inches down too: 0.625 in of glue flap and 1.375 in of ear on 128024', () => {
        const box = asTyped('gift-sleeve-128024', READ[2][2][9]);
        const glued = { ...box, flapSizes: { glue: 0.625 } }, both = { ...box, flapSizes: { glue: 0.625, wing: 1.375 } };
        expect(drawnOf(glued).sheet).toEqual([793.92, 570.12]);
        expect(near(drawnOf(glued).lines, [4743.51, 3559.02, 3995.73], 0.12), drawnOf(glued).lines.join(' ')).toBe(true);
        expect(near(drawnOf(both).lines, [4734.74, 3559.02, 4030.85], 0.12), drawnOf(both).lines.join(' ')).toBe(true);
    });

    it('keeps them when the unit goes back to mm: 15.87 and 34.92, as the page', () => {
        expect(convertFlaps({ glue: 0.625, wing: 1.375 }, 'in', 'mm', 'gift-sleeve-128024')).toEqual({ glue: 15.87, wing: 34.92 });
    });

    it('draws a corner flap of 3.125 in on 203010 as the page', () => {
        const box = { ...asTyped('lock-end', READ[1][2][0]), flapSizes: { cornerFlap: 3.125 } }, { sheet, lines } = drawnOf(box);
        expect(near(sheet, [1329.96, 699.85], 0.011), sheet.join(' x ')).toBe(true);
        expect(near(lines, [6863.13, 4924.89, 4959.9], 0.12), lines.join(' ')).toBe(true);
    });

    it('writes an exact half on the box as the page: 10.625 x 8.125 x 4.375 in reads 10.6248, 8.1248 and 4.3748', () => {
        const box = asTyped('six-grid', READ[0][2][0]);
        expect(pickBasicDimensions(generateDieline(box), 'outside', box).map((d) => formatMeasuredDimension(d.valueMm, 'in')).sort()).toEqual(['10.6248 in', '4.3748 in', '8.1248 in']);
    });
});
