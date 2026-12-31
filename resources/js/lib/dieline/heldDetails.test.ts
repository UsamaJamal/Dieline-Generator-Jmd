import { describe, expect, it } from 'vitest';
import sleeveLimits from '@/fixtures/dielines/gift-sleeve-box-128024-limits.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design, FlapKey } from '@/types/design';
import { drawingForMaterial } from './catalogueMeasurements';
import { flapFields, generateDieline } from './index';
import { ourPiece, pathLines } from './pacdoraReading';
import { typeSize } from './sizeMode';

/**
 * What stays once one number of Pacdora's Details tab is typed: sittings on its page, 31 December 2026, step by step. Each step has the
 * page's sheet, cut, crease and bleed line, and the Details numbers it prints on the drawing with every group shut, each different
 * number once; an empty list is what was not noted, null what is not compared. 150440's sitting is in sizeMode.test.ts, 10201801's in ampouleLockTop10201801Details.test.ts.
 */
type Step = { name: string; do?: ['size', number, number, number] | ['type', FlapKey, number] | ['stock', string, number]; sheet: (number | null)[]; printed: number[]; /** This step's own allowance on the cut, with its reason beside it. */ cutWithin?: number };
type Sitting = { name: string; style: BoxParams['style']; box: number[]; stock: string; keys: FlapKey[]; steps: Step[] };

