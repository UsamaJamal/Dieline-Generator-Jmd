import { beforeEach, describe, expect, it } from 'vitest';
import { measuredDimensionValue } from '@/lib/dieline';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import bookHandle from '@/fixtures/dielines/book-box-with-handle-361030-modes-and-inches.json';
import lockEnd from '@/fixtures/dielines/cartons-lock-end-203010-menu.json';
import giftSleeve from '@/fixtures/dielines/gift-sleeve-box-128024-details.json';
import lotionBox from '@/fixtures/dielines/flip-top-body-lotion-box-36101108-modes.json';
import movedFlute from '@/fixtures/dielines/stepped-cartons-moved-flute.json';
import rigidModes from '@/fixtures/dielines/rigid-boxes-size-modes.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design } from '@/types/design';
import { boxStock } from '../three/boxStock';
import { rigidBoardRange } from './boardRange';
import { boardThickness, withBoard } from './boxKind';
import { convertStoredDimension, formDimensionMax, generateDieline, raisedToLeast, shownDimensionMax, shownDimensionMin, validateParams } from './index';
import { furthestFrom, ourPiece, pathLines } from './pacdoraReading';
import { hasSizeMode, manufactureSize, shownSize, sizeModeOf, typeSize, type SizeKey, type SizeMode } from './sizeMode';

const box = (style: BoxParams['style'], [length, width, depth, thickness]: number[], more: Partial<BoxParams> = {}): BoxParams => ({
    style, unit: 'mm', length, width, depth, thickness,
    ...(style.startsWith('rigid-') ? { construction: 'rigid', rigid: { boardThickness: thickness, turnIn: 20 } } : { construction: 'folding' }),
    ...more,
}) as BoxParams;
const typedAs = (params: BoxParams, stock?: string): BoxParams => ({ ...params, ...manufactureSize(params, { length: params.length, width: params.width, depth: params.depth }, stock) });
const list = (p: Pick<BoxParams, 'length' | 'width' | 'depth'>) => [p.length, p.width, p.depth].map((v) => Number(v.toFixed(4)));
const drawn = (params: BoxParams, stock?: string) => generateDieline(stock ? { ...params, measuredEditorStock: stock } : params);
/** The three numbers on the drawing, length, width, height. */
const numbers = (params: BoxParams, stock?: string, heightSecond = false) => {
    const [a, b, c] = pickBasicDimensions(drawn(params, stock), 'outside', params).map(({ valueMm }) => measuredDimensionValue(valueMm, params.unit));
    return heightSecond ? [a, c, b] : [a, b, c];
};

const RIGID: Record<number, BoxParams['style']> = { 360090: 'rigid-luxury-360090', 360130: 'rigid-flip-top-luxury', 366012: 'rigid-box-with-lid', 360151: 'rigid-luxury-360151' };

/** Info panels read on Pacdora: [style, stock, Manufacture size and board, inner, outer]. */
type Info = [BoxParams['style'], string | undefined, number[], number[], number[], Partial<BoxParams>?];
const READ: Info[] = [
    ...bookHandle.modes.map(({ info, typed }): Info => ['rigid-book-handle', undefined, [...info.manufacture, typed[3]], info.inner, info.outer]),
    ...lotionBox.modes.map(({ info, typed }): Info => ['rigid-lotion-flip-top', undefined, [...info.manufacture, typed[3]], info.inner, info.outer]),
    ...lotionBox.info.map(({ size, inner, outer }): Info => ['rigid-lotion-flip-top', undefined, size, inner, outer]),
    ...[...rigidModes.modes.map((row) => ({ ...row, size: row.manufacture, board: row.typed[3] })), ...rigidModes.largest].map(({ template, size, board, inner, outer }): Info => [RIGID[template], undefined, [...size, board], inner, outer]),
    ...(lockEnd.info as [number[], string, number, number[], number[]][]).map(([size, stock, t, inner, outer]): Info => ['lock-end', stock, [...size, t], inner, outer]),
    ['flip-top-fixed', 'corrugated-e', [333, 101, 41, 1.5], [301, 69, 39], [334, 103.5, 42]],
    ['flip-top-fixed', 'corrugated-e', [600, 300, 100, 1.5], [568, 268, 98], [601, 302.5, 101]],
    ['flip-top-fixed', 'corrugated-b', [600, 300, 100, 3], [556, 266, 96], [602, 305, 102]],
    ['flip-top-fixed', 'corrugated-b', [200, 140, 45, 3], [156, 106, 41], [202, 145, 47]],
    ['flip-top-fixed', 'corrugated-c', [200, 140, 45, 4], [155, 105, 40], [203, 146, 48]],
    ['flip-top-fixed', 'white-350g', [200, 140, 45, 0.5], [179.4, 119.4, 44.4], [200.4, 140.9, 45.4]],
    ['flip-top-fixed', 'corrugated-a', [600, 252, 60, 5], [554, 216, 54], [604, 261, 64]],
    ['flip-top-fixed', 'corrugated-e', [333, 101, 41, 1.5], [291, 69, 39], [334, 103.5, 42], { flapSizes: { liner: 20 } }],
    ['flip-top-fixed', 'corrugated-e', [333, 101, 41, 1.5], [301, 79, 39], [334, 103.5, 42], { flapSizes: { platform: 10 } }],
    ['rotating-gift', 'white-350g', [100.6, 60.6, 21.1, 0.5], [100, 60, 20], [101, 61, 21.5]],
    ['rotating-gift', 'white-350g', [300.6, 200.6, 61.1, 0.5], [300, 200, 60], [301, 201, 61.5]],
    ['rotating-gift', 'corrugated-n', [100.6, 60.6, 21.1, 1], [99.6, 59.6, 19.1], [101.6, 61.6, 22.1]],
    ['rotating-gift', 'corrugated-e', [160, 100, 40, 1.5], [158, 98, 36.5], [161, 101, 41]],
    ['rotating-gift', 'corrugated-b', [100.6, 60.6, 21.1, 3], [96.6, 56.6, 15.6], [102.6, 62.6, 23.1]],
    ['rotating-gift', 'white-350g', [400.6, 60.6, 21.1, 0.5], [400, 60, 20], [401, 61, 21.5]],
    ['rotating-gift', 'corrugated-c', [400.6, 300.6, 40.1, 4], [395.6, 295.6, 33.1], [403.6, 303.6, 43.1]],
    ['rotating-gift', 'corrugated-a', [400.6, 300.6, 40.1, 5], [394.6, 294.6, 31.6], [404.6, 304.6, 44.1]],
    // 204030, BCB held at 10 mm: its room stays that of 11.
    ['six-grid', 'corrugated-bcb', [304, 204, 130, 10], [290, 190, 96], [312, 212, 138]],
];

describe('the Info rule in the size mode', () => {
    it.each(READ)('%s in %s at %j: inner %j, outer %j', (style, stock, size, inner, outer, more) => {
        for (const [sizeMode, shown] of [['inner', inner], ['outer', outer]] as [SizeMode, number[]][]) {
            const params = box(style, size, { ...more, sizeMode });
            expect(list(shownSize(params, stock))).toEqual(shown);
            const back = manufactureSize(params, { length: shown[0], width: shown[1], depth: shown[2] }, stock);
            expect(list(back)).toEqual(size.slice(0, 3));
        }
    });
});

describe('sizes typed on Pacdora as Inner and Outer', () => {
    // Its ten pieces against the page's: rigidBookHandle361030.test.ts.
    it.each(bookHandle.modes)('361030 $mode $typed', ({ mode, typed, info }) => {
        const params = typedAs(box('rigid-book-handle', typed, { sizeMode: mode as SizeMode }));
        expect(list(params)).toEqual(info.manufacture);
        expect(numbers(params, undefined, true)).toEqual(typed.slice(0, 3));
        // The same box as its Manufacture size typed as such.
        expect(drawn(params).cutPath).toBe(drawn(box('rigid-book-handle', [...info.manufacture, typed[3]])).cutPath);
    });

    // [mode, typed, the Manufacture size whose drawing it was]; on 0.5 mm white. The outer width goes to the outer length less 0.5.
    it.each([
        ['inner', [200.6, 110.6, 50.6], [221.2, 131.2, 51.2]],
        ['inner', [200, 110, 50], [220.6, 130.6, 50.6]],
        ['inner', [60, 40, 20], [80.6, 60.6, 20.6]],
        ['outer', [200, 110, 50], [197.1, 107.6, 47.6]],
        ['outer', [62.9, 42.4, 22.4], [60, 40, 20]],
        ['outer', [200, 200, 50], [197.1, 197.1, 47.6]],
    ] as [SizeMode, number[], number[]][])('128024 %s %j', (sizeMode, typed, manufacture) => {
        let params = box('gift-sleeve-128024', [100, 40, 20, 0.5], { sizeMode });
        (['length', 'width', 'depth'] as const).forEach((key, i) => (params = { ...params, ...typeSize(params, key, typed[i], 'white-350g') }));
        expect(list(params)).toEqual(manufacture);
        expect(validateParams(params, 'white-350g')).toEqual([]);
        const read = giftSleeve.sizes.find((row) => !('stock' in row) && row.input.join() === [...manufacture, 0.5].join())!;
        const { overallSize } = drawn(params, 'white-350g');
        expect([overallSize.width, overallSize.height].map((v) => Number(v.toFixed(2)))).toEqual(read.sheet);
        expect(numbers(params, 'white-350g')).toEqual(typed[1] === typed[0] ? [200, 199.5, 50] : typed);
    });
    it('128024 takes the least sizes Pacdora does', () => {
        const least = (sizeMode: SizeMode) => (['length', 'width', 'depth'] as const).map((side) => shownDimensionMin(box('gift-sleeve-128024', [200.6, 110.6, 50.6, 0.5], { sizeMode }), side, 'white-350g', false));
        expect(least('manufacture')).toEqual([60.6, 40.6, 20.6]);
        expect(least('inner')).toEqual([60, 40, 20]);
        expect(least('outer')).toEqual([62.9, 42.4, 22.4]);
    });

    it.each([['inner', [1099, 593]], ['outer', [1035, 497]]] as [SizeMode, number[]][])('204030 %s 304 x 204 x 130 on AB-flute', (sizeMode, sheet) => {
        const params = typedAs(box('six-grid', [304, 204, 130, 8], { sizeMode }), 'corrugated-ab');
        const { overallSize } = drawn(params, 'corrugated-ab');
        expect([overallSize.width, overallSize.height]).toEqual(sheet.map((v) => expect.closeTo(v, 0)));
        expect(numbers(params, 'corrugated-ab')).toEqual([304, 204, 130]);
    });
});

describe('203010 typed as Inner on Pacdora, 31 December 2026: sheet, cut and crease of both pieces', () => {
    it.each<[string, number[], number[], number[]]>([
        ['corrugated-b', [322, 204, 102, 3], [322, 204, 102], [1372, 673, 7041.33, 5216.01]],
        ['corrugated-b', [300, 204, 102, 3], [300, 204, 102], [1328, 673, 6889.33, 5040.01]],
        ['corrugated-b', [300, 204, 90, 3], [300, 204, 90], [1256, 625, 6601.33, 4944.01]],
        ['corrugated-b', [300, 200, 90, 3], [300, 200, 90], [1256, 621, 6569.33, 4916.01]],
        ['corrugated-e', [300, 200, 90, 1.5], [300, 200, 90], [1212, 592.5, 6333.59, 4748.01]],
    ])('%s %j', (stock, typed, shown, read) => {
        const params = typedAs(box('lock-end', typed, { sizeMode: 'inner' }), stock), { cut, crease, size } = ourPiece(drawn(params, stock));
        const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        expect(list(shownSize(params, stock))).toEqual(shown);
        [...size, length(cut), length(crease)].forEach((v, i) => expect(Math.abs(v - read[i])).toBeLessThan(0.06));
    });
});

