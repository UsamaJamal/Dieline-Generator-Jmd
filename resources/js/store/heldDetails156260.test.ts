import { describe, expect, it } from 'vitest';
import { generateDieline } from '../lib/dieline';
import { drawingForMaterial } from '../lib/dieline/catalogueMeasurements';
import { flapFields } from '../lib/dieline/flaps';
import { svgPathToPolylines } from '../lib/dieline/svgPath';
import type { BoxParams, Design, FlapKey } from '../types/design';
import { useEditorStore } from './useEditorStore';

/**
 * What Pacdora 156260 (and 156000 for the bleed) holds once something was typed in its Details tab, read step by step on
 * its page on 31 December 2026. Every expected number is Pacdora's: the numbers it prints on its drawing, and the sheet,
 * the summed cut and crease, and the print edge measured on that drawing.
 */
type Step = [number, number, number] | string | [FlapKey, number];
/** The step, [Corner flaps, NY, NX, R, SX, SP, Lid side flaps, MT, MR, MT1, MR1, R1, R3 and Thumb cut], [sheet x, y, cut, crease, bleed, its line]. */
type Row = [Step, number[], [number, number, number, number, number, number]];
const KEYS: FlapKey[] = ['cornerFlap', 'gapHeight', 'gapWidth', 'gapRadius', 'innerSetback', 'lockSpacing', 'lidFlap', 'dustAngle', 'dustRadius', 'backAngle', 'tuckRadius', 'rootRadius', 'thumbRadius'];
const BOARD: Record<string, number> = { 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-a': 5, 'kraft-350g': 0.46, 'white-350g': 0.5 };
const FOLIO: BoxParams = { style: 'flip-top-folio', length: 211, width: 302, depth: 62, thickness: 1.5, unit: 'mm', construction: 'folding' };
const MAILER: BoxParams = { ...FOLIO, style: 'fefco-0471', length: 165, width: 102, depth: 83.5 };

const store = () => useEditorStore.getState();
const current = () => (store().design.source as { params: BoxParams }).params;
const shown = () => drawingForMaterial(current(), store().design.material as string);
const open = (params: BoxParams, material = 'corrugated-e') =>
    store().loadDesign({ source: { kind: 'parametric', params }, outside: [], inside: [], faceColors: {}, material } as unknown as Design);
const take = (step: Step) => {
    if (typeof step === 'string') store().setMaterial(step as Design['material'], BOARD[step]);
    else if (step.length === 2) store().setFlapSize(step[0], step[1]);
    else store().updateParams({ length: step[0], width: step[1], depth: step[2] });
};
const length = (paths: string[]) =>
    paths.flatMap((d) => svgPathToPolylines(d, { precise: true })).reduce((sum, { pts, closed }) =>
        sum + (closed ? [...pts, pts[0]] : pts).slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0), 0);
const drawn = () => {
    const d = generateDieline(shown());
    return [d.overallSize.width, d.overallSize.height, length([d.cutPath]), length(d.creasePaths), d.bleed ?? 0, length([d.bleedPath ?? ''])];
};
const numbers = () => { const f = flapFields(shown()); return KEYS.map((key) => f[key].value); };

