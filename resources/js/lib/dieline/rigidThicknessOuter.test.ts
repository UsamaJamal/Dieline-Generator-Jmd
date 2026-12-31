import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { greyboardsFor, thicknessRange } from '../three/materials';
import { catalogueMeasurement } from './catalogueMeasurements';
import { bounds } from './geometry';
import { generateDieline, newBoxParams, rigidOuterDimensions, rigidThicknessRange, withBoard } from './index';

/**
 * Rigid board-thickness range + outer dimensions, read live on Pacdora
 * 2026-12-26 at each template's default size (Manufacture dimensions):
 * thickness changed, Outer dimensions read back. Local greyboard grades were
 * 1.5-3 mm; Pacdora allows 0.5-4 mm on most of these, 0.5-5 on 36018007 and
 * at least 0.5-3 on 36101109. For five templates the t=0.5 outer equals the
 * t=2 outer (Pacdora floors the board at the default in its outer
 * derivation); 36201105 and 36601009 shrink below the default and 36018007's
 * outer does not move with the board. Sheet geometry below t=2 on the
 * floored templates, and 36101109 above t=3, remain unverified live.
 */
const BOXES: {
    id: number;
    params: BoxParams;
    range: [number, number];
    live: [number, [number, number, number]][];
    /** Sheet overall per part at the t=2 default (DXF sizes, unchanged). */
    sheetsAtDefault: [string, number, number][];
}[] = [
    {
        id: 36021001,
        params: catalogueMeasurement({ style: 'drawer-gift-36021001', length: 185, width: 133, depth: 100, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 25, lidClearance: 2 } }, 'drawer-gift-box-36021001')!.params,
        range: [0.5, 4],
        live: [[0.5, [186.8, 136.3, 103.3]], [4, [190.3, 143.3, 110.3]]],
        sheetsAtDefault: [['drawer-board', 185, 466], ['case-board', 155, 490], ['drawer', 307.7, 492.8], ['case', 283.7, 516.8]],
    },
    {
        id: 36011001,
        params: newBoxParams(catalogueMeasurement({ style: 'rigid-open-gift', length: 184, width: 104, depth: 42, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15 } }, 'open-gift-box')!.params),
        range: [0.5, 4],
        // The 0.5 mm value was read as 190.3 x 109.3 x 47.3 (the 2 mm board's); the knife data of 2026-12-30 follows the board.
        live: [[0.5, [190.3, 106.3, 44.3]], [4, [192.3, 113.3, 51.3]]],
        sheetsAtDefault: [['base-board', 268, 188], ['lid-board', 190, 308], ['lid', 234.2, 350.83]],
    },
    {
        id: 366010,
        params: catalogueMeasurement({ style: 'rigid-lid-base', length: 180, width: 100, depth: 40, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.4 } }, 'rigid-lid-base')!.params,
        range: [0.5, 4],
        live: [[0.5, [183.95, 103.95, 41.45]], [2, [189.95, 109.95, 44.45]], [3.9, [197.55, 117.55, 48.25]], [4, [197.95, 117.95, 48.45]]],
        sheetsAtDefault: [['base-board', 260, 180], ['base', 300.95, 220.95], ['lid-board', 269.8, 189.8], ['lid', 310.75, 230.75]],
    },
    {
        id: 36601008,
        params: catalogueMeasurement({ style: 'rigid-lid-base', length: 180, width: 120, depth: 55, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.4 } }, 'hand-cream-box-with-lid')!.params,
        range: [0.5, 4],
        // The 0.5 mm value was read as 189.95 x 129.95 x 59.45 (the 2 mm board's); the knife data of 2026-12-30 follows the
        // board from 0.5 to 4 mm without that floor.
        live: [[0.5, [183.95, 123.95, 56.45]], [4, [197.95, 137.95, 63.45]]],
        sheetsAtDefault: [['base-board', 290, 230], ['base', 330.95, 270.95], ['lid-board', 299.8, 239.8], ['lid', 340.75, 280.76]],
    },
    {
        id: 36018007,
        params: { style: 'rigid-shoulder', length: 230, width: 220, depth: 60, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, lidDepth: 25, shoulderHeight: 23 }, rigidCoreProfile: 36018007 },
        range: [0.5, 5],
        live: [[0.5, [230.3, 220.3, 110.3]], [5, [230.3, 220.3, 110.3]]],
        sheetsAtDefault: [['base-board', 350, 340], ['lid-board', 280, 270], ['base', 396.3, 386.3], ['lid', 326.3, 316.3]],
    },
    {
        id: 36201105,
        params: { style: 'rigid-drawer', length: 170, width: 130, depth: 35, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, lidClearance: 1.5 }, rigidCoreProfile: 36201105 },
        range: [0.5, 4],
        live: [[0.5, [171.8, 130.8, 35.8]], [4, [175.3, 130.8, 35.8]]],
        sheetsAtDefault: [['drawer', 322.3, 282.3], ['sleeve', 236.4, 375.8], ['drawer-board', 240, 200], ['sleeve-board', 234, 354]],
    },
    {
        id: 360210,
        params: { style: 'long-sleeve-drawer', length: 304, width: 84, depth: 84, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30, lidClearance: 1 }, flapSizes: { standard: true } },
        range: [0.5, 4],
        live: [[0.5, [305.8, 87.3, 87.3]], [4, [309.3, 94.3, 94.3]]],
        sheetsAtDefault: [['drawer', 420.7, 360.8], ['sleeve', 396.7, 384.8], ['drawer-board', 454, 336], ['sleeve-board', 424, 360]],
    },
    {
        id: 36601009,
        params: { style: 'lotion-lid-36601009', construction: 'rigid', unit: 'mm', length: 180, width: 100, depth: 40, thickness: 2, rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.4 }, flapSizes: { standard: true } },
        range: [0.5, 4],
        live: [[0.5, [183.95, 103.95, 41.45]], [4, [197.95, 117.95, 48.45]]],
        sheetsAtDefault: [['base-board', 260, 180], ['base', 300.95, 220.95], ['lid-board', 269.8, 189.8], ['lid', 310.75, 230.75]],
    },
    {
        id: 36101109,
        params: { style: 'rigid-flip-magnetic', length: 184, width: 130, depth: 40.15, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30.3, lidDepth: 44.65, lidClearance: 1.5, magnet: true } },
        range: [0.5, 3],
        // Knife data 2026-12-30: the outer follows the board below 2 mm too.
        live: [[0.5, [190.3, 132.3, 44.6]], [3, [190.3, 137.3, 49.6]]],
        sheetsAtDefault: [['base-board', 268.3, 214.3], ['lid-board', 190, 363.3], ['liner', 179, 125]],
    },
];