describe('184130 typed as Inner and Outer on Pacdora, 31 December 2026', () => {
    // [mode, stock, typed and board, the Manufacture size on the Info panel, sheet, cut and crease]
    it.each<[SizeMode, string, number[], number[], number[]]>([
        ['inner', 'white-350g', [100.6, 60.6, 21.1, 0.5], [101.2, 61.2, 22.2], [646.44, 241.81, 4020.12, 3392.55]],
        ['inner', 'white-350g', [120, 70, 30, 0.5], [120.6, 70.6, 31.1], [765.37, 284, 4816.67, 4016.6]],
        ['inner', 'corrugated-e', [120, 70, 30, 1.5], [122, 72, 33.5], [795.41, 293, 4952.22, 4039.81]],
        ['inner', 'white-350g', [30, 30, 15, 0.5], [30.6, 30.6, 16.1], [462.11, 139.6, 2430.48, 1649.24]],
        ['outer', 'white-350g', [30, 30, 15, 0.5], [29.6, 29.6, 14.6], [442.31, 136.18, 2315.78, 1589.5]],
        ['outer', 'white-350g', [30.4, 30.4, 15.4, 0.5], [30, 30, 15], [448.27, 137, 2361.24, 1609.48]],
        ['outer', 'white-350g', [160, 100, 40, 0.5], [159.6, 99.6, 39.6], [967, 357, 6217.64, 5244.88]],
        ['outer', 'corrugated-e', [160, 100, 40, 1.5], [159, 99, 39], [955.14, 352, 6137.1, 5150.28]],
    ])('%s on %s %j', (sizeMode, stock, typed, manufacture, [w, h, cutRead, creaseRead]) => {
        const params = typedAs(box('rotating-gift', typed, { sizeMode }), stock), { cut, crease, size } = ourPiece(drawn(params, stock));
        const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        expect(list(params)).toEqual(manufacture);
        expect(list(shownSize(params, stock))).toEqual(typed.slice(0, 3));
        expect(validateParams(params, stock)).toEqual([]);
        // The allowances of pacdoraSweeps.test.ts.
        for (const [ours, read, within] of [[size[0], w, 0.02], [size[1], h, 0.02], [length(cut), cutRead, 0.15], [length(crease), creaseRead, 0.1]]) expect(Math.abs(ours - read)).toBeLessThanOrEqual(within);
    });
    it('goes through the page\'s steps: the numbers stay with the mode and the stock, and the stock goes by the numbers', () => {
        const { getState } = useEditorStore, now = () => (getState().design.source as { params: BoxParams }).params;
        const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        const mode = (sizeMode: SizeMode) => () => getState().updateParams({ sizeMode });
        const pick = (id: string, thickness: number) => () => getState().setMaterial(id as Design['material'], thickness);
        const type = (key: 'length' | 'width' | 'depth', value: number) => () => getState().updateParams(typeSize(now(), key, value, getState().design.material));
        // [step, the numbers shown, the stock after it, the last flute of the menu where it was read, sheet, cut and crease]
        const steps: [() => void, number[], string, string, number[]][] = [
            [mode('inner'), [160, 100, 22], 'white-350g', 'b', [835.81, 336.3, 5566.91, 5005.48]],
            [type('length', 159.4), [159.4, 100, 22], 'white-350g', 'e', [835.81, 335.7, 5563.31, 4995.28]],
            [type('length', 159.45), [159.45, 100, 22], 'white-350g', 'b', [835.81, 335.75, 5563.61, 4996.13]],
            [type('length', 158.9), [158.9, 100, 22], 'white-350g', 'e', [835.81, 335.2, 5560.31, 4986.78]],
            [type('length', 140), [140, 100, 22], 'white-350g', 'e', [835.81, 316.3, 5446.91, 4665.48]],
            [type('depth', 32.3), [140, 100, 32.3], 'white-350g', 'e', [917.23, 326.36, 5858.25, 4828.34]],
            [type('depth', 32.45), [140, 100, 32.45], 'white-350g', 'b', [918.5, 326.52, 5864.12, 4830.87]],
            [type('depth', 31.4), [140, 100, 31.4], 'white-350g', 'e', [909.69, 325.37, 5823.25, 4813.25]],
            [mode('manufacture'), [140, 100, 31.4], 'white-350g', '', [897.94, 323, 5761.96, 4775.94]],
            [type('depth', 60), [140, 100, 60], 'white-350g', '', [1164.82, 419, 7122.62, 5309.71]],
            [mode('outer'), [140, 100, 60], 'white-350g', '', [1159.34, 417, 7092.32, 5289.55]],
            [type('length', 159.4), [159.4, 100, 60], 'white-350g', 'b', [1159.34, 436.4, 7208.72, 5619.35]],
            [type('length', 159.45), [159.45, 100, 60], 'white-350g', 'be', [1159.34, 436.45, 7209.02, 5620.2]],
            [pick('corrugated-c', 4), [159.45, 100, 60], 'corrugated-c', '', [1109.73, 416.45, 6824.42, 5335.77]],
            [type('length', 159.4), [159.4, 100, 60], 'corrugated-b', 'b', [1127.42, 423.4, 6951.55, 5432.63]],
            [mode('inner'), [159.4, 100, 60], 'corrugated-b', '', [1225.05, 459.4, 7533.73, 5765.9]],
            [type('length', 159.45), [159.45, 100, 60], 'corrugated-b', 'be', [1225.05, 459.45, 7534.04, 5766.75]],
            [pick('corrugated-c', 4), [159.45, 100, 60], 'corrugated-c', '', [1239.95, 464.45, 7598.45, 5780.21]],
            [type('length', 160), [160, 100, 60], 'corrugated-c', '', [1239.95, 465, 7601.75, 5789.56]],
            [type('length', 159.4), [159.4, 100, 60], 'corrugated-b', '', [1225.05, 459.4, 7533.73, 5765.9]],
            [type('length', 158), [158, 100, 60], 'corrugated-b', 'b', [1225.05, 458, 7525.34, 5742.1]],
            [mode('manufacture'), [158, 100, 60], 'corrugated-b', '', [1154.82, 432, 7107.99, 5509.63]],
        ];
        getState().loadDesign({ ...getState().design, material: 'white-350g', source: { kind: 'parametric', params: box('rotating-gift', [160, 100, 22, 0.5]) } });
        const off = steps.flatMap(([step, shown, stock, last, read], i) => {
            step();
            const material = getState().design.material, { cut, crease, size } = ourPiece(drawn(now(), material));
            const top = ['n', 'f', 'e', 'b', 'c', 'be', 'a'].filter((f) => boxStock(now(), `corrugated-${f}`) === 'on').pop();
            const ours = [...size, length(cut), length(crease)], numbers = list(shownSize(now(), material));
            const same = material === stock && (!last || top === last) && numbers.every((v, k) => Math.abs(v - shown[k]) < 1e-6) && ours.every((v, k) => Math.abs(v - read[k]) <= [0.02, 0.02, 0.15, 0.1][k]);
            return same ? [] : [`${i}: ${material} up to ${top}, ${numbers.join(' x ')}, ${ours.map((v) => v.toFixed(2)).join(' ')} for ${stock} ${last} ${read.join(' ')}`];
        });
        expect(off).toEqual([]);
    });
    it('takes the least sizes Pacdora does', () => {
        const least = (sizeMode: SizeMode) => (['length', 'width', 'depth'] as const).map((side) => shownDimensionMin(box('rotating-gift', [100.6, 60.6, 21.1, 0.5], { sizeMode }), side, 'white-350g'));
        expect([least('manufacture'), least('inner'), least('outer')]).toEqual([[30.6, 30.6, 15.6], [30, 30, 15], [30.4, 30.4, 15.4]]);
    });
    it('brings a size over the most down to 2000 as Inner and to 2000.4 or 2004 as Outer, and keeps a larger one left from another mode', () => {
        const { getState } = useEditorStore, now = () => (getState().design.source as { params: BoxParams }).params, stock = () => getState().design.material;
        const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        const mode = (sizeMode: SizeMode) => () => getState().updateParams({ sizeMode });
        // 9999 typed: the form takes its own most instead.
        const over = (key: 'length' | 'width' | 'depth') => () => getState().updateParams(typeSize(now(), key, Math.min(9999, shownDimensionMax(now(), key, stock())!), stock()));
        const [L, W, H] = [over('length'), over('width'), over('depth')];
        // [step, the numbers shown, sheet, cut, crease and bleed line]
        const steps: [() => void, number[], number[]][] = [
            [mode('inner'), [100.6, 60.6, 21.1], []],
            [L, [2000, 60.6, 21.1], [646.44, 2141.21, 15416.52, 35682.35, 10429.43]],
            [W, [2000, 2000, 21.1], [10299.77, 4066.6, 68942.88, 66601.41, 56194.75]],
            [H, [2000, 2000, 2000], [28108.49, 10044, 169684.66, 102218.86, 131342.75]],
            [mode('outer'), [2000, 2000, 2000], [28088.97, 10037, 169567.86, 102156.8, 131252.23]],
            [L, [2000.4, 2000, 2000], [28088.97, 10037.4, 169570.27, 102163.61, 131253.83]],
            [W, [2000.4, 2000.4, 2000], [28090.08, 10037.4, 169576.7, 102168.24, 131258.38]],
            [H, [2000.4, 2000.4, 2000.4], [28094.54, 10039, 169598.5, 102177.16, 131277.08]],
            [() => getState().setMaterial('corrugated-a', 5), [2000.4, 2000.4, 2000.4], [28030.34, 10016, 169068.34, 101761.21, 131038.41]],
            [L, [2004, 2000.4, 2000.4], [28030.34, 10019.6, 169089.94, 101822.41, 131052.81]],
            [W, [2004, 2004, 2000.4], [28040.39, 10019.6, 169154.33, 101864.09, 131099.59]],
            [H, [2004, 2004, 2004], [28080.54, 10034, 169372.02, 101944.4, 131274.08]],
            [mode('inner'), [2004, 2004, 2004], [28247.88, 10094, 170368.06, 102509.07, 132050.41]],
            [L, [2000, 2004, 2004], [28247.88, 10090, 170344.09, 102441.07, 132034.42]],
            [W, [2000, 2000, 2004], [28236.73, 10090, 170256.56, 102394.79, 131974.45]],
            [H, [2000, 2000, 2000], [28192.1, 10074, 170034.09, 102305.52, 131790.3]],
        ];
        const start = (params: BoxParams, material: string) => getState().loadDesign({ ...getState().design, material: material as Design['material'], source: { kind: 'parametric', params } });
        start(box('rotating-gift', [100.6, 60.6, 21.1, 0.5]), 'white-350g');
        steps.forEach(([step, shown, read], i) => {
            step();
            const result = drawn(now(), stock()), { cut, crease, size } = ourPiece(result);
            expect(list(shownSize(now(), stock())), `step ${i}`).toEqual(shown);
            // The page measures its rounds one and a half to two and a half parts in ten thousand long: up to 0.25 mm in 170 m of cut here.
            const off = [...size, length(cut), length(crease), length(pathLines([result.bleedPath]))].map((v, k) => Math.abs(v - (read[k] ?? v)));
            expect(off.every((v, k) => v <= [0.02, 0.02, Math.max(0.15, 1.6e-6 * (read[2] ?? 0)), 0.1, 0.15][k]), `step ${i}: ${off.map((v) => v.toFixed(3))}`).toBe(true);
        });
        // A design saved over the most opens as it was saved.
        for (const sizeMode of ['inner', 'outer'] as const) {
            const saved = typedAs(box('rotating-gift', [2003.5, 2003, 2002, 5], { sizeMode }), 'corrugated-a');
            start(saved, 'corrugated-a');
            expect(now()).toEqual(saved);
            expect(validateParams(now(), stock())).toEqual([]);
        }
    });
});