const TYPED_FLAP: Row[] = [
    [['cornerFlap', 129.5], [129.5, 3, 3, 1.5, 1.5, 120, 60.5, 20, 15, 15, 15, 1, 7.5], [472, 848, 4481.93, 3624.39, 5, 2800.72]],
    [[260, 350, 90], [129.5, 3, 3, 1.5, 1.5, 120, 60.5, 20, 15, 15, 15, 1, 7.5], [633, 1000, 5187.97, 4374.39, 5, 3416.72]],
    [[320, 420, 80], [129.5, 3, 3, 1.5, 1.5, 120, 60.5, 20, 15, 15, 15, 1, 7.5], [653, 1120, 5579.97, 5198.39, 5, 3696.72]],
    [[180, 300, 45], [96.5, 3, 3, 1.5, 1.5, 120, 43.5, 20, 15, 15, 15, 1, 7.5], [373, 776, 3796.56, 3354.39, 5, 2387.31]],
    // The 96.5 and 43.5 were for show only.
    [[180, 350, 90], [129.5, 3, 3, 1.5, 1.5, 120, 60.5, 20, 15, 15, 15, 1, 7.5], [553, 1000, 5027.97, 3894.39, 5, 3256.72]],
    ['corrugated-b', [129.5, 3, 3, 1.5, 2, 120, 60.5, 20, 15, 15, 15, 1, 7.5], [562, 999, 5074.53, 3844.78, 5, 3273.13]],
    [[320, 420, 80], [129.5, 3, 3, 1.5, 2, 120, 60.5, 20, 15, 15, 15, 1, 7.5], [662, 1119, 5626.53, 5148.78, 5, 3713.13]],
    [[211, 302, 62], [129.5, 3, 3, 1.5, 2, 120, 59, 20, 15, 15, 15, 1], [481, 844, 4515.53, 3574.78, 5, 2794.12]],
    ['kraft-350g', [126.5, 3, 3, 0.5, 0.5, 120, 60.5, 20, 15, 15, 15, 0.5, 7.5], [463, 848.68, 4180.34, 3063.03, 5, 2779.4]],
    [[260, 350, 90], [129.5, 3, 3, 0.5, 0.5, 120, 60.5, 20, 15, 15, 15, 0.5, 7.5], [623, 1000.68, 4870.34, 3717.03, 5, 3383.4]],
    ['corrugated-a', [129.5, 3, 5, 1.5, 3, 120, 60.5, 20, 15, 15, 15, 1, 7.5], [654, 997, 5297.59, 4250.64, 5, 3451.68]],
    [[211, 302, 62], [129.5, 3, 5, 1.5, 3, 120, 57, 20, 15, 15, 15, 1, 7.5], [493, 838, 4561.24, 3500.64, 5, 2795.33]],
];
const TYPED_BLEED: Row[] = [
    ['white-350g', [127, 2, 2, 0.5, 0.5, 120, 61.5, 20, 15, 15, 15, 0.75, 7.5], [464, 850.6, 4196.38, 3061.66, 5, 2799.81]],
    [['bleed', 4], [127, 2, 2, 0.5, 0.5, 120, 61.5, 20, 15, 15, 15, 0.75, 7.5], [464, 850.6, 4196.38, 3061.66, 4, 2826.33]],
    [[260, 350, 90], [174.5, 2, 2, 0.5, 0.5, 100, 89.5, 20, 15, 15, 15, 0.75, 7.5], [623, 1058.6, 5520.39, 3695.66, 4, 3676.33]],
    [[320, 420, 90], [183, 2, 2, 0.5, 0.5, 120, 89.5, 20, 15, 15, 15, 0.75, 7.5], [685, 1198.6, 6048.39, 4415.66, 4, 4102.33]],
    ['corrugated-b', [191, 4, 4, 2, 2, 120, 87, 20, 15, 15, 15, 2, 7.5], [702, 1192, 6564.8, 5160.78, 5, 4139.32]],
    [[211, 302, 62], [135, 4, 4, 2, 2, 120, 59, 20, 15, 15, 15, 2, 7.5], [481, 844, 4555.38, 3570.78, 5, 2853.89]],
    // Raised for good: paper does not bring the typed 4 back.
    ['white-350g', [127, 2, 2, 0.5, 0.5, 120, 61.5, 20, 15, 15, 15, 0.75, 7.5], [464, 850.6, 4196.38, 3061.66, 5, 2799.81]],
    [['backAngle', 14], [127, 2, 2, 0.5, 0.5, 120, 61.5, 20, 15, 14, 15, 0.75, 7.5], [464, 850.6, 4199.22, 3061.7, 5, 2802.54]],
    [[260, 350, 90], [127, 2, 2, 0.5, 0.5, 120, 61.5, 20, 15, 14, 15, 0.75, 7.5], [623, 1002.6, 4865.22, 3715.7, 5, 3402.54]],
    [[320, 420, 80], [127, 2, 2, 0.5, 0.5, 120, 61.5, 20, 15, 14, 15, 0.75, 7.5], [643, 1122.6, 5201.22, 4399.7, 5, 3682.54]],
    ['corrugated-c', [127, 3, 4, 0.5, 2.5, 120, 61.5, 20, 15, 14, 15, 0.75, 7.5], [668, 1120, 5653.78, 5105.01, 5, 3725.95]],
    [[260, 350, 90], [127, 3, 4, 0.5, 2.5, 120, 61.5, 20, 15, 14, 15, 0.75, 7.5], [648, 1000, 5261.78, 4281.01, 5, 3445.95]],
    [[211, 350, 62], [127, 3, 4, 0.5, 2.5, 120, 58, 20, 15, 14, 15, 0.75, 7.5], [487, 937, 4797.19, 3875.01, 5, 2981.41]],
];