const atBoard = (params: BoxParams, t: number): BoxParams => ({ ...params, ...withBoard(params, t) });
const sheetSize = (params: BoxParams, part: string) => {
    const result = generateDieline(params);
    const b = bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
    return [Math.round(b.width * 100) / 100, Math.round(b.height * 100) / 100];
};

describe('rigid thickness range and outer dimensions vs Pacdora live', () => {
    it('366010 custom length keeps the selected board and matches both live outer readings', () => {
        const original = BOXES.find((b) => b.id === 366010)!.params;
        for (const [thickness, expected] of [
            [2, [409.95, 109.95, 44.45]],
            [3, [413.95, 113.95, 46.45]],
        ] as const) {
            const resized = { ...atBoard(original, thickness), length: 400 };
            expect(resized.thickness).toBe(thickness);
            expect(Object.values(rigidOuterDimensions(resized)!)).toEqual(expected);
            expect(Object.values(generateDieline(resized).sizes!.outer)).toEqual(expected);
        }
    });

    it.each(BOXES)('$id: range, greyboard grades and live outer points', { timeout: 120_000 }, (box) => {
        expect(rigidThicknessRange(box.params)).toEqual({ min: box.range[0], max: box.range[1] });
        expect(thicknessRange(box.params, 'greyboard-2')).toEqual({ min: box.range[0], max: box.range[1], fixed: false });
        const grades = greyboardsFor(box.params).map((g) => g.thicknessMm);
        expect(grades[0]).toBe(box.range[0]);
        expect(grades[grades.length - 1]).toBe(box.range[1]);
        for (const [t, outer] of box.live) {
            const params = atBoard(box.params, t);
            const got = rigidOuterDimensions(params)!;
            expect([got.length, got.width, got.depth], `${box.id} t=${t}`).toEqual(outer);
            // The generated result carries the same outer dimensions.
            const sizes = generateDieline(params).sizes!;
            expect([sizes.outer.length, sizes.outer.width, sizes.outer.depth], `${box.id} t=${t} sizes`).toEqual(outer);
        }
    });

    it.each(BOXES)('$id: default t=2 sheets unchanged', { timeout: 120_000 }, (box) => {
        for (const [part, w, h] of box.sheetsAtDefault) {
            expect(sheetSize(box.params, part), `${box.id} ${part}`).toEqual([w, h]);
        }
    });

    it('geometry slopes follow the live outer where the sheet face is the outer face', { timeout: 120_000 }, () => {
        const byId = (id: number) => BOXES.find((b) => b.id === id)!.params;
        // 36011001 cover board width: 6 mm over the length, two boards from 3 mm up.
        expect(sheetSize(atBoard(byId(36011001), 4), 'lid-board')[0]).toBe(192);
        // 36101109 cover board width fixed; tray board fixed at manufacture height.
        expect(sheetSize(atBoard(byId(36101109), 3), 'lid-board')[0]).toBe(190);
        expect(sheetSize(atBoard(byId(36101109), 3), 'base-board')).toEqual([268.3, 214.3]);
        // 360210 drawer board strip stays the entered length at every board
        // (Manufacture knife, 2026-12-30; part bbox = back column 94 at t=4 +
        // 60 gap + 304 strip in the Pacdora grid).
        expect(sheetSize(atBoard(byId(360210), 4), 'drawer-board')[0]).toBe(458);
        // 36201105 sleeve board strip grows by the fold allowance while the
        // outer cross-section stays fixed.
        expect(sheetSize(atBoard(byId(36201105), 4), 'sleeve-board')).toEqual([240, 370]);
        expect(rigidOuterDimensions(atBoard(byId(36201105), 4))).toMatchObject({ width: 130.8, depth: 35.8 });
    });

    it('other rigid boxes keep the library greyboards and no measured range', () => {
        const other: BoxParams = {
            style: 'rigid-book', length: 210, width: 150, depth: 55, thickness: 2,
            unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 18 },
        };
        expect(rigidThicknessRange(other)).toBeNull();
        expect(rigidOuterDimensions(other)).toBeNull();
        expect(greyboardsFor(other).map((g) => g.thicknessMm)).toEqual([1.5, 2, 2.5, 3]);
    });
});