describe('360090, 360130, 366012 and 360151 on Pacdora, 31 December 2026: every piece', () => {
    type Piece = { size: number[]; cut: number; crease: number; bleed?: number[] };
    const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
    /** The allowances of pacdoraSweeps.test.ts; the cut and the crease 0.02 in a thousand on the largest boxes. */
    const asRead = (params: BoxParams, read: Piece[]) => {
        const result = drawn(params);
        expect(result.parts).toHaveLength(read.length);
        const far = read.flatMap((piece, i) => {
            const part = result.parts![i], { cut, crease, size } = ourPiece(result, part), line = pathLines([result.partPaths![part]!.bleedPath]);
            const off: [string, number, number, number][] = [
                ['wide', size[0], piece.size[0], 0.02], ['high', size[1], piece.size[1], 0.02],
                ['cut', length(cut), piece.cut, Math.max(0.15, piece.cut * 2e-5)], ['crease', length(crease), piece.crease, Math.max(0.1, piece.crease * 2e-5)],
                ['bleed', length(line), piece.bleed?.[4] ?? 0, Math.max(0.15, (piece.bleed?.[4] ?? 0) * 2e-5)],
            ];
            return off.filter(([, ours, theirs, within]) => Math.abs(ours - theirs) > within).map(([what, ours, theirs]) => `${part} ${what} ${ours} against ${theirs}`);
        });
        expect(far).toEqual([]);
    };
    const order = (template: number, [l, w, h]: number[]) => (template === 360130 ? [w, h, l] : [l, h, w]);

    it.each(rigidModes.modes)('$template $mode $typed', ({ template, mode, typed, manufacture, pieces }) => {
        const params = typedAs(box(RIGID[template], typed, { sizeMode: mode as SizeMode }));
        expect([list(params), list(shownSize(params)), validateParams(params)]).toEqual([manufacture, typed.slice(0, 3), []]);
        expect(numbers(params)).toEqual(order(template, typed));
        asRead(params, pieces);
        // The same box as its Manufacture size typed as such, which shows that size.
        const plain = box(RIGID[template], [...manufacture, typed[3]]);
        expect(numbers(plain)).toEqual(order(template, manufacture));
        expect(drawn(params).cutPath).toBe(drawn(plain).cutPath);
    });
    it.each(rigidModes.largest)('$template $size on $board mm: the largest size stays with a thinner board', ({ template, size, board, pieces }) => {
        const params = box(RIGID[template], [...size, board]);
        expect(validateParams(params)).toEqual([]);
        asRead(params, pieces);
    });
    it('a size typed is still brought down to the most of the board it is typed on', () => {
        const most = (template: number, t: number) => (['length', 'width', 'depth'] as const).map((side) => formDimensionMax(box(RIGID[template], [300, 300, 200, t]), side));
        expect([most(360130, 4), most(360130, 2), most(360130, 1.5)]).toEqual([[2008, 2000, 1000], [2004, 2000, 1000], [2003, 2000, 1000]]);
        expect([most(360151, 4), most(360151, 2), most(360151, 1.5)]).toEqual([[2008, 2012, 2012], [2004, 2006, 2006], [2003, 2004.5, 2004.5]]);
    });
    /** The numbers shown set on the box in one go, as the page holds them, whatever its board could take before. */
    const shownAs = (template: number, mode: string, typed: number[], more: Partial<BoxParams> = {}) => typedAs(box(RIGID[template], typed, { sizeMode: mode as SizeMode, ...more }));
    const far = (params: BoxParams, read: number[][]) => {
        const result = drawn(params);
        expect(result.parts).toHaveLength(read.length);
        return read.flatMap((piece, i) => {
            const part = result.parts![i], { cut, crease, size } = ourPiece(result, part);
            return [size[0], size[1], length(cut), length(crease)].flatMap((ours, k) => (
                Math.abs(ours - piece[k]) > (k < 2 ? 0.02 : Math.max(k === 2 ? 0.15 : 0.1, piece[k] * 2e-5)) + 1e-9 ? [`${part} ${['wide', 'high', 'cut', 'crease'][k]} ${ours} against ${piece[k]}`] : []));
        });
    };
    it.each(rigidModes.limits as { template: number; mode: string; typed: number[]; pieces: number[][] }[])('$template $mode $typed: at the limits, on the thick boards and with numbers left from before', ({ template, mode, typed, pieces }) => {
        const params = shownAs(template, mode, typed);
        expect([list(shownSize(params)), validateParams(params), far(params, pieces)]).toEqual([typed.slice(0, 3), [], []]);
    });
    it.each(rigidModes.lowOutline)('360151 as Outer $typed: the paper outside the interior box, point for point', ({ typed, path }) => {
        const result = drawn(shownAs(360151, 'outer', typed)), ours = ourPiece(result, result.parts![2]).cut;
        const page = [...path.matchAll(/[ML]([\d.]+),([\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
        const off = (p: { x: number; y: number }, [a, b]: typeof ours[number]) => {
            const [dx, dy] = [b.x - a.x, b.y - a.y], k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
        };
        expect(page.length).toBeGreaterThan(20);
        // The page has points in the middle of a straight line too: its points on our lines, and each of our corners one of its points.
        expect([page.filter((p) => !ours.some((line) => off(p, line) < 0.03)), ours.flat().filter((p) => !page.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.03))]).toEqual([[], []]);
    });
    it('offers the board the page offers at every size read, by the numbers shown', () => {
        const wrong = (rigidModes.tops as [number, string, number[], number][]).filter(([template, mode, typed, top]) => rigidBoardRange(shownAs(template, mode, typed))!.max !== top);
        expect(wrong).toEqual([]);
    });
    it.each(rigidModes.inches)('$template $mode $typed in', ({ template, mode, typed, pieces }) => {
        const params = shownAs(template, mode, typed, { unit: 'in', rigid: { boardThickness: typed[3], turnIn: 20 / 25.4 } as BoxParams['rigid'] });
        expect([validateParams(params), far(params, pieces)]).toEqual([[], []]);
    });
    /** 1 typed into each field, 31 December 2026: Inner and Outer on the board drawn. */
    it.each([
        [360090, 'inner', 2, [40, 30, 20]], [360090, 'outer', 0.5, [40, 30, 20]], [360151, 'inner', 1, [50, 50, 25]], [360151, 'outer', 1, [50, 50, 25]],
        [360130, 'inner', 1, [40, 40, 20]], [360130, 'outer', 0.5, [41, 41, 21]], [360130, 'outer', 2, [44, 44, 24]], [366012, 'inner', 0.5, [40, 30, 20]], [366012, 'outer', 0.5, [42, 32, 21]],
    ] as const)('%s %s on %s mm: the least numbers typed', (template, mode, t, least) => {
        const at = shownAs(template, mode, [300, 200, 100, t]);
        expect((['length', 'width', 'depth'] as const).map((side) => shownDimensionMin(at, side))).toEqual(least);
        let params = at;
        for (const side of ['length', 'width', 'depth'] as const) params = raisedToLeast({ ...params, ...typeSize(params, side, shownDimensionMin(params, side)) });
        expect(validateParams(params)).toEqual([]);
        expect(drawn(params).cutPath).not.toMatch(/NaN|Infinity/);
    });
});

describe('the size mode in the editor', () => {
    const store = useEditorStore.getState, original = store().design;
    const load = (params: BoxParams, material: Design['material']) => {
        store().loadDesign({ ...original, material, source: { kind: 'parametric', params } });
        useEditorStore.temporal.getState().clear();
    };
    const now = () => { const { source } = store().design; return (source as { params: BoxParams }).params; };
    const shown = () => list(shownSize(now(), store().design.material));
    beforeEach(() => load(box('rigid-book-handle', [184, 104, 33.6, 2]), original.material));

    it('keeps the numbers typed when the mode changes, one step to undo', () => {
        const before = now();
        expect(sizeModeOf(before)).toBe('manufacture');
        store().updateParams({ sizeMode: 'inner' });
        expect(list(now())).toEqual([188, 108, 35.6]);
        store().updateParams({ sizeMode: 'outer' });
        expect([list(now()), shown()]).toEqual([[171, 97.5, 27.1], [184, 104, 33.6]]);
        store().updateParams({ sizeMode: 'manufacture' });
        expect(list(now())).toEqual([184, 104, 33.6]);
        for (let i = 0; i < 3; i++) useEditorStore.temporal.getState().undo();
        expect(now()).toEqual(before);
    });

    // Read on 361030: the numbers stayed when the board changed, from 2 to 3 mm in Inner and from 3 to 2 in Outer.
    it.each([['inner', [200, 150, 60], 2, 3, [206, 156, 63]], ['outer', [300, 220, 90], 3, 2, [287, 213.5, 83.5]]] as [SizeMode, number[], number, number, number[]][])('keeps the numbers typed in %s when the board changes', (sizeMode, typed, from, to, manufacture) => {
        load(typedAs(box('rigid-book-handle', [...typed, from], { sizeMode })), original.material);
        store().updateParams(withBoard(now(), to));
        expect([boardThickness(now()), shown(), list(now())]).toEqual([to, typed, manufacture]);
    });

    it.each(rigidModes.modes.filter((row, i, all) => i && row.mode === all[i - 1].mode && row.template === all[i - 1].template && row.typed[3] !== all[i - 1].typed[3]).map((row) => [row.template, row.mode as SizeMode, row] as const))('%i keeps the numbers typed in %s when the board changes', (template, sizeMode, { typed, manufacture }) => {
        load(typedAs(box(RIGID[template], [...typed.slice(0, 3), 2], { sizeMode })), original.material);
        store().updateParams(withBoard(now(), typed[3]));
        expect([boardThickness(now()), shown(), list(now())]).toEqual([typed[3], typed.slice(0, 3), manufacture]);
    });

    it('360090: a height typed to the hundredth comes back as typed, in mm and in inches', () => {
        load(box('rigid-luxury-360090', [300, 200, 60, 2], { sizeMode: 'inner' }), original.material);
        for (const [typed, stored] of [[100, 52], [99.99, 51.995], [100.01, 52.005]]) {
            store().updateParams(typeSize(now(), 'depth', typed));
            expect([now().depth, shown()[2], numbers(now())[1]]).toEqual([stored, typed, typed]);
        }
        const inch = (v: number) => convertStoredDimension(v, 'mm', 'in'), p = now();
        store().updateParams({ unit: 'in', length: inch(p.length), width: inch(p.width), depth: inch(p.depth), thickness: inch(2), rigid: { boardThickness: inch(2), turnIn: inch(20) } });
        store().updateParams(typeSize(now(), 'depth', 4.3333));
        expect([shown()[2], numbers(now())[1]]).toEqual([4.3333, 4.3333]);
    });

    // 36101108, 31 December 2026: Outer 160 x 150 x 60 is offered 4 mm, though its tray is 153.7 long; 159 is offered 3.
    it('keeps the board the numbers shown can have, and takes a thinner one where they cannot', () => {
        load(box('rigid-lotion-flip-top', [160, 150, 60, 4]), original.material);
        store().updateParams({ sizeMode: 'outer' });
        expect([shown(), boardThickness(now())]).toEqual([[160, 150, 60], 4]);
        expect(validateParams(now())).toEqual([]);
        store().updateParams(typeSize(now(), 'length', 159));
        expect([shown(), boardThickness(now())]).toEqual([[159, 150, 60], 3]);
        expect(validateParams(now())).toEqual([]);
    });

    /** 361030, 31 December 2026: 1 and 9999 typed in Inner and Outer, the tray's board [size typed, board, across, down], and the top of the range beside Custom thickness. */
    it.each([
        ['inner', [[50, 50, 25], 0.5, 102, 102], 1], ['inner', [[184, 104, 25], 0.5, 236, 156], 3], ['inner', [[184, 104, 100], 2, 392, 312], 4], ['inner', [[300, 100, 100], 2, 508, 308], 4],
        ['inner', [[160, 104, 100], 2, 368, 312], 3], ['inner', [[160, 104, 100], 1, 364, 308], 3], ['inner', [[161, 104, 100], 1, 365, 308], 4], ['inner', [[50, 104, 100], 1, 254, 308], 1],
        ['inner', [[2000, 100, 100], 2, 2208, 308], 4], ['inner', [[2000, 2000, 25], 2, 2058, 2058], 5], ['inner', [[2000, 50, 25], 2, 2058, 108], 3], ['inner', [[2000, 104, 2000], 0.5, 6002, 4106], 4],
        ['outer', [[161, 104, 100], 1, 339, 290.5], 4], ['outer', [[160, 104, 100], 1, 338, 290.5], 3], ['outer', [[50, 104, 100], 1, 228, 290.5], 1], ['outer', [[50, 50, 25], 1, 78, 86.5], 1],
        ['outer', [[2000, 50, 25], 1, 2028, 86.5], 3], ['outer', [[2000, 2000, 25], 1, 2028, 2036.5], 5], ['outer', [[2000, 300, 2000], 1, 5978, 4286.5], 4],
    ] as [SizeMode, [number[], number, number, number], number][])('361030 as %s %j: the board goes to %s', (sizeMode, [size, t, across, down], top) => {
        load(box('rigid-book-handle', [184, 104, 42, 0.5]), original.material);
        store().updateParams({ sizeMode });
        (['length', 'width', 'depth'] as const).forEach((key, i) => {
            const [least, most] = [shownDimensionMin(now(), key), shownDimensionMax(now(), key)!], asked = size[i] === [50, 50, 25][i] ? 1 : size[i] === 2000 ? 9999 : size[i];
            store().updateParams(typeSize(now(), key, Math.max(least, Math.min(most, asked))));
        });
        store().updateParams(withBoard(now(), t));
        expect([shown(), boardThickness(now()), rigidBoardRange(now())]).toEqual([size, t, { min: 0.5, max: top }]);
        expect(validateParams(now())).toEqual([]);
        expect(ourPiece(drawn(now()), 'base-board').size).toEqual([across, down]);
    });

    it('keeps the numbers when the unit, the stock or a flap that the rule goes by changes', () => {
        load(typedAs(box('flip-top-fixed', [300, 100, 40, 1.5], { sizeMode: 'inner' }), 'corrugated-e'), 'corrugated-e');
        expect(list(now())).toEqual([332, 132, 42]);
        store().setMaterial('corrugated-b', 3);
        expect([now().thickness, shown()]).toEqual([3, [300, 100, 40]]);
        store().setFlapSize('liner', 20);
        expect([list(now())[0], shown()]).toEqual([344, [300, 100, 40]]);
        const inch = (v: number) => convertStoredDimension(v, 'mm', 'in'), p = now();
        store().updateParams({ unit: 'in', length: inch(p.length), width: inch(p.width), depth: inch(p.depth), thickness: inch(p.thickness), flapSizes: { liner: inch(20) } });
        expect(shown()).toEqual([300, 100, 40].map((v) => Number((v / 25.4).toFixed(4))));
        store().updateParams(typeSize(now(), 'length', 12, store().design.material));
        expect(shown()[0]).toBe(12);
    });

    it('survives saving and sharing: the mode is a plain field of the box', () => {
        store().updateParams({ sizeMode: 'inner' });
        const saved = JSON.parse(JSON.stringify(store().design)) as Design;
        load(box('rigid-book-handle', [100, 100, 50, 1]), original.material);
        store().loadDesign(saved);
        expect([sizeModeOf(now()), shown(), list(now())]).toEqual(['inner', [184, 104, 33.6], [188, 108, 35.6]]);
    });

    it('says a limit in the numbers of the mode', () => {
        const params = box('flip-top-fixed', [2001, 300, 100, 3], { sizeMode: 'inner', measuredEditorStock: 'corrugated-b' });
        expect(validateParams(params)).toContain('Length must be between -24 and 1956 mm.');
        expect(validateParams({ ...params, sizeMode: undefined })).toContain('Length must be between 20 and 2000 mm.');
        // 361030's own go by the numbers typed.
        expect(validateParams(box('rigid-book-handle', [2005, 300, 100, 2], { sizeMode: 'inner' }))).toContain('Length must be between 20 and 2000 mm.');
        expect(validateParams(box('rigid-book-handle', [2004, 300, 100, 2], { sizeMode: 'inner' }))).toEqual([]);
    });

    it('does nothing on a box without the mode', () => {
        const other = box('rigid-square-drawer', [200, 150, 42, 2]);
        expect(hasSizeMode(other)).toBe(false);
        load({ ...other, sizeMode: 'inner' }, original.material);
        store().updateParams({ length: other.length + 10 });
        expect([sizeModeOf(now()), list(now()), shown()]).toEqual(['manufacture', [other.length + 10, other.width, other.depth], [other.length + 10, other.width, other.depth]]);
    });
});

/** One sitting on Pacdora's page of 150440, 31 December 2026, step by step: the three numbers printed, then sheet, cut, crease and bleed line. */
describe('150440 in its size modes, and what stays once a size in Flap Details is typed', () => {
    const { getState } = useEditorStore, now = () => (getState().design.source as { params: BoxParams }).params;
    const type = (key: 'length' | 'width' | 'depth', value: number) => {
        const stock = getState().design.material;
        getState().updateParams(typeSize(now(), key, Math.max(value, shownDimensionMin(now(), key, stock)), stock));
    };
    const size = (length: number, width: number, depth: number) => { type('length', length); type('width', width); type('depth', depth); };
    /** 9999 typed: the form brings it down to the most. */
    const most = (key: 'length' | 'width' | 'depth') => type(key, Math.min(9999, shownDimensionMax(now(), key, getState().design.material)!));
    const mode = (sizeMode: SizeMode) => getState().updateParams({ sizeMode });
    const stock = (id: string, thickness: number) => getState().setMaterial(id as Design['material'], thickness);
    const steps: [string, () => void, number[], number[]][] = [
        ['Outer 310 x 100 x 40', () => { mode('outer'); size(310, 100, 40); }, [310, 100, 40], [765, 310.5, 3175.13, 2376, 2265.88]],
        ['Inner', () => mode('inner'), [310, 100, 40], [843, 388.5, 3589.17, 2822, 2586.94]],
        ['length 300', () => type('length', 300), [300, 100, 40], [823, 388.5, 3539.17, 2774, 2546.94]],
        ['B-flute', () => stock('corrugated-b', 3), [300, 100, 40], [846, 397, 3599.35, 2808, 2606.74]],
        ['E-flute again', () => stock('corrugated-e', 1.5), [300, 100, 40], [823, 388.5, 3539.17, 2774, 2546.94]],
        ['Liner 20: the other flap sizes stay from here on', () => getState().setFlapSize('liner', 20), [300, 100, 40], [843, 388.5, 3559.17, 2814, 2586.94]],
        ['Liner 15, Outer', () => { getState().setFlapSize('liner', 15); mode('outer'); }, [300, 100, 40], [745, 310.5, 3135.7, 2348, 2236.46]],
        ['Outer 400 x 100 x 60', () => size(400, 100, 60), [400, 100, 60], [1025, 370.5, 4104.52, 2868, 3332.35]],
        ['width 150', () => type('width', 150), [400, 150, 60], [1025, 470.5, 4304.52, 3268, 3532.35]],
        ['350 g white', () => stock('white-350g', 0.5), [400, 150, 60], [1034.6, 476.5, 4374.06, 3327.8, 3605.32]],
        ['Liner 10', () => getState().setFlapSize('liner', 10), [400, 150, 60], [1034.6, 476.5, 4394.06, 3327.8, 3605.32]],
        ['Inner 400 x 150 x 60', () => mode('inner'), [400, 150, 60], [1080.6, 542.5, 4629.76, 3669.8, 3837.02]],
        ['the least length: the height comes down too', () => type('length', 10), [80, 150, 20], [280.6, 422.5, 1876.19, 2024.4, 1491.92]],
        ['width 60', () => type('width', 60), [80, 60, 20], [280.6, 242.5, 1516.19, 1304.4, 1131.92]],
        ['the least width', () => type('width', 10), [80, 40, 20], [280.6, 202.5, 1436.19, 1144.4, 1051.92]],
        ['Outer: the numbers rise to its least', () => mode('outer'), [80.4, 40.9, 20.4], [237, 139.5, 1185.36, 793, 836.88]],
        ['Manufacture', () => mode('manufacture'), [80.4, 40.9, 20.1], [238.2, 141.6, 1193.86, 802.8, 843.79]],
    ];
    /** The box with no size in Flap Details typed, the same day. */
    const untouched: typeof steps = [
        ['Manufacture 400 x 150 x 60 on E-flute', () => size(400, 150, 60), [400, 150, 60], [1031, 478.5, 4610.92, 3346, 3190.77]],
        ['length 100', () => type('length', 100), [100, 150, 25], [291, 373.5, 1828.56, 1736, 1408.26]],
        ['length 400: the height does not come back', () => type('length', 400), [400, 150, 25], [891, 373.5, 3328.56, 3136, 2608.26]],
        ['350 g white', () => { stock('white-350g', 0.5); size(400, 150, 60); getState().setFlapSize('bleed', 3); }, [400, 150, 60], [1037, 479.5, 4685.45, 3391, 3216.81]],
        ['Inner', () => mode('inner'), [400, 150, 60], [1080.6, 522.5, 4896.82, 3657.8, 3392.98]],
        ['Inner, length 100', () => type('length', 100), [100, 150, 25], [340.6, 417.5, 2110.83, 2047.8, 1606.84]],
        ['length 120', () => type('length', 120), [120, 150, 25], [380.6, 417.5, 2210.83, 2139.8, 1686.84]],
        ['the least length', () => type('length', 10), [80, 150, 20], [280.6, 402.5, 1829.14, 1921.8, 1445.14]],
        ['the least width', () => type('width', 10), [80, 40, 20], [280.6, 182.5, 1389.14, 1041.8, 1005.14]],
    ];
    /** The most typed in each mode, the same day. A number the reading tool hid is null; so are those of the last step but five, where the page printed the Outer ones. */
    const largest: [string, () => void, (number | null)[], number[]][] = [
        ['Inner, 350 g white', () => { mode('inner'); stock('white-350g', 0.5); }, [333, 101, 41], [870.6, 367.5, 3668.3, 2835.8, 2612.37]],
        ['the most length', () => most('length'), [null, 101, 41], [4163.4, 367.5, 11901.89, 10521.4, 9197.97]],
        ['the most width', () => most('width'), [null, null, 41], [4163.4, 4124.3, 19415.49, 25548.6, 16711.57]],
        ['the most height', () => most('depth'), [null, null, null], [5978.8, 5485.85, 36059.75, 28271.7, 24285.27]],
        ['Outer', () => mode('outer'), [null, null, null], [5932.8, 5439.85, 35831.61, 27997.7, 24098.14]],
        ['Outer, the most length', () => most('length'), [2000, null, null], [5974, 5439.85, 35934.62, 28092.1, 24180.54]],
        ['Outer, the most width', () => most('width'), [2000, 2000, null], [5974, 5481.05, 36017.01, 28256.9, 24262.94]],
        ['Outer, the most height', () => most('depth'), [2000, 2000, 500], [5994.6, 5496.5, 36214.16, 28287.8, 24350.29]],
        ['B-flute', () => stock('corrugated-b', 3), [2000, 2000, 500], [5970, 5481, 35969.43, 28136, 24242.47]],
        ['Outer, length 1500: a quarter of it is the height', () => type('length', 1500), [1500, 2000, 375], [4470, 5106, 28884.69, 25054, 20157.75]],
        ['Outer, the most length on B', () => most('length'), [2000, 2000, 375], [5470, 5106, 31384.69, 27386, 22157.75]],
        ['Outer, width 1500', () => type('width', 1500), [2000, 1500, 375], [5470, 4106, 29384.69, 23386, 20157.75]],
        ['Outer, the most width on B', () => most('width'), [2000, 2000, 375], [5470, 5106, 31384.69, 27386, 22157.75]],
        ['Inner: too large, so the largest there is', () => mode('inner'), [null, null, null], [5498, 5134, 31633.52, 27474, 22284.58]],
        ['Inner 600 x 300 x 100', () => size(600, 300, 100), [600, 300, 100], [1686, 977, 8100.69, 6168, 5607.94]],
        ['Inner, the most length on B', () => most('length'), [1956, 300, 100], [4398, 977, 14880.69, 12496, 11031.94]],
        ['Inner, the most width on B', () => most('width'), [1956, 1966, 100], [4398, 4309, 21544.69, 25824, 17695.94]],
        ['Inner, the most height on B', () => most('depth'), [1956, 1966, 489], [5954, 5476, 35817.74, 28158, 24188.78]],
    ];
    it.each([['with a flap size typed', steps], ['with none', untouched], ['at the most of each mode', largest]] as [string, typeof largest][])('draws every step as the page did, %s', (_, steps) => {
        getState().loadDesign({ ...getState().design, material: 'corrugated-e', source: { kind: 'parametric', params: box('flip-top-fixed', [333, 101, 41, 1.5]) } });
        const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        /** The browser measures a round as cubic curves, 1.4e-4 of its length too long (4/3 (√2 - 1) as the handle): 0.2 mm on a flap 500 deep. */
        const onPage = (lines: { x: number; y: number }[][]) => {
            const long = ([a, b]: { x: number; y: number }[]) => Math.hypot(b.x - a.x, b.y - a.y), way = ([a, b]: { x: number; y: number }[]) => Math.atan2(b.y - a.y, b.x - a.x);
            const round = lines.filter((line, i) => [lines[i - 1], lines[i + 1]].some((next) => next && Math.abs(long(next) / long(line) - 1) < 0.01 && Math.abs(Math.sin(way(next) - way(line))) > 1e-4 && Math.abs(Math.sin(way(next) - way(line))) < 0.05));
            return length(lines) + length(round) * 1.403e-4;
        };
        const ours = steps.map(([name, step]) => {
            step();
            const material = getState().design.material, result = generateDieline({ ...now(), measuredEditorStock: material }), { cut, crease, size: sheet } = ourPiece(result);
            return [name, list(shownSize(now(), material)), [...sheet, onPage(cut), length(crease)].map((v) => Number(v.toFixed(2)))] as const;
        });
        const off = ours.flatMap(([name, shown, got], i) => {
            const [, , numbersRead, read] = steps[i];
            const same = shown.every((v, k) => numbersRead[k] === null || Math.abs(v - numbersRead[k]) < 0.011) && got.every((v, k) => Math.abs(v - read[k]) < 0.06);
            return same ? [] : [`${name}: ${shown.join(' x ')} | ${got.join(' ')} | read ${numbersRead.join(' x ')} | ${read.slice(0, 4).join(' ')}`];
        });
        expect(off).toEqual([]);
    });
});

describe('128024, 204030, 10201801 and 203010 at the most and the least of each mode, read 31 December 2026', () => {
    const { getState } = useEditorStore, now = () => (getState().design.source as { params: BoxParams }).params;
    const type = (key: 'length' | 'width' | 'depth', value: number) => {
        const id = getState().design.material;
        getState().updateParams(typeSize(now(), key, Math.min(shownDimensionMax(now(), key, id) ?? Infinity, Math.max(value, shownDimensionMin(now(), key, id))), id));
    };
    const [l, w, h] = (['length', 'width', 'depth'] as const).map((key) => (value: number) => () => type(key, value));
    const mode = (sizeMode: SizeMode) => () => getState().updateParams({ sizeMode });
    const stock = (id: string, thickness: number) => () => getState().setMaterial(id as Design['material'], thickness);
    const size = (length: number, width: number, depth: number) => () => { type('length', length); type('width', width); type('depth', depth); };
    /** [step, the numbers shown (null where the page's was not seen), cut, crease, print line] */
    type Step = [string, () => void, (number | null)[], (number | null)[], ('base without bleed' | `corrugated-${string}` | 'white-350g')?];
    const giftSleeveSteps: Step[] = [
        ['Inner', mode('inner'), [200.6, 110.6, 50.6], [3750.31, 3992.43, 3420.78]],
        ['L 9999', l(9999), [null, 110.6, 50.6], [10865.52, 25338.03, 10535.98]],
        ['W 9999', w(9999), [null, null, 50.6], [32014.91, 36550.83, 31687.73]],
        ['H 9999', h(9999), [1979.4, 1979.4, 1979.4], [80765.25, 65123.9, 74829.83]],
        ['Outer', mode('outer'), [1979.4, 1978.9, 1978.9], [80322.05, 64649, 74395.05]],
        ['Outer L 9999', l(9999), [2000, 1978.9, 1978.9], [80404.45, 64896.2, 74477.45]],
        ['Outer W 9999', w(9999), [2000, 1999.5, 1978.9], [80630.33, 65019.8, 74704.81]],
        ['Outer H 9999', h(9999), [2000, null, null], [81163.38, 65325.26, 75177.98]],
        ['Outer 200 x 110 x 50', size(200, 110, 50), [200, 110, 50], [3307.87, 3508.25, 2976.53]],
        ['Outer H as high as wide', h(9999), [200, 110, 110], [4876.74, 4369.95, 4235.34]],
        ['Outer W as wide as long', w(9999), [200, 199.5, 110], [5857.53, 4906.95, 5304.13]],
        ['Outer H again', h(9999), [200, 199.5, 199.5], [8180.88, 6234.1, 7277.71]],
        ['Inner', mode('inner'), [200, 199.5, 199.5], [8606.28, 6698.58, 7702.75]],
        ['Inner 200 x 110 x 50', size(200, 110, 50), [200, 110, 50], [3728.99, 3972.73, 3400.44]],
        ['Inner H as high as wide', h(9999), [200, 110, 110], [5304.04, 4834.44, 4689.42]],
        ['E-flute', stock('corrugated-e', 1.5), [200, 110, 110], [5638.76, 4224, 4796.09]],
        ['E L 9999', l(9999), [1968, 110, 110], [12710.76, 25440, 11868.09]],
        ['E W 9999', w(9999), [1968, 1968, 110], [39545.55, 36588, 38362.61]],
        ['E H 9999', h(9999), [1968, 1968, 1968], [81331.76, 51452, 74541.91]],
        ['E Outer', mode('outer'), [1968, null, null], [80509.01, 50730, 73835.83]],
        ['E Outer L 9999', l(9999), [2000, null, null], [80637.01, 51114, 73963.83]],
        ['E Outer W 9999', w(9999), [2000, null, null], [81083.69, 51306, 74310.17]],
        ['E Outer H 9999', h(9999), [2000, 1998.5, 1998.5], [81817.84, 51562, 75040.77]],
        ['E Outer L 1', l(1), [64, 60.5, 60.5], [2515.31, 1260.5, 2053.55]],
        ['E Outer W 1', w(1), [64, 43, 40.5], [1847.47, 1048, 1522.25]],
        ['E Outer H 1', h(1), [64, 43, 23], [1417.47, 940, 1162.4]],
    ];
    // Under the least as Outer: a side typed there holds the others at 61 or 41, and at 60 mm of Manufacture length the box is cut in 1 mm board.
    const giftSleeveLeastSteps: Step[] = [
        ['N Outer', () => { stock('corrugated-n', 1)(); mode('outer')(); }, [200.6, 110.6, 50.6], [3501.59, 3113.6, 2935.2]],
        ['W 42', w(42), [200.6, 43, 42], [2429.87, 2699.2, 2094.65]],
        ['W 150, H 100', () => { w(150)(); h(100)(); }, [200.6, 150, 100], [5222.86, 3717.2, 4409.05]],
        ['L 1', l(1), [64, 61, 61], [2527.76, 1266, 2063.06]],
        ['200 x 150 x 100', size(200, 150, 100), [200, 150, 100], [5220.46, 3710, 4406.65]],
        ['E-flute', stock('corrugated-e', 1.5), [200, 150, 100], [5202.23, 3683, 4407.7]],
        ['E W 1', w(1), [200, 43.5, 41], [2383.53, 2660, 2066.72]],
        ['E W 150, H 100', () => { w(150)(); h(100)(); }, [200, 150, 100], [5202.23, 3683, 4407.7]],
        ['E L 1', l(1), [64, 60.5, 60.5], [2515.31, 1260.5, 2053.55]],
        ['E L 200', l(200), [200, 60.5, 60.5], [3035.35, 2867, 2584.63]],
        ['E W 5', w(5), [200, 43.5, 41], [2383.53, 2660, 2066.72]],
        ['E L 10', l(10), [64, 43, 40.5], [1847.47, 1048, 1522.25]],
        ['E 200 x 50 x 23.5', size(200, 50, 23.5), [200, 50, 23.5], [2034.31, 2571.5, 1756.66]],
        ['E L 66', l(66), [66, 50, 23.5], [1498.3, 963.5, 1220.66]],
        ['E L 65: 1 mm board', l(65), [64, 49.5, 23], [1495.63, 959.5, 1211.22]],
        ['E L 70', l(70), [70, 49.5, 23.5], [1502.47, 1010, 1232.35]],
        ['E L 65.4', l(65.4), [65.4, 49.5, 23.5], [1484.07, 954.8, 1213.95]],
    ];
    /** One sitting: the bleed of 5 of the F-flute stays on the papers after it. */
    const giftSleeveStockSteps: Step[] = [
        ['Outer', mode('outer'), [200.6, 110.6, 50.6], [3329.16, 3527.95, 2997.36]],
        ['F-flute', stock('corrugated-f', 1.2), [200.6, 110.6, 50.6], [3467.9, 3087.4, 2907.28]],
        ['F 200 x 150 x 100', size(200, 150, 100), [200, 150, 100], [5178.96, 3683.8, 4373.39]],
        ['F W 1', w(1), [200, 43.9, 41.4], [2387.44, 2666.4, 2062.63]],
        ['F W 42', () => { size(200, 150, 100)(); w(42)(); }, [200, 43.9, 42], [2399.44, 2671.2, 2074.63]],
        ['F W 41.2', () => { size(200, 150, 100)(); w(41.2)(); }, [200, 43.9, 41.4], [2387.44, 2666.4, 2062.63]],
        ['F L 1', () => { size(200, 150, 100)(); l(1)(); }, [64.4, 60.9, 60.9], [2513.44, 1260.5, 2049.36]],
        ['F L 62', () => { size(200, 150, 100)(); l(62)(); }, [64.4, 61.5, 61.5], [2530.62, 1267.1, 2065.81]],
        ['F 120 x 60 x 30', size(120, 60, 30), [120, 60, 30], [1972.31, 1683.5, 1627.18]],
        ['F W 43.6', w(43.6), [120, 43.9, 30], [1787.44, 1635.2, 1507.33]],
        ['210 g white', () => { stock('white-210g', 0.27)(); size(200, 150, 100)(); }, [200, 150, 100], [5058.7, 4473.09, 4458.29]],
        ['210 g W 1', w(1), [200, 42.24, 40.2], [2372.59, 2967.79, 2044.1]],
        ['210 g L 1', () => { size(200, 150, 100)(); l(1)(); }, [62.51, 60.2, 60.2], [2492.92, 1722.24, 2070.02]],
        ['210 g 120 x 60 x 30', size(120, 60, 30), [120, 60, 30], [1929.38, 1979.1, 1690.52]],
        ['300 g white', () => { stock('white-300g', 0.42)(); size(200, 150, 100)(); }, [200, 150, 100], [5055.02, 4465.79, 4459.14]],
        ['300 g W 1', w(1), [200, 42.34, 40.3], [2362.33, 2962.57, 2043.44]],
        ['300 g L 1', () => { size(200, 150, 100)(); l(1)(); }, [62.76, 60.3, 60.3], [2493.43, 1720.02, 2070.76]],
        ['300 g 120 x 60 x 30', size(120, 60, 30), [120, 60, 30], [1925.69, 1971.8, 1686.94]],
        ['400 g white', () => { stock('white-400g', 0.55)(); size(200, 150, 100)(); }, [200, 150, 100], [5052.92, 4460.33, 4461.18]],
        ['400 g W 1', w(1), [200, 42.4, 40.4], [2361.53, 2958.95, 2043.9]],
        ['400 g L 1', () => { size(200, 150, 100)(); l(1)(); }, [62.95, 60.4, 60.4], [2498.73, 1718.92, 2072.89]],
        ['400 g 120 x 60 x 30', size(120, 60, 30), [120, 60, 30], [1915.59, 1966.34, 1683.44]],
    ];
    // One sitting on a fresh page, nothing typed in Details, step by step (31 December 2026): the 5 mm bleed of flute stays on every paper picked after it, over size edits and the size mode.
    // The heights typed on paper are exact halves of the ears' slot rule.
    const giftSleeveKeptBleedSteps: Step[] = [
        ['F-flute', stock('corrugated-f', 1.2), [200.6, 110.6, 50.6], [3635.27, 3203.2, 3052.49]],
        ['F 200 x 150 x 65.6', size(200, 150, 65.6), [200, 150, 65.6], [4529.19, 3552.4, 3816]],
        ['F H 89.6', h(89.6), [200, 150, 89.6], [5098.16, 3716.4, 4306.08]],
        ['250 g white', stock('white-250g', 0.35), [200, 150, 89.6], [4887.95, 4394.47, 4332.98]],
        ['250 g H 32.3', h(32.3), [200, 150, 32.3], [3394.78, 3580.8, 3156.85]],
        ['300 g H 37.96', () => { stock('white-300g', 0.42)(); h(37.96)(); }, [200, 150, 37.96], [3537.1, 3655.69, 3267.39]],
        ['200 g art H 63.6', () => { stock('art-200g', 0.2)(); h(63.6)(); }, [200, 150, 63.6], [4198.83, 4043.15, 3796.87]],
        ['300 g as Outer', () => { mode('outer')(); stock('white-300g', 0.42)(); }, [200, 150, 63.6], [4089.39, 3954.03, 3705.02]],
        ['300 g H 40.3', h(40.3), [200, 150, 40.3], [3496.61, 3608.53, 3226.45]],
        ['300 g H 48.3', h(48.3), [200, 150, 48.3], [3696.48, 3727.16, 3389.23]],
        ['300 g H 96.3', h(96.3), [200, 150, 96.3], [4954.92, 4410.92, 4377.83]],
        ['210 g H 95.5', () => { stock('white-210g', 0.27)(); h(95.5)(); }, [200, 150, 95.5], [4940.43, 4406.36, 4363.04]],
        ['210 g H 31.5', h(31.5), [200, 150, 31.5], [3276.44, 3497.35, 3051.8]],
        ['400 g H 30.3', () => { stock('white-400g', 0.55)(); h(30.3)(); }, [200, 150, 30.3], [3227.55, 3470.79, 3015.41]],
        ['400 g H 54.3', h(54.3), [200, 150, 54.3], [3845.36, 3810.67, 3510.52]],
        // The one paper on which rounding the least to the tenth and cutting it off differ: 60.3, not 60.2.
        ['250 g kraft', stock('kraft-250g', 0.33), [200, 150, 54.3], [3858.54, 3821.17, 3518.59]],
        ['250 g kraft H 100', h(100), [200, 150, 100], [5058.02, 4470.83, 4459.56]],
        ['250 g kraft W 1', w(1), [200, 42.26, 40.3], [2373.67, 2967.13, 2045.59]],
        ['250 g kraft L 1', () => { w(150)(); l(1)(); }, [62.59, 60.3, 40.3], [1983.92, 1426.45, 1673.69]],
        ['250 g kraft H 1', () => { l(200)(); h(1)(); }, [200, 60.3, 22.26], [2035.83, 2839.86, 1854.41]],
        ['250 g kraft 120 x 60 x 30', () => { h(30)(); w(60)(); l(120)(); }, [120, 60, 30], [1928.7, 1976.84, 1689.87]],
        ['250 g kraft 120, W 1', w(1), [120, 42.26, 30], [1770.53, 1870.4, 1514.83]],
        ['250 g kraft 120, L 1', () => { w(60)(); l(1)(); }, [62.59, 60, 30], [1699.06, 1287.92, 1460.23]],
    ];
    const giftSleevePaperSteps: Step[] = [
        ['Outer', mode('outer'), [200.6, 110.6, 50.6], [3329.16, 3527.95, 2997.36]],
        ['L 120', l(120), [120, 110.6, 50.6], [3006.76, 2560.75, 2674.96]],
        ['W 1', w(1), [120, 42.4, 40.4], [2042.05, 2000.3, 1705.19]],
        ['W 60', w(60), [120, 60, 40.4], [2200.17, 2105.9, 1881.19]],
        ['H 1', h(1), [120, 60, 22.4], [1711.09, 1870.98, 1518.75]],
        ['L 1', l(1), [62.9, 60, 22.4], [1482.69, 1185.78, 1290.35]],
        ['W 110', w(110), [62.9, 62.4, 22.4], [1506.24, 1200.18, 1314.62]],
        ['W 1 again', w(1), [62.9, 42.4, 22.4], [1322.73, 1080.18, 1112.86]],
        ['200 x 150 x 100', size(200, 150, 100), [200, 150, 100], [5052.85, 4461.67, 4518.34]],
        ['W 42', w(42), [200, 42.4, 42], [2406.57, 2984.02, 2057.19]],
        ['W 41', () => { size(200, 150, 100)(); w(41)(); }, [200, 42.4, 41], [2383.74, 2969.19, 2037.19]],
        ['L 1 from there', () => { size(200, 150, 100)(); l(1)(); }, [62.9, 60.4, 60.4], [2494.98, 1719.66, 2057.91]],
        ['L 62', () => { size(200, 150, 100)(); l(62)(); }, [62.9, 62, 62], [2548.16, 1752.99, 2104.81]],
        ['L 61.7', () => { size(200, 150, 100)(); l(61.7)(); }, [62.9, 61.7, 61.7], [2538.83, 1746.74, 2095.67]],
        ['200 g art', stock('art-200g', 0.2), [62.9, 61.7, 61.7], [2554.85, 1765.36, 2101.99]],
        ['art 200 x 150 x 100', size(200, 150, 100), [200, 150, 100], [5061.03, 4480.28, 4514.19]],
        ['art W 1', w(1), [200, 42.2, 40.2], [2375.43, 2974.74, 2026.23]],
        ['art L 1', () => { size(200, 150, 100)(); l(1)(); }, [62.4, 60.2, 60.2], [2494.8, 1728.11, 2054.92]],
    ];
    const sixGridSteps: Step[] = [
        ['Inner', mode('inner'), [304, 204, 130], [8381.95, 4022.02, 3585.7]],
        ['L 9999', l(9999), [1998, 204, 130], [28755.98, 16670.02, 14410.63]],
        ['W 9999', w(9999), [1998, 1998, 130], [43730.82, 28630.02, 25344.85]],
        ['H 9999', h(9999), [1998, 1998, 1995], [79098.07, 35651.31, 35583.38]],
        ['AAA-flute at the most', stock('corrugated-aaa', 15), [1980, 1980, 1950], [79356.49, 35453.67, 35851.53]],
        ['Outer on AAA', mode('outer'), [null, null, null], []],
        ['Outer on AAA, the most', size(9999, 9999, 9999), [2000, 2000, 2000], [78962.88, 35272.49, 35670.45]],
        ['N-flute, the least as Inner', () => { stock('corrugated-n', 1)(); mode('inner')(); size(1, 1, 1)(); }, [50, 50, 20], [1621.22, 755.61, 740.43]],
        ['Outer from the least Inner', mode('outer'), [51, 51, 21], [1545.55, 730.32, 707.1]],
        ['Outer on N, L 9999', l(9999), [2000, 51, 21], [25436.29, 15161.82, 13425.9]],
        ['Outer on N, W 9999', w(9999), [2000, 2000, 21], [41486.93, 28153.82, 24727.55]],
        ['Outer on N, H 9999', h(9999), [2000, 2000, 2000], [79038.54, 35635.02, 35565.34]],
    ];
    const sixGridStockSteps: Step[] = [
        ['AB-flute', stock('corrugated-ab', 8), [304, 204, 130], [8332.67, 3883.72, 3767.97]],
        ['Inner', mode('inner'), [304, 204, 130], [9041.5, 4121.38, 4033.74]],
        ['E-flute while Inner', stock('corrugated-e', 1.5), [304, 204, 130], [8381.95, 4022.02, 3585.7]],
        ['H 140', h(140), [304, 204, 140], [8570.36, 4059.9, 3641.36]],
    ];
    /** Low boxes on thick flute, typed in this order in one sitting (31 December 2026): what is left of a low divider, and the stock at the least height. */
    const sixGridLowSteps: Step[] = [
        ['Outer', mode('outer'), [304, 204, 130], []],
        ['L 466.7', l(466.7), [466.7, 204, 130], [10113.73, 5171.03, 4537.41]],
        ['W 282.6', w(282.6), [466.7, 282.6, 130], [10794.54, 5694.63, 4930.41]],
        ['H 1', h(1), [466.7, 282.6, null], [8695.5, 5254.02, 4358.41]],
        ['B-flute, H 1', () => { stock('corrugated-b', 3)(); h(1)(); }, [466.7, 282.6, 22], [8691.3, 5203.77, 4406.69]],
        ['C-flute, H 1', () => { stock('corrugated-c', 4)(); h(1)(); }, [466.7, 282.6, 23], [8680.48, 5173.5, 4454.28]],
        // The page's own print line falls to a speck here, 1.1 mm round; a millimetre higher it is whole again.
        ['AC-flute, H 1', () => { stock('corrugated-ac', 9)(); h(1)(); }, [466.7, 282.6, 26], [8766.26, 5096.73, null]],
        ['AC H 27', h(27), [466.7, 282.6, 27], [8776.87, 5100.73, 4552.19]],
        ['AC H 32', h(32), [466.7, 282.6, 32], [8842.71, 5117.32, 4583.08]],
        ['AC H 36', h(36), [466.7, 282.6, 36], [8917.93, 5128.61, 4608.63]],
        ['AC H 42', h(42), [466.7, 282.6, 42], [9029.34, 5147.2, 4674.46]],
        ['AC H 56', h(56), [466.7, 282.6, 56], [9348.05, 5203.67, 4749.62]],
        ['AC H 62', h(62), [466.7, 282.6, 62], [9460.17, 5230.26, 4773.62]],
        ['AC H 68', h(68), [466.7, 282.6, 68], [9572.3, 5256.85, 4797.62]],
        ['AC H 40', h(40), [466.7, 282.6, 40], [8991.32, 5141.91, 4634.31]],
        ['AC H 187.3', h(187.3), [466.7, 282.6, 187.3], [11770.71, 5714.55, 5397.85]],
        ['AA-flute', stock('corrugated-aa', 10), [466.7, 282.6, 187.3], [11735.5, 5682.96, 5408.53]],
        ['AA H 1: AC-flute, a millimetre higher than on AC itself', h(1), [466.7, 282.6, 27], [8776.87, 5100.73, 4552.19]],
        ['Inner on AC', () => { h(187.3)(); mode('inner')(); }, [466.7, 282.6, 187.3], [12819.53, 6104.08, 5800.55]],
        ['Inner H 1', h(1), [466.7, 282.6, 20], [9715.06, 5457.67, 4954.64]],
        ['Inner H 40', h(40), [466.7, 282.6, 40], [10085.43, 5547.44, 5034.64]],
        ['Inner H 60', h(60), [466.7, 282.6, 60], [10427.87, 5624.5, 5114.64]],
        ['Inner H 80', h(80), [466.7, 282.6, 80], [10790.24, 5699.57, 5210.3]],
        ['AA-flute while Inner', () => { h(187.3)(); stock('corrugated-aa', 10)(); }, [466.7, 282.6, 187.3], [12893.32, 6117.79, 5858.18]],
        ['AA H 1 while Inner: AC-flute', h(1), [466.7, 282.6, 20], [9715.06, 5457.67, 4954.64]],
        ['AC H 187.3 stays AC', h(187.3), [466.7, 282.6, 187.3], [12819.53, 6104.08, 5800.55]],
        ['AC W 1', w(1), [466.7, 50, 187.3], [10717.91, 4590.45, 4692.93]],
        ['AC L 1990', () => { w(282.6)(); l(1990)(); }, [null, 282.6, 187.3], [30993.73, 17464.48, 15705.51]],
        ['AA picked at 1990 long', stock('corrugated-aa', 10), [null, 282.6, 187.3], [31070.96, 17470.19, 15759.38]],
        ['AA L 466.7', l(466.7), [466.7, 282.6, 187.3], [12893.32, 6117.79, 5858.18]],
        ['AA H 1 from there: AC-flute too', h(1), [466.7, 282.6, 20], [9715.06, 5457.67, 4954.64]],
        ['Outer, C-flute', () => { h(187.3)(); mode('outer')(); stock('corrugated-c', 4)(); }, [466.7, 282.6, 187.3], [11827.71, 5824.61, 5325.17]],
        ['C W 1', () => { h(1)(); h(187.3)(); w(1)(); }, [466.7, null, 187.3], [9768.83, 4326.04, 4222.28]],
        ['C L 1: N-flute', l(1), [53, 53, 187.3], [4177.59, 1416.46, 1414.96]],
        ['N L 466.7', l(466.7), [466.7, 53, 187.3], [9781.91, 4413.56, 4104.76]],
        ['Manufacture 460.7 x 276.6', () => { mode('manufacture')(); w(276.6)(); l(460.7)(); }, [460.7, 276.6, 187.3], [11795.3, 5845.43, 5199.49]],
        ['Manufacture on AC', stock('corrugated-ac', 9), [460.7, 276.6, 187.3], [11882.06, 5737.14, 5430.79]],
        ['Manufacture H 1', h(1), [460.7, 276.6, null], [8953.87, 5135.91, 4620.89]],
        ['Manufacture H 46', h(46), [460.7, 276.6, 46], [9252.47, 5187.08, 4722.44]],
        ['Manufacture on A', stock('corrugated-a', 5), [460.7, 276.6, 46], [9224.22, 5239.85, 4601.8]],
        ['Manufacture on A, H 1', h(1), [460.7, 276.6, null], [8769.2, 5150.08, 4458.36]],
        ['Manufacture on A, H 27', h(27), [460.7, 276.6, 27], [8789.78, 5154.08, 4465.06]],
        ['Manufacture on A, H 31', h(31), [460.7, 276.6, 31], [8878.06, 5173.38, 4497.06]],
        ['Manufacture on C', stock('corrugated-c', 4), [460.7, 276.6, 31], [8869.68, 5183.38, 4496.44]],
        ['Manufacture on C, H 23', h(23), [460.7, 276.6, null], [8735.31, 5154.79, 4452.16]],
        ['Manufacture on C, H 26', h(26), [460.7, 276.6, 26], [8754.81, 5158.08, 4457.73]],
        // The same box as Outer 42 high: the drawing goes by the size alone, whatever mode it was typed in.
        ['Manufacture on AC, H 36', () => { stock('corrugated-ac', 9)(); h(36)(); }, [460.7, 276.6, 36], [9029.34, 5147.2, 4674.46]],
        ['Outer 216 x 116, H 1 on AC', () => { mode('outer')(); size(216, 116, 1)(); }, [216, 116, 26], [4304.71, 2151.53, 2067.28]],
        ['H 31', h(31), [216, 116, 31], [4389.28, 2168.82, 2128.88]],
        ['H 45', h(45), [216, 116, 45], [4667, 2211.3, 2202.95]],
        ['C-flute 45 high', stock('corrugated-c', 4), [216, 116, 45], [4695.62, 2334.86, 2140.4]],
        ['C H 1', h(1), [216, 116, 23], [4187.53, 2235.8, 1986.41]],
        ['C H 28', h(28), [216, 116, 28], [4305.82, 2259.09, 2022.07]],
        ['C 466.7 x 282.6 x 28', () => { w(282.6)(); l(466.7)(); }, [466.7, 282.6, 28], [8794.67, 5196.79, 4486.52]],
        ['AB-flute', stock('corrugated-ab', 8), [466.7, 282.6, 28], [8743.67, 5114.32, 4556.38]],
        ['AB H 1', h(1), [466.7, 282.6, null], [8720.91, 5108.32, 4543.15]],
        ['AB H 33', h(33), [466.7, 282.6, 33], [8840.15, 5130.91, 4587.42]],
        ['BC-flute', stock('corrugated-bc', 7), [466.7, 282.6, 33], [8852.31, 5150.91, 4596.51]],
        ['BC H 1', h(1), [466.7, 282.6, null], [8700.04, 5126.32, 4545.53]],
        ['BC H 30', h(30), [466.7, 282.6, 30], [8797.89, 5141.61, 4577.62]],
        ['A-flute', stock('corrugated-a', 5), [466.7, 282.6, 30], [8797.2, 5180.08, 4476.36]],
        ['A H 1', h(1), [466.7, 282.6, null], [8667.51, 5157.5, 4438.55]],
        ['A H 27', h(27), [466.7, 282.6, 27], [8732.31, 5166.79, 4457.42]],
        ['A W 76', w(76), [466.7, 76, 27], [7000.36, 3789.19, 3410.58]],
        ['A L 136: B-flute', l(136), [136, 76, 27], [2965.33, 1462.37, 1299.5]],
        ['B H 70', h(70), [136, 76, 70], [3809.72, 1629.79, 1545.31]],
        ['B H 31', h(31), [136, 76, 31], [3058.91, 1480.95, 1326.68]],
        ['B H 1: E-flute', h(1), [136, 76, 22], [2875.11, 1493.32, 1226.21]],
    ];
    const ampouleSteps: Step[] = [
        ['Inner', mode('inner'), [50, 50, 70], [1026.24, 669.43, 946.82]],
        ['L 9999', l(9999), [null, 50, 70], [9185.07, 8457.04, 9047.14]],
        ['W 9999', w(9999), [null, null, 70], [31812.96, 16254.63, 29760.64]],
        ['H 9999', h(9999), [1999.4, null, 1998.9], [35670.75, 23970.24, 33618.44]],
        ['W 1', w(1), [null, 20, null], [12518.04, 16052.64, 12417.12]],
        ['L 1', l(1), [40, 20, 1998.9], [4518.03, 8227.03, 4473.69]],
        ['H 1', h(1), [40, 20, 20], [560.23, 311.43, 515.89]],
        ['Outer, 1 in each', () => { mode('outer')(); size(1, 1, 1)(); }, [40.4, 20.4, 21.4], [548.15, 304.23, 505.72]],
        ['Outer L 9999', l(9999), [2000, 20.4, 21.4], [8460.21, 8130.63, 8393.13]],
        ['Outer W 9999', w(9999), [2000, 2000, 21.4], [31645, 16049.03, 29612.7]],
        ['Outer H 9999', h(9999), [2000, 2000, 2000], [35660.7, 23963.43, 33610.4]],
        ['Outer, A-flute', stock('corrugated-a', 5), [2000, 2000, 2000], [35572.72, 23852.7, 33581.39]],
        ['Inner on A: brought down by itself', mode('inner'), [1994, 1994, 1991], [35660.28, 23928.7, 33664.84]],
        ['9999 in each', size(9999, 9999, 9999), [1994, 1994, 1991], [35660.28, 23928.7, 33664.84]],
    ];
    const lockEndSteps: Step[] = [
        ['Inner', mode('inner'), [322, 204, 102], [7041.33, 5216.01, 4965.06]],
        ['L 9999', l(9999), [4978, 204, 102], [26253.33, 42464.01, 23572.09]],
        ['W 9999', w(9999), [4978, 4996, 102], [54690.52, 76702.01, 42763.85]],
        ['H 9999: the length', h(9999), [4978, 4996, 4978], [200366.54, 115710.01, 175783.59], 'base without bleed'],
        ['W 200 takes the height along', w(200), [4978, 200, 200], [30141.33, 43220.01, 25908.09]],
        ['L 300', l(300), [300, 200, 200], [9209.33, 5796.01, 7205.94]],
        ['L 150', l(150), [150, 200, 150], [6929.33, 4196.01, 5405.94]],
        ['L 300: the height does not come back', l(300), [300, 200, 150], [8009.33, 5396.01, 6005.94]],
        ['W 9999', w(9999), [300, 4996, 150], [37246.53, 39662.01, 25213.7]],
        ['H 9999: the length', h(9999), [300, 4996, 300], [43246.52, 40862.01, 28813.7]],
        ['E-flute', stock('corrugated-e', 1.5), [300, 4996, 300], [42995.18, 40682.01, 28656.32]],
        ['E L 9999', l(9999), [4988, 4996, 300], [65581.17, 78186.01, 47401.44]],
        ['E W 9999', w(9999), [4988, 4998, 300], [65589.17, 78202.01, 47409.44]],
        ['E W 300', w(300), [4988, 300, 300], [34839.6, 44652.01, 28602.16]],
        ['E L 322', l(322), [322, 300, 300], [12413.59, 7324.01, 9945.04]],
        ['E W 204', w(204), [322, 204, 204], [9261.59, 5864.01, 7257.04]],
        ['E H 102', h(102), [322, 204, 102], [6813.59, 5048.01, 4814.16]],
        ['E Manufacture', mode('manufacture'), [322, 204, 102], [6693.59, 4928.01, 4734.16]],
        ['E Manufacture L 9999', l(9999), [5000, 204, 102], [26023.6, 42352.01, 23434.16]],
        ['E Manufacture W 9999', w(9999), [5000, 5000, 102], [54445.17, 76610.01, 42633.44]],
        ['E Manufacture H 9999', h(9999), [5000, 5000, 5000], [200715.23, 115794.01, 176158.02], 'base without bleed'],
        ['E Manufacture L 322', l(322), [322, 5000, 322], [43915.18, 40946.01, 29208.32]],
    ];
    // The flute the page goes on with asks the numbers shown: at 142 long in Manufacture, 120 as Inner, B-flute goes. In the order typed, 31 December 2026.
    const B = 'corrugated-b', C = 'corrugated-c', E = 'corrugated-e', pickB = stock(B, 3);
    const lockEndStockSteps: Step[] = [
        ['B H 1', h(1), [322, 204, 22], [3781.01, 4308.01, 2811.21], B],
        ['B H 102', h(102), [322, 204, 102], [6809.33, 4996.01, 4813.06], B],
        ['Inner', mode('inner'), [322, 204, 102], [7041.33, 5216.01, 4965.06], B],
        ['H 60', h(60), [322, 204, 60], [5949.33, 4880.01, 3947.21], B],
        ['W 90', w(90), [322, 90, 60], [4912.14, 4042.01, 3467.46], B],
        ['L 130', l(130), [130, 90, 60], [3620.13, 2506.01, 2711.24], B],
        ['L 125', l(125), [125, 90, 60], [3584.13, 2466.01, 2689.66], B],
        ['L 121', l(121), [121, 90, 60], [3552.13, 2434.01, 2673.3], B],
        ['L 120.5', l(120.5), [120.5, 90, 60], [3550.13, 2430.01, 2671.3], B],
        ['L 120', l(120), [120, 90, 60], [3332.01, 2264.01, 2526.89], E],
        ['L 121 on E', l(121), [121, 90, 60], [3344.01, 2272.01, 2530.89], E],
        ['B again', pickB, [121, 90, 60], [3552.13, 2434.01, 2673.3], B],
        ['L 115', l(115), [115, 90, 60], [3296.01, 2224.01, 2506.89], E],
        ['L 105 from B at 121', () => { l(121)(); pickB(); l(105)(); }, [105, 90, 60], [3224.01, 2144.01, 2466.89], E],
        ['L 97 from B at 121', () => { l(121)(); pickB(); l(97)(); }, [97, 90, 60], [3168.01, 2080.01, 2434.89], E],
        ['L 180', l(180), [180, 90, 60], [3764.01, 2744.01, 2772.01], E],
        ['W 120', w(120), [180, 120, 60], [4045.59, 2972.01, 2902.16], E],
        ['H 45', h(45), [180, 120, 45], [3685.59, 2852.01, 2547.28], E],
        ['B-flute at H 45', pickB, [180, 120, 45], [3921.33, 3020.01, 2696.58], B],
        ['H 42', h(42), [180, 120, 42], [3849.33, 2996.01, 2609.99], B],
        ['H 41', h(41), [180, 120, 41], [3825.33, 2988.01, 2586.78], B],
        ['H 40, a third of the width', h(40), [180, 120, 40], [3801.33, 2980.01, 2563.21], B],
        ['H 39.5', h(39.5), [180, 120, 39.5], [3553.59, 2808.01, 2403.28], E],
        ['H 39 on E', h(39), [180, 120, 39], [3541.59, 2804.01, 2391.28], E],
        ['H 40 on E', h(40), [180, 120, 40], [3565.59, 2812.01, 2415.28], E],
        ['H 37 on E', h(37), [180, 120, 37], [3493.59, 2788.01, 2343.28], E],
        ['H 30 from B at 40', () => { h(40)(); pickB(); h(30)(); }, [180, 120, 30], [3223.59, 2732.01, 2175.28], E],
        ['H 29', h(29), [178, 120, 29], [3175.59, 2708.01, 2143.28], E],
        ['H 28.5', h(28.5), [178, 120, 28.5], [3123.44, 2680.01, 2111.28], E],
        ['H 1', h(1), [178, 120, 20], [2727.44, 2612.01, 1907.28], E],
        ['H 40 after it', h(40), [178, 120, 40], [3549.59, 2796.01, 2407.28], E],
        ['L 180 again', l(180), [180, 120, 40], [3565.59, 2812.01, 2415.28], E],
        ['H 39 from B at 40', () => { pickB(); h(39)(); }, [180, 120, 39], [3541.59, 2804.01, 2391.28], E],
        ['H 37 from B at 40', () => { h(40)(); pickB(); h(37)(); }, [180, 120, 37], [3493.59, 2788.01, 2343.28], E],
        ['L 205', l(205), [205, 120, 37], [3603.59, 2988.01, 2443.28], E],
        ['W 130', w(130), [205, 130, 37], [3691.59, 3060.01, 2483.28], E],
        ['H 80', h(80), [205, 130, 80], [4793.59, 3404.01, 3522.16], E],
        ['C-flute', stock(C, 4), [205, 130, 80], [5171.16, 3688.01, 3774.47], C],
        ['L 200.5', l(200.5), [200.5, 130, 80], [5137.16, 3652.01, 3756.46], C],
        ['L 200', l(200), [200, 130, 80], [4993.33, 3532.01, 3653.06], B],
        // Under 30 by its number and not in Manufacture the box shows less length at each height typed.
        ['B L 322', l(322), [322, 130, 80], [5865.33, 4508.01, 4141.06], B],
        ['B W 204', w(204), [322, 204, 80], [6513.33, 5040.01, 4439], B],
        ['B H 40', h(40), [322, 204, 40], [5149.33, 4720.01, 3467.21], B],
        ['B H 30', h(30), [322, 204, 30], [4597.33, 4640.01, 3227.21], B],
        ['B H 29', h(29), [310, 204, 29], [4493.33, 4536.01, 3155.21], B],
        ['B H 28', h(28), [298, 204, 28], [4389.33, 4432.01, 3083.21], B],
        ['B H 27.5: under 30 in Manufacture too', h(27.5), [298, 204, 27.5], [4169.01, 4284.01, 2951.21], B],
        ['B H 28 again', h(28), [286, 204, 28], [4341.33, 4336.01, 3035.21], B],
        ['B H 1', h(1), [286, 204, 20], [3701.01, 4128.01, 2723.21], B],
        ['B L 300', l(300), [300, 204, 20], [3757.01, 4240.01, 2779.21], B],
        ['B W 190', w(190), [300, 190, 20], [3677.01, 4140.01, 2723.21], B],
        ['B H 40 at 300 long', h(40), [300, 190, 40], [4941.33, 4444.01, 3323.21], B],
        ['AC-flute', stock('corrugated-ac', 9), [300, 190, 40], [5856.14, 5160.01, 4038.95], 'corrugated-ac'],
        ['AC H 24', h(24), [244, 190, 24], [4824.14, 4584.01, 3390.95], 'corrugated-ac'],
        ['AC H 23.5', h(23.5), [244, 190, 23.5], [3948.2, 3912.01, 2930.47], 'corrugated-ac'],
        ['AC H 1', h(1), [244, 190, 20], [3752.2, 3884.01, 2818.47], 'corrugated-ac'],
        ['AC H 40', h(40), [244, 190, 40], [5632.14, 4712.01, 3814.95], 'corrugated-ac'],
        ['AC L 322', l(322), [322, 190, 40], [5944.14, 5336.01, 4126.95], 'corrugated-ac'],
        ['B-flute after AC', pickB, [322, 190, 40], [5029.33, 4620.01, 3411.21], B],
        ['B H 29 at 190 wide', h(29), [310, 190, 29], [4413.33, 4436.01, 3099.21], B],
        ['E-flute at 29 high', stock(E, 1.5), [308, 190, 29], [4175.59, 4252.01, 2943.28], E],
        ['Manufacture', mode('manufacture'), [308, 190, 29], [4039.44, 4124.01, 2851.28], E],
        ['Inner again', mode('inner'), [306, 190, 29], [4167.59, 4236.01, 2935.28], E],
        ['E H 40', h(40), [306, 190, 40], [4743.59, 4324.01, 3199.28], E],
        ['E W 40', w(40), [306, 40, 40], [3406.01, 3232.01, 2584.01], E],
        ['E L 40: paper', l(40), [40, 40, 40], [1624.66, 811.21, 1406.58], 'white-350g'],
        ['White H 29.8', h(29.8), [39, 40, 29.8], [1375.86, 723.61, 1157.78], 'white-350g'],
        ['White H 29: no side stays under its least', h(29), [40, 40, 29], [1351.41, 715.21, 1134.88], 'white-350g'],
        ['White H 40', h(40), [40, 40, 40], [1624.66, 811.21, 1406.58], 'white-350g'],
        ['White L 322', l(322), [322, 40, 40], [3263.47, 2503.21, 2533.43], 'white-350g'],
        ['White W 204', w(204), [322, 204, 40], [4572.53, 3355.21, 3196.95], 'white-350g'],
        ['White H 102', h(102), [322, 204, 102], [6469.72, 3851.21, 4686.11], 'white-350g'],
    ];
    // A board as thick as the box's step takes by the numbers shown, drawn as thick as the step of its Manufacture size takes (steppedBoard).
    const lockEndOwnSteps: Step[] = [
        ['Inner', mode('inner'), [322, 204, 102], [6813.588, 5048.01, 4814.161], E],
        ['W 165', w(165), [322, 165, 102], [6473.589, 4768.01, 4658.161], E],
        ['BCB-flute picked: 9 mm by its Manufacture size', stock('corrugated-bcb', 10), [328, 165, 102], [7775.956, 5736.01, 5798.632], 'corrugated-bcb'],
        ['AA-flute picked', stock('corrugated-aa', 9), [334, 165, 102], [7779.95, 5764.01, 5805.627], 'corrugated-aa'],
        ['W 204', w(204), [334, 204, 102], [8076.146, 6028.01, 5919.243], 'corrugated-aa'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [334, 204, 102], [8273.291, 6160.01, 6069.243], 'corrugated-bcb'],
        ['L 560', l(560), [560, 204, 102], [9496.145, 7836.01, 6503.845], 'corrugated-ac'],
        ['W 300', w(300), [560, 300, 102], [10344.143, 8528.01, 6897.698], 'corrugated-ac'],
        ['H 200', h(200), [560, 300, 200], [12908.141, 9312.01, 9503.244], 'corrugated-ac'],
        ['BCB-flute picked: 11 mm', stock('corrugated-bcb', 10), [554, 300, 200], [13174.901, 9492.01, 9680.007], 'corrugated-bcb'],
        ['H 60', h(60), [554, 300, 60], [8640.145, 8144.01, 6161.698], 'corrugated-ac'],
        ['W 110', w(110), [554, 110, 60], [6978.44, 6764.01, 5095.844], 'corrugated-ac'],
        ['L 210', l(210), [210, 110, 60], [5366.439, 4012.01, 3983.244], 'corrugated-ac'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [216, 110, 60], [5482.818, 4100.01, 4098.633], 'corrugated-bcb'],
        ['W 204', w(204), [216, 204, 60], [6220.144, 4748.01, 4411.471], 'corrugated-ac'],
        ['L 322', l(322), [322, 204, 60], [6864.145, 5596.01, 4556.072], 'corrugated-ac'],
        ['H 67', h(67), [322, 204, 67], [7144.145, 5652.01, 4718.532], 'corrugated-ac'],
        ['AA-flute picked: 10 mm', stock('corrugated-aa', 9), [316, 204, 67], [7269.516, 5720.01, 4789.87], 'corrugated-aa'],
        ['L 580', l(580), [580, 204, 67], [8176.145, 7716.01, 5750.533], 'corrugated-ac'],
        ['W 200', w(200), [580, 200, 67], [8144.145, 7688.01, 5733.741], 'corrugated-ac'],
        ['AA-flute picked', stock('corrugated-aa', 9), [574, 200, 67], [8269.517, 7752.01, 5804.322], 'corrugated-aa'],
        ['L 150', l(150), [150, 200, 67], [4937.327, 3532.01, 3423.793], B],
        ['W 76', w(76), [158, 76, 67], [3726.798, 2574.01, 2849.595], B],
        ['H 50', h(50), [158, 76, 50], [3236.013, 2388.01, 2388.007], E],
        ['H 45', h(45), [158, 76, 45], [3116.013, 2348.01, 2268.007], E],
        ['W 90', w(90), [158, 90, 45], [3244.013, 2448.01, 2324.007], E],
        ['L 100', l(100), [100, 90, 45], [2828.013, 1984.01, 2089.208], E],
        ['W 51', w(51), [104, 51, 45], [2436.233, 1684.01, 1904.917], E],
        ['H 40', h(40), [104, 51, 40], [2296.233, 1624.01, 1765.823], 'corrugated-n'],
        ['W 60', w(60), [104, 60, 40], [2368.233, 1690.01, 1801.823], 'corrugated-n'],
        ['L 60', l(60), [60, 60, 40], [2048.233, 1338.01, 1622.472], 'corrugated-n'],
        ['F-flute picked: 1.2 mm', stock('corrugated-f', 1), [59, 60, 40], [2066.89, 1347.41, 1631.987], 'corrugated-f'],
        ['L 119', l(119), [119, 60, 40], [2476.233, 1810.01, 1861.823], 'corrugated-f'],
        ['W 59', w(59), [119, 59, 40], [2472.233, 1802.01, 1857.823], 'corrugated-n'],
        ['F-flute picked', stock('corrugated-f', 1), [118, 59, 40], [2482.89, 1811.41, 1867.987], 'corrugated-f'],
        ['L 110', l(110), [110, 59, 40], [2404.233, 1730.01, 1821.823], 'corrugated-f'],
        ['W 50', w(50), [110, 50, 40], [2320.233, 1666.01, 1785.823], 'corrugated-n'],
        ['F-flute picked', stock('corrugated-f', 1), [110, 50, 40], [2321.833, 1667.61, 1787.423], 'corrugated-f'],
        ['W 58', w(58), [110, 58, 40], [2400.233, 1722.01, 1817.823], 'corrugated-f'],
        ['F-flute picked', stock('corrugated-f', 1.2), [110, 58, 40], [2422.89, 1739.41, 1831.987], 'corrugated-f'],
        ['W 60', w(60), [110, 60, 40], [2430.89, 1755.41, 1839.987], 'corrugated-f'],
        ['L 130', l(130), [130, 60, 40], [2574.89, 1915.41, 1919.987], 'corrugated-f'],
        ['W 58', w(58), [130, 58, 40], [2566.89, 1899.41, 1911.987], 'corrugated-f'],
        ['L 57', l(57), [57, 58, 40], [2020.233, 1298.01, 1602.472], 'corrugated-n'],
        ['F-flute picked', stock('corrugated-f', 1), [56, 58, 40], [2038.89, 1307.41, 1611.987], 'corrugated-f'],
        ['W 60', w(60), [56, 60, 40], [2024.233, 1306.01, 1606.472], 'corrugated-n'],
        ['L 130', l(130), [130, 60, 40], [2552.233, 1898.01, 1905.823], 'corrugated-n'],
        ['E-flute picked', stock(E, 1.5), [130, 60, 40], [2660.013, 1968.01, 1972.007], E],
        ['L 40', l(40), [40, 60, 40], [1784.665, 915.21, 1486.583], 'white-350g'],
        ['L 130', l(130), [130, 60, 40], [2432.665, 1455.21, 1848.259], 'white-350g'],
        ['W 100', w(100), [130, 100, 40], [2752.665, 1663.21, 2009.934], 'white-350g'],
        ['E-flute picked', stock(E, 1.5), [130, 100, 40], [3012.013, 2256.01, 2134.839], E],
        ['L 40', l(40), [40, 100, 40], [2104.665, 1123.21, 1648.259], 'white-350g'],
        ['L 150', l(150), [150, 100, 40], [2896.665, 1783.21, 2089.934], 'white-350g'],
        ['W 76', w(76), [150, 76, 40], [2710.665, 1657.21, 1992.259], 'white-350g'],
        ['H 45', h(45), [150, 76, 45], [2830.665, 1697.21, 2112.259], 'white-350g'],
        ['B-flute picked: 2 mm', stock(B, 3), [158, 76, 45], [3198.797, 2398.01, 2324.131], B],
        ['L 610', l(610), [610, 76, 45], [5336.134, 6126.01, 4203.455], B],
        ['W 300', w(300), [610, 300, 45], [7125.328, 7756.01, 5123.212], B],
        ['H 200', h(200), [610, 300, 200], [12321.326, 8996.01, 8853.059], B],
        ['BCB-flute picked', stock('corrugated-bcb', 11), [610, 300, 200], [13582.9, 9940.01, 10088.009], 'corrugated-bcb'],
        ['10 mm typed', () => getState().updateParams({ thickness: 10 }), [610, 300, 200], [13421.52, 9824.01, 9971.368], 'corrugated-bcb'],
    ];
    const sixGridInnerOwnSteps: Step[] = [
        ['Inner', mode('inner'), [304, 204, 130], [8381.951, 4022.015, 3585.698], E],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [304, 204, 130], [9300.632, 4180.082, 4168.083], 'corrugated-bcb'],
        ['L 590', l(590), [590, 204, 130], [12487.391, 6285.082, 5876.946], 'corrugated-ac'],
        ['W 300', w(300), [590, 300, 130], [13319.395, 6925.082, 6356.947], 'corrugated-ac'],
        ['H 200', h(200), [590, 300, 200], [14654.5, 7188.155, 6742.08], 'corrugated-ac'],
        ['BCB-flute picked: 11 mm by its Manufacture size', stock('corrugated-bcb', 10), [590, 300, 198], [14781.116, 7213.86, 6815.392], 'corrugated-bcb'],
        ['W 200', w(200), [590, 200, 198], [13724.778, 6518.387, 6230.722], 'corrugated-ac'],
        ['H 150', h(150), [590, 200, 150], [12834.86, 6334.145, 5967.145], 'corrugated-ac'],
        ['AA-flute picked: 10 mm', stock('corrugated-aa', 9), [590, 200, 148], [12877.721, 6338.556, 6017.899], 'corrugated-aa'],
        ['W 350', w(350), [590, 350, 148], [14095.44, 7326.851, 6705.79], 'corrugated-aa'],
        ['L 595', l(595), [595, 350, 148], [14132.794, 7366.851, 6733.145], 'corrugated-aa'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [595, 350, 146], [14306.54, 7385.851, 6813.812], 'corrugated-bcb'],
        ['H 300', h(300), [595, 350, 300], [17135.618, 7946.585, 7635.409], 'corrugated-aa'],
        ['W 400', w(400), [595, 400, 300], [17569.621, 8280.585, 7927.407], 'corrugated-aa'],
        ['L 588', l(588), [588, 400, 300], [17466.676, 8230.585, 7896.462], 'corrugated-aa'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [588, 400, 298], [17531.207, 8240.585, 7910.14], 'corrugated-bcb'],
        ['L 304', l(304), [304, 400, 298], [14114.56, 6101.291, 6621.111], 'corrugated-aa'],
        ['W 150', w(150), [304, 150, 298], [11617.646, 4462.377, 4675.77], 'corrugated-ac'],
        ['H 130', h(130), [304, 150, 130], [8683.41, 3791.082, 3771.141], 'corrugated-ac'],
        ['AA-flute picked', stock('corrugated-aa', 9), [304, 150, 128], [8758.371, 3792.788, 3829.637], 'corrugated-aa'],
        ['W 204', w(204), [304, 204, 128], [9128.1, 4143.082, 4074.058], 'corrugated-aa'],
        ['H 67', h(67), [304, 204, 67], [7969.627, 3913.894, 3742.821], 'corrugated-ac'],
        ['AA-flute picked', stock('corrugated-aa', 9), [304, 204, 65], [8038.55, 3915.599, 3797.574], 'corrugated-aa'],
        ['W 140', w(140), [304, 140, 65], [7376.886, 3479.894, 3367.833], 'corrugated-ac'],
        ['H 130', h(130), [304, 140, 130], [8585.464, 3726.493, 3717.305], 'corrugated-ac'],
        ['AA-flute picked', stock('corrugated-aa', 9), [304, 140, 130], [8639.166, 3742.493, 3742.724], 'corrugated-aa'],
        ['W 60', w(60), [304, 60, 130], [7821.755, 3211.536, 3311.513], 'corrugated-ac'],
        ['60 x 60 x 40', () => { h(40)(); l(60)(); }, [60, 60, 40], [2188.633, 968.879, 952.068], 'corrugated-n'],
        ['F-flute picked: 1.2 mm', stock('corrugated-f', 1), [60, 60, 39.6], [2194.875, 967.679, 950.497], 'corrugated-f'],
        ['L 100', l(100), [100, 60, 39.6], [2774.818, 1250.279, 1130.557], 'corrugated-f'],
        ['W 100', w(100), [100, 100, 39.6], [3123.97, 1518.279, 1420.398], 'corrugated-f'],
        ['H 33', h(33), [100, 100, 33], [2986.981, 1493.29, 1374.09], 'corrugated-n'],
        ['F-flute picked', stock('corrugated-f', 1), [100, 100, 32.6], [2991.223, 1492.09, 1373.018], 'corrugated-f'],
        ['H 50', h(50), [100, 100, 50], [3335.841, 1557.058, 1483.47], 'corrugated-f'],
        ['W 59', w(59), [100, 59, 50], [2978.306, 1283.058, 1185.971], 'corrugated-f'],
        ['L 119', l(119), [119, 59, 50], [3216.976, 1418.058, 1283.948], 'corrugated-n'],
        ['F-flute picked', stock('corrugated-f', 1), [119, 59, 49.6], [3221.218, 1416.858, 1283.705], 'corrugated-f'],
        ['W 54', w(54), [119, 54, 49.6], [3165.458, 1382.458, 1260.422], 'corrugated-n'],
        ['L 110', l(110), [110, 54, 49.6], [3036.685, 1318.958, 1208.716], 'corrugated-n'],
        ['F-flute picked', stock('corrugated-f', 1), [110, 54, 49.6], [3036.014, 1318.958, 1208.912], 'corrugated-f'],
        ['L 304', l(304), [304, 54, 49.6], [5588.303, 2692.458, 2430.727], 'corrugated-f'],
        ['W 204', w(204), [304, 204, 49.6], [6885.47, 3692.458, 3192.666], 'corrugated-f'],
        ['H 130', h(130), [304, 204, 130], [8319.233, 4001.72, 3565.715], 'corrugated-f'],
    ];
    const sixGridOuterOwnSteps: Step[] = [
        ['F-flute of 1 mm, Outer', () => { mode('inner')(); size(110, 54, 50)(); stock('corrugated-f', 1)(); size(304, 204, 130)(); mode('outer')(); }, [304, 204, 130], [8207.102, 3958.426, 3517.646], 'corrugated-f'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [304, 204, 130], [8064.746, 3711.457, 3670.307], 'corrugated-bcb'],
        ['W 152', w(152), [304, 152, 130], [7614.07, 3397.046, 3359.959], 'corrugated-aa'],
        ['BCB-flute picked: 9 mm by its Manufacture size', stock('corrugated-bcb', 10), [304, 152, 130], [7583.781, 3379.046, 3345.664], 'corrugated-bcb'],
        ['W 204', w(204), [304, 204, 130], [8096.682, 3731.457, 3688.137], 'corrugated-aa'],
        ['H 68', h(68), [304, 204, 68], [6963.585, 3503.857, 3367.541], 'corrugated-aa'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [304, 204, 68], [6933.906, 3483.857, 3352.332], 'corrugated-bcb'],
        ['H 100', h(100), [304, 204, 100], [7541.447, 3618.51, 3532.35], 'corrugated-aa'],
        ['W 130', w(130), [304, 130, 100], [6890.455, 3156.099, 3097.792], 'corrugated-ac'],
        ['L 205', l(205), [205, 130, 100], [5498.133, 2522.643, 2286.095], 'corrugated-ac'],
        ['BCB-flute picked: 3 mm', stock('corrugated-bcb', 10), [205, 130, 100], [5440.777, 2486.643, 2262.231], 'corrugated-bcb'],
        ['H 40', h(40), [205, 130, 40], [4405.68, 2318.724, 1945.615], 'corrugated-ac'],
        ['AA-flute picked', stock('corrugated-aa', 9), [205, 130, 40], [4366.645, 2298.724, 1930.398], 'corrugated-aa'],
        ['H 100', h(100), [205, 130, 100], [5498.133, 2522.643, 2286.095], 'corrugated-aa'],
        ['W 100', w(100), [205, 100, 100], [5221.78, 2348.618, 2105.504], 'corrugated-ac'],
        ['L 206', l(206), [206, 100, 100], [5240.137, 2355.118, 2116.86], 'corrugated-ac'],
        ['AA-flute picked', stock('corrugated-aa', 9), [206, 100, 100], [5198.102, 2338.618, 2097.826], 'corrugated-aa'],
        ['W 60', w(60), [206, 60, 100], [4834.894, 2098.287, 1929.048], 'corrugated-ac'],
        ['H 40', h(40), [206, 60, 40], [3802.387, 1859.224, 1642.078], 'corrugated-ac'],
        ['L 61', l(61), [61, 60, 40], [2102.893, 933.585, 915.408], E],
        ['F-flute picked', stock('corrugated-f', 1.2), [61, 60, 40], [2091.15, 926.385, 907.666], 'corrugated-f'],
        ['L 60', l(60), [60, 60, 40], [2095.215, 925.585, 909.73], 'corrugated-n'],
        ['F-flute picked', stock('corrugated-f', 1), [60, 60, 40], [2083.472, 918.385, 901.987], 'corrugated-f'],
        ['L 125', l(125), [125, 60, 40], [2966.791, 1388.085, 1212.406], 'corrugated-f'],
        ['W 90', w(90), [125, 90, 40], [3228.71, 1588.085, 1380.987], 'corrugated-f'],
        ['H 60', h(60), [125, 90, 60], [3612.406, 1663.148, 1493.42], 'corrugated-f'],
        ['B-flute picked', stock(B, 3), [125, 90, 60], [3607.948, 1606.607, 1503.2], B],
        ['L 122', l(122), [122, 90, 60], [3556.832, 1612.082, 1464.08], B],
        ['H 62', h(62), [122, 90, 62], [3592.894, 1619.376, 1472.08], B],
        ['L 205', l(205), [205, 90, 62], [4696.811, 2181.401, 2003.149], B],
        ['W 100', w(100), [205, 100, 62], [4793.252, 2249.401, 2046.728], B],
        ['H 60', h(60), [205, 100, 60], [4757.19, 2242.107, 2038.729], B],
        ['AC-flute picked: 3 mm', stock('corrugated-ac', 9), [205, 100, 60], [4556.978, 2197.787, 1945.504], 'corrugated-ac'],
        ['H 64', h(64), [205, 100, 64], [4621.039, 2213.082, 1961.504], 'corrugated-ac'],
        ['L 220', l(220), [220, 100, 64], [4961.303, 2217.063, 2252.697], 'corrugated-ac'],
        ['L 205', l(205), [205, 100, 64], [4621.039, 2213.082, 1961.504], 'corrugated-ac'],
        ['W 130', w(130), [205, 130, 64], [4897.393, 2387.107, 2142.095], 'corrugated-ac'],
        ['H 100', h(100), [205, 130, 100], [5498.133, 2522.643, 2286.095], 'corrugated-ac'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [205, 130, 100], [5440.777, 2486.643, 2262.231], 'corrugated-bcb'],
        ['H 40', h(40), [205, 130, 40], [4405.68, 2318.724, 1945.615], 'corrugated-ac'],
        ['H 42', h(42), [205, 130, 42], [4451.327, 2326.019, 1959.206], 'corrugated-ac'],
        ['L 304', l(304), [304, 130, 42], [5794.795, 2917.5, 2824.411], 'corrugated-ac'],
        ['W 204', w(204), [304, 204, 42], [6458.366, 3411.5, 3259.979], 'corrugated-ac'],
        ['H 130', h(130), [304, 204, 130], [8109.178, 3763.046, 3666.925], 'corrugated-ac'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [304, 204, 130], [8064.746, 3711.457, 3670.307], 'corrugated-bcb'],
        ['H 40', h(40), [304, 204, 40], [6420.348, 3406.205, 3219.823], 'corrugated-ac'],
        ['H 130', h(130), [304, 204, 130], [8109.178, 3763.046, 3666.925], 'corrugated-ac'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [304, 204, 130], [8064.746, 3711.457, 3670.307], 'corrugated-bcb'],
        ['BCB turned to Inner: the plain 10 mm board', mode('inner'), [304, 204, 130], [9264.25, 4160.788, 4153.759], 'corrugated-bcb'],
        ['BCB in Manufacture', mode('manufacture'), [304, 204, 130], [8363.358, 3854.546, 3809.962], 'corrugated-bcb'],
        ['BCB Inner again', mode('inner'), [304, 204, 130], [9264.25, 4160.788, 4153.759], 'corrugated-bcb'],
    ];
    // A size edit that moves the flute itself: the new one comes at the thickness of the numbers shown and is drawn at that of the Manufacture size.
    const sixGridMovedSteps: Step[] = [
        ['Outer, BCB-flute', () => { mode('outer')(); stock('corrugated-bcb', 10)(); }, [304, 204, 130], [8064.746, 3711.457, 3670.307], 'corrugated-bcb'],
        ['W 152', w(152), [304, 152, 130], [7614.07, 3397.046, 3359.959], 'corrugated-aa'],
        ['W 160', w(160), [304, 160, 130], [7704.322, 3437.457, 3435.919], 'corrugated-aa'],
        ['H 70', h(70), [304, 160, 70], [6624.471, 3203.563, 3160.131], 'corrugated-aa'],
        ['H 130', h(130), [304, 160, 130], [7704.322, 3437.457, 3435.919], 'corrugated-aa'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [304, 160, 130], [7674.031, 3419.457, 3421.623], 'corrugated-bcb'],
        ['L 318', l(318), [318, 160, 130], [7857.408, 3553.546, 3494.971], 'corrugated-aa'],
        ['W 204', w(204), [318, 204, 130], [8266.95, 3833.957, 3764.395], 'corrugated-aa'],
        ['W 154', w(154), [318, 154, 130], [7833.155, 3531.546, 3474.729], 'corrugated-ac'],
        ['W 130', w(130), [318, 130, 130], [7615.96, 3371.546, 3345.521], 'corrugated-ac'],
        ['L 205', l(205), [205, 130, 130], [6053.369, 2635.59, 2441.884], 'corrugated-ac'],
        ['L 200', l(200), [200, 130, 130], [6172.917, 2670.179, 2482.177], B],
        ['L 205', l(205), [205, 130, 130], [6256.773, 2705.179, 2511.483], B],
        ['L 118', l(118), [118, 130, 130], [5092.424, 2140.926, 2084.647], E],
        ['L 205', l(205), [205, 130, 130], [6273.11, 2757.426, 2478.13], E],
        ['BC-flute picked', stock('corrugated-bc', 7), [205, 130, 130], [6112.822, 2653.385, 2464.275], 'corrugated-bc'],
        ['L 198', l(198), [198, 130, 130], [6141.144, 2657.679, 2469.53], B],
        ['W 296', w(296), [198, 296, 130], [7609.837, 3763.679, 3818.098], B],
        ['H 200', h(200), [198, 296, 200], [8928.403, 4027.457, 4198.753], B],
        ['L 610', l(610), [610, 296, 200], [13906.052, 7062.957, 6337.112], B],
        ['AAA-flute picked', stock('corrugated-aaa', 15), [610, 296, 200], [13627.788, 6850.029, 6381.616], 'corrugated-aaa'],
        ['L 590', l(590), [590, 296, 200], [13512.866, 6755.324, 6300.346], 'corrugated-aa'],
        ['Inner', mode('inner'), [590, 296, 200], [14699.943, 7173.86, 6783.069], 'corrugated-aa'],
        ['L 304', l(304), [304, 296, 200], [11396.235, 5037.86, 5273.524], 'corrugated-aa'],
        ['W 204', w(204), [304, 204, 200], [10573.863, 4428.092, 4537.77], 'corrugated-aa'],
        ['H 130', h(130), [304, 204, 130], [9264.25, 4160.788, 4153.759], 'corrugated-aa'],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [304, 204, 130], [9300.632, 4180.082, 4168.083], 'corrugated-bcb'],
        ['W 152', w(152), [304, 152, 130], [8808.493, 3814.788, 3851.759], 'corrugated-aa'],
        ['W 151', w(151), [304, 151, 130], [8691.807, 3797.082, 3776.524], 'corrugated-ac'],
        ['L 200', l(200), [200, 151, 130], [6736.82, 2938.358, 2791.676], B],
        ['L 120', l(120), [120, 151, 130], [5489.37, 2356.515, 2327.427], E],
    ];
    const lockEndMovedSteps: Step[] = [
        ['Inner', mode('inner'), [322, 204, 102], [7041.328, 5216.01, 4965.061], B],
        ['BCB-flute picked', stock('corrugated-bcb', 10), [322, 204, 102], [8185.291, 6064.01, 5981.243], 'corrugated-bcb'],
        ['W 165', w(165), [328, 165, 102], [7731.95, 5716.01, 5757.627], 'corrugated-aa'],
        ['W 180', w(180), [334, 180, 102], [7911.95, 5872.01, 5865.627], 'corrugated-aa'],
        ['W 150', w(150), [334, 150, 102], [7604.145, 5640.01, 5703.244], 'corrugated-ac'],
        ['L 200', l(200), [200, 150, 102], [5697.328, 3852.01, 4253.939], B],
    ];
    it.each<[string, BoxParams['style'], string, number[], Step[]]>([
        ['128024', 'gift-sleeve-128024', 'white-350g', [200.6, 110.6, 50.6, 0.5], giftSleeveSteps],
        ['128024 at its least as Outer', 'gift-sleeve-128024', 'white-350g', [200.6, 110.6, 50.6, 0.5], giftSleeveLeastSteps],
        ['128024 on F-flute and three papers, typed under its least as Outer', 'gift-sleeve-128024', 'white-350g', [200.6, 110.6, 50.6, 0.5], giftSleeveStockSteps],
        ['128024 from F-flute to paper, with the bleed the page keeps', 'gift-sleeve-128024', 'white-350g', [200.6, 110.6, 50.6, 0.5], giftSleeveKeptBleedSteps],
        ['128024 on paper, typed under its least as Outer', 'gift-sleeve-128024', 'white-350g', [200.6, 110.6, 50.6, 0.5], giftSleevePaperSteps],
        ['204030', 'six-grid', 'corrugated-e', [304, 204, 130, 1.5], sixGridSteps],
        ['204030, another stock while Inner', 'six-grid', 'corrugated-e', [304, 204, 130, 1.5], sixGridStockSteps],
        ['204030 on low boxes of thick flute', 'six-grid', 'corrugated-e', [304, 204, 130, 1.5], sixGridLowSteps],
        ['10201801', 'ampoule-lock-top', 'white-350g', [50, 50, 70, 0.5], ampouleSteps],
        ['203010', 'lock-end', 'corrugated-b', [322, 204, 102, 3], lockEndSteps],
        ['203010, the flute a size leaves it while Inner', 'lock-end', 'corrugated-b', [322, 204, 102, 3], lockEndStockSteps],
        ['203010, a flute held under its own thickness while Inner', 'lock-end', 'corrugated-e', [322, 204, 102, 1.5], lockEndOwnSteps],
        ['204030, a flute held under its own thickness while Inner', 'six-grid', 'corrugated-e', [304, 204, 130, 1.5], sixGridInnerOwnSteps],
        ['204030, a flute held under its own thickness while Outer', 'six-grid', 'corrugated-e', [304, 204, 130, 1.5], sixGridOuterOwnSteps],
        ['204030, flutes that a size edit moves', 'six-grid', 'corrugated-e', [304, 204, 130, 1.5], sixGridMovedSteps],
        ['203010, flutes that a size edit moves', 'lock-end', 'corrugated-b', [322, 204, 102, 3], lockEndMovedSteps],
    ])('%s', (_, style, material, opened, steps) => {
        getState().loadDesign({ ...getState().design, material: material as Design['material'], source: { kind: 'parametric', params: box(style, opened) } });
        const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
        // 203010 at some 5000 each way: round its base the page's print line is the base's own cut, without a bleed (over 2000 in lockEnd203010.test.ts). Ours keeps the bleed, so its lid's print line and its base's cut stand for it.
        const pieces = (d: string) => d.split(/(?=M)/).map((part) => length(pathLines([part])));
        const unbled = ({ cutPath, bleedPath }: { cutPath: string; bleedPath?: string }) => pieces(bleedPath!)[0] + Math.max(...pieces(cutPath).slice(1));
        const off = steps.flatMap(([name, step, shownRead, read, page]) => {
            step();
            const id = getState().design.material, result = generateDieline({ ...now(), measuredEditorStock: id });
            const shown = list(shownSize(now(), id)), got = [length(pathLines([result.cutPath])), length(pathLines(result.creasePaths)), page === 'base without bleed' ? unbled(result) : length(pathLines([result.bleedPath]))].map((v) => Number(v.toFixed(2)));
            // The browser measures a round as cubic curves, 1.4e-4 of its length too long (150440 above): 0.7 mm on the rounds of these boxes at 2000.
            const same = shown.every((v, k) => shownRead[k] === null || Math.abs(v - shownRead[k]) < 0.011) && read.every((v, k) => v === null || Math.abs(v - got[k]) < 0.15 + 1e-5 * v) && (!page || page === 'base without bleed' || page === id);
            const errors = validateParams(now(), id);
            return same && !errors.length ? [] : [`${name}: ${id} ${shown.join(' x ')} | ${got.join(' ')} | read ${shownRead.join(' x ')} | ${read.join(' ')} ${errors.join(' ')}`];
        });
        expect(off).toEqual([]);
    });
});

describe('204030 and 203010, every cut and crease after a size edit that moves the flute, read 31 December 2026', () => {
    const { getState } = useEditorStore, now = () => (getState().design.source as { params: BoxParams }).params;
    it.each(movedFlute.rows.map((row) => [`${row.template} ${row.mode} ${row.size.join(' x ')} on ${row.stock}, ${row.typed.join(' ')}`, row] as const))('%s', (_, row) => {
        const [length, width, depth] = row.size, [key, value] = row.typed as [SizeKey, number], start = box(row.style as BoxParams['style'], [304, 204, 130, 3], { sizeMode: row.mode as SizeMode });
        getState().loadDesign({ ...getState().design, material: 'corrugated-b', source: { kind: 'parametric', params: start } });
        for (const [side, v] of [['length', length], ['width', width], ['depth', depth]] as const) getState().updateParams(typeSize(now(), side, v, getState().design.material));
        getState().setMaterial(row.stock as Design['material'], row.field);
        getState().updateParams(typeSize(now(), key, value, getState().design.material));
        const material = getState().design.material, sheet = generateDieline({ ...now(), measuredEditorStock: material });
        expect([material, list(shownSize(now(), material))]).toEqual([row.becomes, row.shown]);
        for (const [what, ours, theirs] of [['cut', [sheet.cutPath], row.cut], ['crease', sheet.creasePaths, row.crease]] as const) {
            const mine = pathLines([...ours]), page = pathLines([theirs]), one = furthestFrom(page, mine, 1), other = furthestFrom(mine, page, 1);
            expect(page.length).toBeGreaterThan(20);
            expect(one.gap, `${what}: theirs at ${one.at?.x}, ${one.at?.y}`).toBeLessThan(0.03);
            expect(other.gap, `${what}: ours at ${other.at?.x}, ${other.at?.y}`).toBeLessThan(0.03);
        }
    });
});