/** 156000: the bleed typed alone (its nine numbers typed: typedDetails156000.test.ts); its other numbers are the box's own in every one of these rows. */
const MAILER_BLEED: [Step, Row[2]][] = [
    ['white-350g', [368.1, 454.7, 2620.68, 1493.4, 5, 2298.98]],
    [['bleed', 4], [368.1, 454.7, 2620.68, 1493.4, 4, 2292.68]],
    [[220, 140, 100], [499.1, 580.2, 3425.53, 1938.4, 4, 3002.41]],
    [[300, 180, 120], [659.1, 720.2, 4359.56, 2512.4, 4, 3816.45]],
    ['corrugated-b', [655, 721, 4464.42, 2823, 5, 3747.89]],
    [[220, 140, 100], [495, 581, 3504.76, 2169, 5, 2934.37]],
];

/** Pacdora's sums are read to the hundredth off curves its browser measures. */
const near = (got: number[], want: number[], step: Step) => want.forEach((v, i) => expect(Math.abs(got[i] - v), `${JSON.stringify(step)}: ${['width', 'height', 'cut', 'crease', 'bleed', 'print edge'][i]} ${got[i]} for ${v}`).toBeLessThanOrEqual(i === 2 || i === 5 ? 0.06 : 0.0101));

describe('156260: what Pacdora holds once something was typed', () => {
    it.each([['Corner flaps typed', TYPED_FLAP], ['a bleed typed alone, then MT1', TYPED_BLEED]] as const)('%s', { timeout: 240_000 }, (_name, rows) => {
        open(FOLIO);
        for (const [step, want, sums] of rows) {
            take(step);
            const got = numbers();
            want.forEach((v, i) => expect(got[i], `${JSON.stringify(step)}: ${KEYS[i]}`).toBeCloseTo(v, 9));
            near(drawn(), sums, step);
        }
        // Two slots a wall, as the drawing of the page showed, where 350 wide has three of its own.
        take([260, 350, 90]);
        expect(flapFields(shown()).lockCount.value).toBe(2);
        store().resetFlapSizes();
        expect([current().flapSizes, flapFields(shown()).lockCount.value]).toEqual([undefined, 3]);
    });

    it('typing one number moves no other, on a board whose sizes are no round numbers either', { timeout: 240_000 }, () => {
        for (const [unit, size, t] of [['mm', [233.3, 351.7, 71.3], 1.63], ['in', [9.1, 13.9, 2.8], 0.0643]] as const) {
            open({ ...FOLIO, unit, length: size[0], width: size[1], depth: size[2], thickness: t });
            const before = drawn();
            const { backAngle: { value }, lockCount } = flapFields(shown());
            store().setFlapSize('backAngle', value);
            expect(Object.keys(current().flapSizes!)).toHaveLength(14);
            drawn().forEach((v, i) => expect(v, `${unit} ${i}`).toBeCloseTo(before[i], 3));
            expect(flapFields(shown()).lockCount.value).toBe(lockCount.value);
        }
    });

    it('a design saved with typed numbers opens as it was saved', { timeout: 120_000 }, () => {
        for (const flapSizes of [{ cornerFlap: 140 }, { lockSpacing: 100 }, { gapHeight: 2, lockCount: 3 }]) {
            open({ ...FOLIO, flapSizes });
            const f = flapFields(shown());
            expect(current().flapSizes).toEqual(flapSizes);
            for (const [key, value] of Object.entries(flapSizes)) expect(f[key as FlapKey].value).toBe(value);
        }
    });
});

describe('156000: a typed bleed and another board', () => {
    it('stays over a size and rises to the 5 mm of flute', { timeout: 240_000 }, () => {
        open(MAILER);
        for (const [step, sums] of MAILER_BLEED) {
            take(step);
            near(drawn(), sums, step);
        }
    });
});