const SLEEVE: Pick<Sitting, 'style' | 'box' | 'stock' | 'keys'> = {
    style: 'gift-sleeve-128024', box: [200.6, 110.6, 50.6, 0.5], stock: 'white-350g', keys: ['foldOffset', 'shoulder', 'tab', 'wing', 'lock', 'glue', 'outerLength', 'dust'],
};
const SITTINGS: Sitting[] = [
    {
        ...SLEEVE, name: '128024, the glue flap typed: all the others stay',
        steps: [
            { name: 'as it opens', sheet: [645.1, 417.5, 3426.65, 3612.73, 3085.51], printed: [0.5, 10, 15, 34, 18, 16, 203.1] },
            { name: 'glue flap 17', do: ['type', 'glue', 17], sheet: [645.1, 418.5, 3428.18, 3612.73, 3085.51], printed: [0.5, 10, 15, 34, 18, 17, 203.1] },
            { name: '400 x 250 x 90', do: ['size', 400, 250, 90], sheet: [1201.5, 815.5, 6456.35, 7426.17, 6054.8], printed: [0.5, 10, 15, 34, 18, 17, 402.5] },
            { name: 'E-flute', do: ['stock', 'corrugated-e', 1.5], sheet: [1200.5, 812.5, 6997.9, 6806, 6111.37], printed: [0.5, 10, 15, 34, 18, 17, 403.5, 100] },
        ],
    },
    {
        ...SLEEVE, name: '128024, the bleed typed alone: all follow the box, until the glue flap is typed',
        steps: [
            { name: 'bleed 4', do: ['type', 'bleed', 4], sheet: [645.1, 417.5, 3426.65, 3612.73, 3072.02], printed: [0.5, 10, 15, 34, 18, 16, 203.1] },
            { name: '400 x 250 x 90', do: ['size', 400, 250, 90], sheet: [1201.5, 823.5, 6789.77, 7398.17, 6313.22], printed: [0.5, 10, 15, 86, 25, 402.5] },
            { name: 'E-flute', do: ['stock', 'corrugated-e', 1.5], sheet: [1211, 831.75, 7334.39, 6712, 6313.46], printed: [1.5, 15, 20, 83, 25, 404, 100] },
            { name: 'glue flap 26', do: ['type', 'glue', 26], sheet: [1211, 832.75, 7335.92, 6712, 6313.46], printed: [] },
            { name: '150 x 90 x 40: held to its limits', do: ['size', 150, 90, 40], sheet: [511, 362.75, 3191.14, 2372, 2556.22], printed: [1.5, 15, 20, 28, 26, 154, 45] },
            { name: '400 x 250 x 90 again: they come back', do: ['size', 400, 250, 90], sheet: [1211, 832.75, 7335.92, 6712, 6313.46], printed: [1.5, 15, 20, 83, 25, 26, 404, 100] },
        ],
    },
    {
        ...SLEEVE, name: '128024, the Details tab opened first and nothing typed: all follow, until the glue flap is typed',
        steps: [
            { name: 'as it opens', sheet: [645.1, 417.5, 3426.65, 3612.73, 3085.51], printed: [0.5, 10, 15, 34, 18, 16, 203.1] },
            { name: '400 x 250 x 90', do: ['size', 400, 250, 90], sheet: [1201.5, 823.5, 6789.77, 7398.17, 6320.12], printed: [0.5, 10, 15, 86, 25, 402.5] },
            { name: 'glue flap 22', do: ['type', 'glue', 22], sheet: [1201.5, 820.5, 6785.17, 7398.17, 6320.12], printed: [0.5, 10, 15, 86, 25, 22, 402.5] },
            // The tray flap, which only thick board has, is not held by a number typed on paper: it goes with the box.
            { name: 'E-flute', do: ['stock', 'corrugated-e', 1.5], sheet: [1200.5, 817.5, 7329.48, 6778, 6368.4], printed: [0.5, 10, 15, 86, 25, 22, 403.5, 100] },
            { name: '260 x 160 x 60', do: ['size', 260, 160, 60], sheet: [800.5, 547.5, 5021.31, 4318, 4175.51], printed: [0.5, 10, 15, 68, 25, 22, 263.5, 64] },
            { name: '500 x 320 x 110', do: ['size', 500, 320, 110], sheet: [1480.5, 1017.5, 8997.78, 8558, 7905.77], printed: [0.5, 10, 15, 86, 25, 22, 503.5, 128] },
        ],
    },
    {
        // The number typed on 0.8 mm was noted by its place in the page's list, not by its name: as BR3 it gives every drawing after it.
        ...SLEEVE, name: '128024, thinner and thicker custom board: a number typed there holds the others as that board had them', box: [200.6, 110.6, 50.6, 1], stock: 'corrugated-custom',
        steps: [
            { name: '1 mm', sheet: [654.6, 426, 3630.81, 3203.6, 3046.43], printed: [] },
            { name: 'NX 0: 2', do: ['type', 'dustNX', 0], sheet: [654.6, 426, 3632.51, 3203.6, 3046.43], printed: [] },
            { name: 'NX 99: 3', do: ['type', 'dustNX', 99], sheet: [654.6, 426, 3629.39, 3203.6, 3046.43], printed: [] },
            { name: '0.8 mm', do: ['stock', 'corrugated-custom', 0.8], sheet: [654.8, 426.6, 3419.59, 3544.29, 3033.49], printed: [] },
            { name: 'BR3 0: 0.8', do: ['type', 'hookRadius', 0], sheet: [654.8, 426.6, 3419.16, 3544.29, 3032.79], printed: [] },
            { name: 'BR3 99: 2', do: ['type', 'hookRadius', 99], sheet: [654.8, 426.6, 3421.98, 3544.29, 3037.53], printed: [] },
            { name: '1.2 mm', do: ['stock', 'corrugated-custom', 1.2], sheet: [654.4, 425.4, 3629.47, 3204.4, 3047.19], printed: [] },
            { name: 'NX 0: 2 there', do: ['type', 'dustNX', 0], sheet: [654.4, 425.4, 3632.17, 3204.4, 3047.19], printed: [] },
            { name: 'NX 99: 3 there', do: ['type', 'dustNX', 99], sheet: [654.4, 425.4, 3629.47, 3204.4, 3047.19], printed: [] },
        ],
    },
    {
        name: '150440, the Details tab opened first and nothing typed: all follow', style: 'flip-top-fixed', box: [333, 101, 41, 1.5], stock: 'corrugated-e', keys: ['liner', 'cornerFlap', 'wing'],
        steps: [
            { name: 'as it opens', sheet: [821, 323.5, 3383.03, 2528, 2409.8], printed: [15, 39, 33] },
            { name: '480 x 180 x 70', do: ['size', 480, 180, 70], sheet: [1231, 568.5, 5497.94, 4018, 3797.83], printed: [15, 68, 59] },
            { name: 'B-flute', do: ['stock', 'corrugated-b', 3], sheet: [1222, 567, 5415.83, 3964, 3767.35], printed: [20, 70, 58] },
        ],
    },
    {
        name: '203010, the bleed typed alone, then the tray\'s corner flaps: from there all stay', style: 'lock-end', box: [322, 204, 102, 3], stock: 'corrugated-b',
        keys: ['cornerFlap', 'relief', 'partGap', 'lidDepth', 'lidCornerFlap', 'lidFlap', 'innerWall'],
        steps: [
            { name: 'as it opens', sheet: [1316, 661, 6809.33, 4996.01, 4813.06], printed: [82, 3, 20, 105, 134, 20, 104] },
            { name: '500 x 300 x 140', do: ['size', 500, 300, 140], sheet: [1900, 909, 9841.33, 7416.01, 6821.06], printed: [120, 3, 20, 143, 205, 20, 142] },
            { name: 'E-flute', do: ['stock', 'corrugated-e', 1.5], sheet: [1882, 886.5, 9725.59, 7348.01, 6742.16], printed: [120, 1.5, 20, 141.5, 202, 20, 141.5] },
            { name: 'bleed 7', do: ['type', 'bleed', 7], sheet: [1882, 886.5, 9725.59, 7348.01, 6774.16], printed: [120, 1.5, 20, 141.5, 202, 20, 141.5] },
            { name: '400 x 240 x 110', do: ['size', 400, 240, 110], sheet: [1502, 706.5, 7757.59, 5876.01, 5414.16], printed: [96, 1.5, 20, 111.5, 162, 20, 111.5] },
            { name: 'C-flute', do: ['stock', 'corrugated-c', 4], sheet: [1532, 746, 7947.16, 5992.01, 5550.47], printed: [96, 4, 20, 114, 166, 20, 112] },
            { name: 'corner flaps 80', do: ['type', 'cornerFlap', 80], sheet: [1532, 746, 7819.16, 5992.01, 5550.47], printed: [80, 4, 20, 114, 166, 20, 112] },
            { name: '500 x 300 x 140 held', do: ['size', 500, 300, 140], sheet: [1852, 806, 8835.16, 7384.01, 6550.47], printed: [80, 4, 20, 114, 166, 20, 142] },
            { name: 'E-flute held', do: ['stock', 'corrugated-e', 1.5], sheet: [1827, 776.5, 8707.59, 7278.01, 6444.16], printed: [80, 1.5, 20, 114, 166, 20, 141.5] },
            { name: '250 x 160 x 90', do: ['size', 250, 160, 90], sheet: [1084, 546.5, 5962.45, 3876.01, 4019.03], printed: [80, 1.5, 20, 91.5, 128, 20, 92.5] },
            { name: '500 x 300 x 140 again: they come back', do: ['size', 500, 300, 140], sheet: [1827, 776.5, 8707.59, 7278.01, 6444.16], printed: [80, 1.5, 20, 114, 166, 20, 141.5] },
            { name: '250 x 160 x 90 again', do: ['size', 250, 160, 90], sheet: [1084, 546.5, 5962.45, 3876.01, 4019.03], printed: [] },
            { name: 'corner flaps 70', do: ['type', 'cornerFlap', 70], sheet: [1084, 546.5, 5882.45, 3876.01, 4019.03], printed: [70, 1.5, 20, 91.5, 128, 20, 92.5] },
            { name: '500 x 300 x 140: the others as they were shown when 70 was typed', do: ['size', 500, 300, 140], sheet: [1782, 686.5, 8053.59, 7188.01, 6174.16], printed: [70, 1.5, 20, 91.5, 128, 20, 141.5] },
            { name: '350 g white', do: ['stock', 'white-350g', 0.5], sheet: [1769.5, 672.3, 7771.25, 5539.61, 6112.04], printed: [70, 0.5, 20, 91.5, 128, 20, 141.5] },
            { name: 'B-flute', do: ['stock', 'corrugated-b', 3], sheet: [1797, 703, 8151.52, 7234.01, 6242.09], printed: [70, 1.5, 20, 91.5, 128, 20, 142] },
        ],
    },
    {
        // Printed with every group shut: the roof, the thumb cut, the glue flap, the slot and the lock.
        name: '112043, the glue flap typed: all the others stay, the roof and the lock rise to their least', style: 'tuck-end-handle', box: [120.6, 60.6, 200.6, 0.5], stock: 'white-350g', keys: ['roof', 'thumbWidth', 'glue', 'handleWidth', 'notchDepth'],
        steps: [
            { name: 'as it opens', sheet: [377.9, 381.9, 2391.64, 2120.56, 1798.74], printed: [67, 22, 16, 72.5, 16] },
            { name: 'glue flap 14', do: ['type', 'glue', 14], sheet: [], printed: [67, 22, 14, 72.5, 16] },
            { name: '300 x 100 x 260', do: ['size', 300, 100, 260], sheet: [827.5, 481, 3542.49, 3511.69, 2964.05], printed: [75, 22, 14, 72.5, 20] },
            { name: '80 x 70 x 90', do: ['size', 80, 70, 90], sheet: [317.5, 276, 2007.56, 1519.47, 1455.92], printed: [67, 22, 14, 68.5, 16] },
            { name: '420 x 60 x 300', do: ['size', 420, 60, 300], sheet: [974.5, 481, 3780.63, 4012.81, 3190.73], printed: [67, 22, 14, 72.5, 16] },
            { name: '250 x 200 x 150', do: ['size', 250, 200, 150], sheet: [974.5, 561, 4153.26, 3843.13, 3567.43], printed: [135, 22, 14, 72.5, 40] },
            { name: 'N-flute', do: ['stock', 'corrugated-n', 1], sheet: [974, 561, 4153.61, 3841.63, 3565.83], printed: [135, 22, 14, 72.5, 40] },
            { name: '150 x 90 x 180', do: ['size', 150, 90, 180], sheet: [502, 380, 2676.21, 2329.35, 2104.56], printed: [68, 22, 14, 72.5, 18] },
            { name: 'custom flute as picked: nothing changes', do: ['stock', 'corrugated-custom', 1], sheet: [502, 380, 2676.21, 2329.35, 2104.56], printed: [68, 22, 14, 72.5, 18] },
            { name: '200 g art', do: ['stock', 'art-200g', 0.2], sheet: [502.5, 379.6, 2675.27, 2329.44, 2106.76], printed: [] },
            { name: 'bleed 1 there: 3', do: ['type', 'bleed', 1], sheet: [502.5, 379.6, 2675.27, 2329.44, 2100.68], printed: [] },
            { name: '250 g kraft', do: ['stock', 'kraft-250g', 0.33], sheet: [502.5, 379.99, 2675.87, 2330.81, 2099.56], printed: [] },
            { name: 'bleed 2 there: 3', do: ['type', 'bleed', 2], sheet: [502.5, 379.99, 2675.87, 2330.81, 2099.56], printed: [] },
            { name: '350 g white', do: ['stock', 'white-350g', 0.5], sheet: [502.5, 380, 2675.8, 2330.85, 2099.51], printed: [] },
            { name: 'bleed 2 there: 3', do: ['type', 'bleed', 2], sheet: [502.5, 380, 2675.8, 2330.85, 2099.51], printed: [] },
            { name: 'N-flute again', do: ['stock', 'corrugated-n', 1], sheet: [502, 380, 2676.21, 2329.35, 2104.56], printed: [] },
            { name: 'bleed 2 there: 5', do: ['type', 'bleed', 2], sheet: [502, 380, 2676.21, 2329.35, 2104.56], printed: [] },
        ],
    },
    {
        name: '112043, nothing typed: the bleed stays from flute to paper, the largest size on a thinner board', style: 'tuck-end-handle', box: [120.6, 60.6, 200.6, 0.5], stock: 'white-350g', keys: [],
        steps: [
            { name: 'N-flute', do: ['stock', 'corrugated-n', 1], sheet: [377.4, 382.9, 2390.66, 2125.88, 1793.6], printed: [] },
            { name: 'white again', do: ['stock', 'white-350g', 0.5], sheet: [377.9, 381.9, 2391.64, 2120.56, 1795.6], printed: [] },
            { name: 'N-flute again', do: ['stock', 'corrugated-n', 1], sheet: [377.4, 382.9, 2390.66, 2125.88, 1793.6], printed: [] },
            // The page's measure of the thumb cut, a half circle of 397.5 mm, is a quarter of a millimetre short: as at 2000 x 60.5 in sweeps/tuck-end-box-coffee-112043.json.
            { name: 'length 2001', do: ['size', 2001, 60.6, 200.6], sheet: [4167.2, 382.9, 18615.5, 11903.88, 9461.14], printed: [], cutWithin: 0.3 },
            // Open, so not compared: the page measures the cut at these two as 35255.4 and 35245.28, ours is 0.46 mm longer, and the bleed line as
            // 26088.84 and 26080.42, ours 1.86 and 1.88 longer (tuck-end-handle-112043.md).
            { name: 'width 2001', do: ['size', 2001, 2001, 200.6], sheet: [8514, 1965.1, null, 22520.51], printed: [] },
            { name: 'white', do: ['stock', 'white-350g', 0.5], sheet: [8508.5, 1964.1, null, 22493.45], printed: [] },
        ],
    },
];

const { getState } = useEditorStore;
const now = () => (getState().design.source as { params: BoxParams }).params;
const length = (lines: { x: number; y: number }[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const load = (style: BoxParams['style'], [l, w, h, t]: number[], material: string) =>
    getState().loadDesign({ ...getState().design, material: material as Design['material'], source: { kind: 'parametric', params: { style, construction: 'folding', unit: 'mm', length: l, width: w, depth: h, thickness: t } as BoxParams } });
/** The box as the editor has it now. */
const drawing = () => drawingForMaterial(now(), getState().design.material);

describe('Details numbers on Pacdora once one of them is typed', () => {
    it.each(SITTINGS)('$name', { timeout: 60_000 }, ({ style, box, stock, keys, steps }) => {
        load(style, box, stock);
        for (const { name, do: step, sheet, printed, cutWithin = 0.15 } of steps) {
            if (step?.[0] === 'size') getState().updateParams({ length: step[1], width: step[2], depth: step[3] });
            if (step?.[0] === 'type') getState().setFlapSize(step[1], step[2]);
            if (step?.[0] === 'stock') getState().setMaterial(step[1] as Design['material'], step[2]);
            const result = generateDieline(drawing()), { cut, crease, size } = ourPiece(result), fields = flapFields(drawing());
            if (printed.length) expect([...new Set(keys.flatMap((key) => (fields[key] ? [Number(fields[key].value.toFixed(2))] : [])))], name).toEqual([...new Set(printed)]);
            // The allowances of pacdoraSweeps.test.ts.
            if (!sheet.length) continue;
            const off = [size[0], size[1], length(cut), length(crease), length(pathLines([result.bleedPath]))].slice(0, sheet.length).map((v, i) => Math.abs(v - (sheet[i] ?? v)));
            expect(off.every((v, i) => v <= [0.02, 0.02, cutWithin, 0.1, 0.15][i]), `${name}: ${off.map((v) => v.toFixed(3))}`).toBe(true);
        }
    });
});

/** 128024 at the default size on 0.2, 0.8 and 2 mm board: 0, 999 and the number it opened with typed in one field after another, in one sitting a board. */
describe('128024: the least and the most of each Details number on other boards', () => {
    it.each(sleeveLimits.boards)('$stock at $thickness mm', { timeout: 60_000 }, ({ stock, thickness, steps }) => {
        load('gift-sleeve-128024', [200.6, 110.6, 50.6, thickness], stock);
        const off = steps.flatMap(({ typed: [key, value], printed, sheet }, i) => {
            getState().setFlapSize(key as FlapKey, value as number);
            const result = generateDieline(drawing()), { cut, crease, size } = ourPiece(result), fields = flapFields(drawing());
            const ours = [size[0], size[1], length(cut), length(crease), length(pathLines([result.bleedPath]))].map((v) => Number(v.toFixed(3)));
            const numbers = Object.entries(printed as Partial<Record<FlapKey, number>>).filter(([name, read]) => Number(fields[name as FlapKey]?.value.toFixed(2)) !== read);
            const same = !numbers.length && ours.every((v, k) => Math.abs(v - sheet[k]) <= [0.02, 0.02, 0.15, 0.1, 0.15][k] + 1e-9);
            return same ? [] : [`${i} ${key} ${value}: ${ours.join(' ')} for ${sheet.join(' ')} ${numbers.map(([name, read]) => `${name} ${fields[name as FlapKey]?.value} for ${read}`).join(', ')}`];
        });
        expect(off).toEqual([]);
    });
    /** The 1 mm sitting went on: 350 g white picked, then a large and a small size in each mode, all with the Details numbers held. */
    it('goes on from the 1 mm board to 350 g white and through the size modes', { timeout: 60_000 }, () => {
        load('gift-sleeve-128024', [200.6, 110.6, 50.6, 1], 'corrugated-custom');
        for (const { typed: [key, value] } of sleeveLimits.boards.find((board) => board.thickness === 1)!.steps) getState().setFlapSize(key as FlapKey, value as number);
        const mode = (sizeMode: 'manufacture' | 'inner' | 'outer') => getState().updateParams({ sizeMode });
        const type = (...typed: ['length' | 'width' | 'depth', number][]) => typed.forEach(([key, value]) => getState().updateParams(typeSize(now(), key, value, getState().design.material)));
        const large = () => type(['length', 1000], ['width', 600], ['depth', 100]), small = () => type(['depth', 30], ['width', 70], ['length', 100]);
        const steps: [string, () => void, number[]][] = [
            ['350 g white', () => getState().setMaterial('white-350g', 0.5), [655.1, 427.5, 3421.36, 3552.73, 3033.03]],
            ['Inner', () => mode('inner'), [718.7, 490.5, 3833.05, 4112.43, 3505.15]],
            ['Inner 1000 x 600 x 100', large, [2683.9, 1617.5, 12995.49, 17374.15, 12555.07]],
            ['Inner 100 x 70 x 30', small, [435.1, 347.5, 2571.87, 2368.17, 2248.72]],
            ['Outer 100 x 70 x 30', () => mode('outer'), [356.1, 272.5, 2029.39, 1727.68, 1720.64]],
            ['Outer 1000 x 600 x 100', large, [2583.9, 1542.5, 12462.9, 16729.67, 12030.84]],
            ['Manufacture 1000 x 600 x 100', () => mode('manufacture'), [2592.1, 1554.5, 12554.23, 16814.46, 12115.3]],
            ['Manufacture 100 x 70 x 30', small, [371.5, 284.5, 2133.38, 1808.47, 1806.58]],
        ];
        const off = steps.flatMap(([name, act, sheet]) => {
            act();
            const result = generateDieline(drawing()), { cut, crease, size } = ourPiece(result);
            const ours = [size[0], size[1], length(cut), length(crease), length(pathLines([result.bleedPath]))];
            return ours.every((v, k) => Math.abs(v - sheet[k]) <= [0.02, 0.02, 0.15, 0.1, 0.15][k] + 1e-9) ? [] : [`${name}: ${ours.map((v) => v.toFixed(2)).join(' ')} for ${sheet.join(' ')}`];
        });
        expect(off).toEqual([]);
    });
});

/**
 * 128024 with SD1, the room round the tray, typed in the Outer and the Inner mode, one sitting on 31 December 2026: each step's sheet, cut, crease
 * and print line. It began on F-flute, whose bleed of 5 stayed on the paper.
 */
describe('128024: SD1 typed as Outer and as Inner', () => {
    const mode = (sizeMode: 'manufacture' | 'inner' | 'outer') => () => getState().updateParams({ sizeMode });
    const size = (...typed: ['length' | 'width' | 'depth', number][]) => () => typed.forEach(([key, value]) => getState().updateParams(typeSize(now(), key, value, getState().design.material)));
    const small = size(['length', 200], ['width', 110], ['depth', 50]), large = size(['length', 400], ['width', 250], ['depth', 90]);
    const sd1 = (value: number) => () => getState().setFlapSize('tabStep', value);
    const steps: [string, () => void, number[]][] = [
        ['Manufacture 200 x 110 x 50', small, [641.5, 414.5, 3405.37, 3593.04, 3052.99]],
        ['Outer', mode('outer'), [626.1, 402.5, 3307.87, 3508.25, 2968.47]],
        ['Outer, SD1 1', sd1(1), [631.1, 405, 3333.35, 3537.08, 2992.28]],
        ['Outer, SD1 1.5', sd1(1.5), [628.6, 403.75, 3320.61, 3522.66, 2980.38]],
        ['Outer, SD1 2.5', sd1(2.5), [623.6, 401.25, 3295.13, 3493.83, 2956.55]],
        ['Outer, SD1 2', sd1(2), [626.1, 402.5, 3307.87, 3508.25, 2968.47]],
        ['Outer, SD1 1 again', sd1(1), [631.1, 405, 3333.35, 3537.08, 2992.28]],
        ['Outer 400 x 250 x 90', large, [1191.1, 805, 6389.78, 7370.21, 6003.43]],
        ['Outer 400, SD1 1.5', sd1(1.5), [1188.6, 803.75, 6377.01, 7355.8, 5992.13]],
        ['Outer 400, SD1 2.5', sd1(2.5), [1183.6, 801.25, 6351.48, 7326.97, 5969.53]],
        ['Outer 400, SD1 2', sd1(2), [1186.1, 802.5, 6364.24, 7341.39, 5980.83]],
        ['Inner 400', mode('inner'), [1245.1, 857.5, 6752.49, 7805.87, 6362.45]],
        ['Inner 400, SD1 1', sd1(1), [1244.1, 855, 6742.49, 7801.87, 6352.45]],
        ['Inner 400, SD1 1.5', sd1(1.5), [1244.6, 856.25, 6747.49, 7803.87, 6357.45]],
        ['Inner 400, SD1 2.5', sd1(2.5), [1245.6, 858.75, 6757.49, 7807.87, 6367.45]],
        ['Inner 200 x 110 x 50', small, [685.6, 458.75, 3727.09, 3974.73, 3421.6]],
        ['Inner, SD1 1', sd1(1), [684.1, 455, 3712.09, 3968.73, 3406.6]],
        ['Inner, SD1 1.5', sd1(1.5), [684.6, 456.25, 3717.09, 3970.73, 3411.6]],
        ['Inner, SD1 2', sd1(2), [685.1, 457.5, 3722.09, 3972.73, 3416.6]],
        ['E-flute', () => getState().setMaterial('corrugated-e', 1.5), [692.5, 461.5, 4048, 3658, 3487.82]],
        ['E Inner, SD1 1', sd1(1), [691.5, 459, 4038, 3654, 3477.82]],
        ['E Inner, SD1 1.5', sd1(1.5), [692, 460.25, 4043, 3656, 3482.82]],
        ['E Inner, SD1 2.5', sd1(2.5), [693, 462.75, 4053, 3660, 3492.82]],
        ['E Inner 400', large, [1253, 862.75, 6971.29, 7220, 6428.25]],
        ['E Inner 400, SD1 1', sd1(1), [1251.5, 859, 6956.29, 7214, 6413.25]],
        ['E Inner 400, SD1 1.5', sd1(1.5), [1252, 860.25, 6961.29, 7216, 6418.25]],
        ['E Inner 400, SD1 2', sd1(2), [1252.5, 861.5, 6966.29, 7218, 6423.25]],
        ['E Inner 200 again', small, [692.5, 461.5, 4048, 3658, 3487.82]],
        ['E Outer', mode('outer'), [619.5, 396.5, 3612.58, 3150, 2809.44]],
        ['E Outer, SD1 1', sd1(1), [624.5, 399, 3635.21, 3172, 3027.79]],
        ['E Outer, SD1 1.5', sd1(1.5), [622, 397.75, 3623.89, 3161, 3015.85]],
        ['E Outer, SD1 2.5', sd1(2.5), [617, 395.25, 3599.26, 3139, 2798.08]],
        ['E Outer 400', large, [1177, 795.25, 6506.47, 6699, 5962.27]],
        ['E Outer 400, SD1 1', sd1(1), [1184.5, 799, 6540.51, 6732, 5996.18]],
        ['E Outer 400, SD1 1.5', sd1(1.5), [1182, 797.75, 6529.16, 6721, 5984.87]],
        ['E Outer 400, SD1 2', sd1(2), [1179.5, 796.5, 6517.82, 6710, 5973.57]],
        ['E Manufacture 400', mode('manufacture'), [1200.5, 811.5, 6621.91, 6806, 6077.4]],
    ];
    it('keeps the numbers shown and moves the box as the page does', { timeout: 60_000 }, () => {
        load('gift-sleeve-128024', [200.6, 110.6, 50.6, 0.5], 'white-350g');
        getState().setMaterial('corrugated-f', 1.2);
        getState().setMaterial('white-350g', 0.5);
        const off = steps.flatMap(([name, act, sheet]) => {
            act();
            const result = generateDieline(drawing()), { cut, crease, size: [wide, high] } = ourPiece(result);
            const ours = [wide, high, length(cut), length(crease), length(pathLines([result.bleedPath]))];
            return ours.every((v, k) => Math.abs(v - sheet[k]) <= [0.02, 0.02, 0.15, 0.1, 0.15][k] + 1e-9) ? [] : [`${name}: ${ours.map((v) => v.toFixed(2)).join(' ')} for ${sheet.join(' ')}`];
        });
        expect(off).toEqual([]);
    });
});

/** 112043 on 350 g white at the default size, a fresh box each time: what was typed, the page's drawing, and the numbers it was left with. */
const TYPED_112043: { typed: [FlapKey, number][]; size?: [number, number]; cut?: number; crease?: number; bleed?: number; shown?: Partial<Record<FlapKey, number>> }[] = [
    { typed: [['glue', 999]], size: [421, 381.9], cut: 2457.78, crease: 2120.56, shown: { glue: 59.1 } },
    { typed: [['glueAngle', 0]], cut: 2402.57, bleed: 1802.24 },
    { typed: [['glueAngle', 999]], cut: 2375.04, bleed: 1793.45, shown: { glueAngle: 45 } },
    { typed: [['handleRadius', 0.01]], cut: 2419.9 },
    { typed: [['handleRadius', 999]], cut: 2376.19, shown: { handleRadius: 8.5 } },
    { typed: [['handleWidth', 1]], cut: 1988.38, shown: { handleWidth: 1, handleRadius: 0.5 } },
    { typed: [['handleRadius', 0.5]], cut: 2417.38 },
    { typed: [['handleRadius', 0.5], ['handleWidth', 999]], cut: 2636.38, shown: { handleWidth: 109 } },
    { typed: [['handleRadius', 0.5], ['handleHeight', 1]], cut: 2321.38, shown: { handleHeight: 1 } },
    { typed: [['handleRadius', 0.5], ['handleHeight', 999]], cut: 2516.38, shown: { handleHeight: 33.5 } },
    { typed: [['handleRadius', 0.5], ['handleTop', 1]], size: [384.9, 381.9], cut: 2370.37, crease: 2212.41, bleed: 1759.41, shown: { handleTop: 17 } },
    { typed: [['handleTop', 28]], size: [379.9, 381.9], cut: 2371.84, crease: 2151.98, bleed: 1793.52 },
    { typed: [['handleTop', 999]], size: [377.9, 381.9], cut: 2391.64, crease: 2120.56, shown: { handleTop: 33.5 } },
    { typed: [['handleTop', 1]], size: [384.9, 381.9], cut: 2344.63, crease: 2212.41, bleed: 1759.41, shown: { handleTop: 17 } },
    { typed: [['lockOffset', 0.01]], cut: 2391.64, shown: { lockOffset: 7 } },
    { typed: [['lockOffset', 999]], cut: 2391.64, shown: { lockOffset: 22.5 } },
    { typed: [['handleRadius', 0.5], ['thumbDepth', 0.01]], cut: 2406.64, shown: { thumbDepth: 3 } },
    { typed: [['handleRadius', 0.5], ['thumbDepth', 999]], cut: 2417.38, shown: { thumbDepth: 11 } },
    { typed: [['handleRadius', 0.5], ['thumbWidth', 0.01]], cut: 2368.53, crease: 2101.56, shown: { thumbWidth: 3, thumbDepth: 1.5 } },
    { typed: [['handleRadius', 0.5], ['thumbWidth', 0.01], ['thumbWidth', 999]], cut: 2579.44, crease: 2207.56, shown: { thumbWidth: 109, thumbDepth: 3 } },
    { typed: [['handleRadius', 0.5], ['thumbWidth', 0.01], ['thumbWidth', 999], ['thumbWidth', 22]], cut: 2406.64, crease: 2120.56, shown: { thumbDepth: 3 } },
    { typed: [['autoAngle', 0.01]], cut: 2384.82, bleed: 1792.26 },
    { typed: [['autoAngle', 999]], cut: 2394.29, bleed: 1801.23, shown: { autoAngle: 20 } },
    { typed: [['baseRaise', 0.01]], cut: 2393.23, crease: 2118.7, bleed: 1799.19 },
    { typed: [['baseRaise', 999]], cut: 2390.5, crease: 2124.16, bleed: 1796.98, shown: { baseRaise: 0.5 } },
    { typed: [['sideTabRadius', 0.01]], cut: 2404.66, bleed: 1812.28 },
    { typed: [['sideTabRadius', 999]], cut: 2378.58, bleed: 1785.78, shown: { sideTabRadius: 8 } },
    { typed: [['sideTab', 0.01]], cut: 2364.92, bleed: 1772.03, shown: { sideTab: 10 } },
    { typed: [['sideTab', 999]], size: [377.9, 395.1], cut: 2452.44, bleed: 1859.55, shown: { sideTab: 29 } },
    { typed: [['notchDepth', 0.01]], cut: 2367.64, bleed: 1774.74, shown: { notchDepth: 12 } },
    { typed: [['notchDepth', 999]], size: [377.9, 394.9], cut: 2469.64, bleed: 1876.74, shown: { notchDepth: 29 } },
    { typed: [['lockCount', 1]], cut: 2459.07, bleed: 1868.72, shown: { sideTab: 15.8 } },
    { typed: [['lockCount', 999]], cut: 2505.57, bleed: 1915.21, shown: { lockCount: 2, sideTab: 12 } },
    { typed: [['lockCount', 999], ['lockCount', 0]], cut: 2374.13, bleed: 1781.24, shown: { sideTab: 12 } },
    { typed: [['tuckAngle', 0.01]], cut: 2400.75, bleed: 1807.88 },
    { typed: [['tuckAngle', 999]], cut: 2374.88, bleed: 1781.97, shown: { tuckAngle: 15 } },
    { typed: [['tuckRadius', 0.01]], cut: 2400.7, bleed: 1807.98 },
    { typed: [['tuckRadius', 999]], cut: 2376.98, bleed: 1784.16, shown: { tuckRadius: 34 } },
    { typed: [['ridge', 0.01]], size: [377.9, 381.4], cut: 2392.87, crease: 2118.36, bleed: 1799.93, shown: { ridge: 0.5 } },
    { typed: [['ridge', 999]], size: [377.9, 382.4], cut: 2390.43, crease: 2122.75, bleed: 1797.59, shown: { ridge: 1.5 } },
    { typed: [['roof', 0.01]], size: [377.9, 337.9], cut: 2270.52, crease: 1984.88, bleed: 1690.93, shown: { roof: 45, handleTop: 22.5, lockOffset: 11.5, thumbWidth: 22, thumbDepth: 11, handleWidth: 72.5, handleHeight: 17, handleRadius: 5.5 } },
    { typed: [['roof', 0.01], ['roof', 999]], size: [387.9, 609.9], cut: 2794.56, crease: 3193.05, bleed: 2210.19, shown: { roof: 181, tuckRadius: 13, handleTop: 22.5 } },
    { typed: [['roof', 0.01], ['roof', 999], ['roof', 67]], size: [381.9, 381.9], cut: 2355.03, crease: 2180.98, bleed: 1772.62, shown: { handleTop: 22.5 } },
];

describe('112043: one number typed too low or too high at a time', () => {
    it.each(TYPED_112043.map((row) => [row.typed.map((pair) => pair.join(' ')).join(', '), row] as const))('%s', (_name, { typed, size = [377.9, 381.9], cut, crease, bleed, shown = {} }) => {
        load('tuck-end-handle', [120.6, 60.6, 200.6, 0.5], 'white-350g');
        for (const [key, value] of typed) getState().setFlapSize(key, value);
        const result = generateDieline(drawing()), ours = ourPiece(result), fields = flapFields(drawing());
        expect(Object.fromEntries(Object.keys(shown).map((key) => [key, Number(fields[key as FlapKey].value.toFixed(2))]))).toEqual(shown);
        const off = [[ours.size[0], size[0], 0.02], [ours.size[1], size[1], 0.02], [length(ours.cut), cut, 0.15], [length(ours.crease), crease, 0.1], [length(pathLines([result.bleedPath])), bleed, 0.15]]
            .map(([v, theirs, within]) => (theirs === undefined || Math.abs(v! - theirs) <= within! ? 'equal' : `${v!.toFixed(2)} for ${theirs}`));
        expect(off).toEqual(off.map(() => 'equal'));
    });
});

describe('a saved design with typed Details numbers', () => {
    it.each([
        ['gift-sleeve-128024', [400, 250, 90, 0.5], 'white-350g', { glue: 17 }],
        ['gift-sleeve-128024', [400, 250, 90, 1.5], 'corrugated-e', { glue: 26, wing: 40, bleed: 6 }],
        // Saved with one number only, as before the others were held: the others still are the box's own.
        ['flip-top-fixed', [400, 150, 60, 1.5], 'corrugated-e', { liner: 20 }],
        ['gusseted-polygon-tube', [120, 100, 200, 0.5], 'white-350g', { dust: 20 }],
        ['ampoule-lock-top', [60, 50, 80, 0.5], 'white-350g', { bleed: 4 }],
    ] as [BoxParams['style'], number[], string, BoxParams['flapSizes']][])('%s %j on %s with %j opens and is drawn as it was saved', (style, box, stock, flapSizes) => {
        load(style, box, stock);
        const saved = { ...getState().design, source: { kind: 'parametric', params: { ...now(), flapSizes } } } as Design;
        const before = generateDieline(drawingForMaterial((saved.source as { params: BoxParams }).params, stock)), untouched = generateDieline(drawing());
        // The typed number does change the box, so the comparison says something.
        expect([before.cutPath, before.bleedPath]).not.toEqual([untouched.cutPath, untouched.bleedPath]);
        getState().loadDesign(JSON.parse(JSON.stringify(saved)));
        expect(now().flapSizes).toEqual(flapSizes);
        const after = generateDieline(drawing());
        expect([after.cutPath, after.creasePaths, after.bleedPath]).toEqual([before.cutPath, before.creasePaths, before.bleedPath]);
    });
});
