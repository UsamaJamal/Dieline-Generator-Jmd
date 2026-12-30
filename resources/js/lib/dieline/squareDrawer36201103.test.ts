import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { flapGroups, generateDieline, sheetBoxes } from './index';
import {
    isSquareDrawer36201103,
    squareDrawerBoardPatch,
    squareDrawerDisplayValue,
    squareDrawerManufactureValue,
    squareDrawerOffset,
    squareDrawerSizeMode,
    squareDrawerSizeModePatch,
} from './squareDrawer36201103Size';

const pieceSizes = (p: BoxParams) => Object.fromEntries(sheetBoxes(generateDieline(p)).map((b) => [
    b.part, [Number(b.width.toFixed(2)), Number(b.height.toFixed(2))],
]));

const params = products.find(p => p.slug === 'square-drawer-gift-box-36201103')!.params as BoxParams;

describe('Square drawer gift box (36201103)', () => {
    it('matches DXF largest pieces', () => {
        const panels = generateDieline(params).panels;
        const byPart = new Map<string, number[][]>();
        for (const p of panels) {
            const xs = p.polygon.map(q => q.x), ys = p.polygon.map(q => q.y);
            const arr = byPart.get(p.part ?? '') ?? [];
            arr.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
            byPart.set(p.part ?? '', arr);
        }
        const sizes = [...byPart.values()].map(bs => [
            Math.max(...bs.map(b => b[2])) - Math.min(...bs.map(b => b[0])),
            Math.max(...bs.map(b => b[3])) - Math.min(...bs.map(b => b[1])),
        ]);
        const has = (w: number, h: number) => sizes.some(([a, b]) => Math.abs(a - w) < 0.05 && Math.abs(b - h) < 0.05);
        expect(has(462.3, 462.3)).toBe(true);
        expect(has(301.4, 587.8)).toBe(true);
    });

    it('gives overall sizes per piece, sleeve-board strip and end piece apart, default pieces preserved', () => {
        const result = generateDieline(params);
        expect(result.perPieceOverallSize).toBe(true);
        expect(pieceSizes(params)).toEqual({
            drawer: [462.3, 462.3],
            liner: [205, 205],
            sleeve: [301.4, 587.8],
            'drawer-board': [330, 330],
            'sleeve-board': [213, 564],
            'sleeve-end-board': [66, 216],
        });
    });

    it('keeps the measured pieces when the mode or a dimension moves the size off 210', () => {
        // Inner mode stores manufacture 214.3 x 214.3 x 62.15 for entered 210 x 210 x 60.
        const inner = { ...params, ...squareDrawerSizeModePatch(params, 'inner') };
        expect(pieceSizes(inner)).toMatchObject({
            sleeve: [307.85, 600.7],
            'sleeve-board': [217.3, 576.9],
            'sleeve-end-board': [68.15, 220.3],
        });
        // A dimension and board change extrapolates the same measured formulas.
        const resized = { ...params, length: 220, width: 200, depth: 70, thickness: 3, rigid: { ...params.rigid!, boardThickness: 3 } };
        expect(pieceSizes(resized)).toMatchObject({
            sleeve: [325.4, 595.8],
            'sleeve-board': [224, 572],
            'sleeve-end-board': [78, 208],
        });
    });

    it('keeps every piece exact at the thickness extremes 0.5 and 4 mm', () => {
        // Manufacture size stays 210 x 210 x 60; only the board moves. Derived
        // from the measured formulas: drawer wrap and drawer board are board-
        // invariant (turn edge + tab sum is constant), liner is L - 2t - 1,
        // sleeve wrap 293.4 + 4t by 571.8 + 8t, sleeve board strip
        // (211 + t) by (548 + 8t), end piece (62 + 2t) by (212 + 2t).
        const at = (t: number) => pieceSizes({ ...params, thickness: t, rigid: { ...params.rigid!, boardThickness: t } });
        expect(at(0.5)).toEqual({
            drawer: [462.3, 462.3],
            liner: [208, 208],
            sleeve: [295.4, 575.8],
            'drawer-board': [330, 330],
            'sleeve-board': [211.5, 552],
            'sleeve-end-board': [63, 213],
        });
        expect(at(4)).toEqual({
            drawer: [462.3, 462.3],
            liner: [201, 201],
            sleeve: [309.4, 603.8],
            'drawer-board': [330, 330],
            'sleeve-board': [215, 580],
            'sleeve-end-board': [70, 220],
        });
    });

    it('draws 16 drawer-board cut segments, 4 + 52 mm on each of 8 lines', () => {
        // DXF/code (drawerBoardPanels): 8 cut lines from the outer edge to the
        // fold corner (60 mm at H = 60), each split by a 4 mm bridge into a
        // 4 mm outer segment and a 52 mm inner segment. The 52 is that inner
        // segment length, not a 52 x 52 corner cutout: the corner regions are
        // part of the chamfered backdrop board, with 4 fold lines, and no
        // separate corner-cutout panels are emitted or counted.
        const panels = generateDieline(params).panels.filter((p) => p.part === 'drawer-board');
        const lines = panels.filter((p) => p.id.startsWith('board-line-'));
        expect(lines).toHaveLength(16);
        const lengths = lines
            .map((p) => Math.hypot(p.polygon[1].x - p.polygon[0].x, p.polygon[1].y - p.polygon[0].y))
            .sort((a, b) => a - b);
        expect(lengths).toEqual([...Array(8).fill(4), ...Array(8).fill(52)]);
        expect(panels.find((p) => p.id === 'board-backdrop')?.polygon).toHaveLength(8);
        expect(panels.filter((p) => p.id.startsWith('board-flap-'))).toHaveLength(4);
    });

    it('forces the hidden clearance 1.5 / turn-in 16 preset, whatever a draft stored', () => {
        const dirty = { ...params, rigid: { ...params.rigid!, turnIn: 30, lidClearance: 9 } };
        expect(pieceSizes(dirty)).toEqual(pieceSizes(params));
        // Picker patches restore the preset in the stored params too.
        expect(squareDrawerSizeModePatch(dirty, 'inner').rigid).toMatchObject({ turnIn: 16, lidClearance: 1.5 });
        expect(squareDrawerBoardPatch(dirty, 3).rigid).toMatchObject({ boardThickness: 3, turnIn: 16, lidClearance: 1.5 });
    });

    it('has no flap groups, so Flap Details shows the generic empty state', () => {
        // No Pacdora flap groups were recorded for 36201103; none are invented.
        expect(flapGroups(params)).toEqual([]);
    });

    it('leaves other rigid drawers on the combined sheet with the end piece in sleeve-board', () => {
        const generic = generateDieline({ ...params, options: undefined });
        expect(generic.perPieceOverallSize).toBeUndefined();
        expect(generic.parts).not.toContain('sleeve-end-board');
        expect(generic.panels.find((p) => p.id === 'sboard-end')?.part).toBe('sleeve-board');
        expect(sheetBoxes(generic)).toHaveLength(1);
    });

    // Pacdora readings at t = 2 mm, entered 210 x 210 x 60. Stored params stay manufacture.
    it('shows the Pacdora inner and outer sizes for a manufacture size', () => {
        expect(squareDrawerSizeMode(params)).toBe('manufacture');
        const shown = (mode: 'inner' | 'outer') => {
            const p = { ...params, squareDrawerSizeMode: mode };
            return [squareDrawerDisplayValue(p, 'length'), squareDrawerDisplayValue(p, 'width'), squareDrawerDisplayValue(p, 'depth')];
        };
        expect(shown('inner')).toEqual([205.7, 205.7, 57.85]);
        expect(shown('outer')).toEqual([213.3, 210.8, 60.8]);
    });

    it('uses affine thickness offsets, not a t / 2 scale', () => {
        // Inner L/W -0.3 - 2t, inner H -0.15 - t; outer L +1.3 + t, outer W/H +0.8 constant.
        const offsets = (mode: 'inner' | 'outer', t: number) => (['length', 'width', 'depth'] as const)
            .map((key) => squareDrawerOffset(params, mode, key, t));
        expect(offsets('inner', 1)).toEqual([-2.3, -2.3, -1.15]);
        expect(offsets('inner', 4)).toEqual([-8.3, -8.3, -4.15]);
        expect(offsets('outer', 1)).toEqual([2.3, 0.8, 0.8]);
        expect(offsets('outer', 4)).toEqual([5.3, 0.8, 0.8]);
    });

    it('keeps the entered numbers when switching mode and moves the stored manufacture size', () => {
        const inner = { ...params, ...squareDrawerSizeModePatch(params, 'inner') };
        expect(inner.squareDrawerSizeMode).toBe('inner');
        expect([inner.length, inner.width, inner.depth]).toEqual([214.3, 214.3, 62.15]);
        expect([squareDrawerDisplayValue(inner, 'length'), squareDrawerDisplayValue(inner, 'width'), squareDrawerDisplayValue(inner, 'depth')])
            .toEqual([210, 210, 60]);

        const outer = { ...inner, ...squareDrawerSizeModePatch(inner, 'outer') };
        expect([outer.length, outer.width, outer.depth]).toEqual([206.7, 209.2, 59.2]);
        expect([squareDrawerDisplayValue(outer, 'length'), squareDrawerDisplayValue(outer, 'width'), squareDrawerDisplayValue(outer, 'depth')])
            .toEqual([210, 210, 60]);

        const back = { ...outer, ...squareDrawerSizeModePatch(outer, 'manufacture') };
        expect([back.length, back.width, back.depth]).toEqual([210, 210, 60]);
    });

    it('commits an entered inner or outer value as manufacture', () => {
        expect(squareDrawerManufactureValue(params, 'length', 210, 'inner')).toBe(214.3);
        expect(squareDrawerManufactureValue(params, 'depth', 60, 'inner')).toBe(62.15);
        expect(squareDrawerManufactureValue(params, 'length', 210, 'outer')).toBe(206.7);
        expect(squareDrawerManufactureValue(params, 'width', 210, 'outer')).toBe(209.2);
        expect(squareDrawerManufactureValue(params, 'depth', 60, 'outer')).toBe(59.2);
    });

    it('keeps the displayed mode size when the board thickness changes', () => {
        const inner = { ...params, ...squareDrawerSizeModePatch(params, 'inner') };
        const thicker = { ...inner, ...squareDrawerBoardPatch(inner, 3) };
        expect(thicker.thickness).toBe(3);
        expect(thicker.rigid?.boardThickness).toBe(3);
        // Affine inner offsets at t = 3: -0.3 - 2t = -6.3, -0.15 - t = -3.15.
        expect([thicker.length, thicker.width, thicker.depth]).toEqual([216.3, 216.3, 63.15]);
        expect([squareDrawerDisplayValue(thicker, 'length'), squareDrawerDisplayValue(thicker, 'width'), squareDrawerDisplayValue(thicker, 'depth')])
            .toEqual([210, 210, 60]);
    });

    it('gates on the 36201103 option only', () => {
        expect(isSquareDrawer36201103(params)).toBe(true);
        expect(isSquareDrawer36201103({ ...params, options: undefined })).toBe(false);
        expect(isSquareDrawer36201103({ ...params, options: { squareDrawer36201103: false } })).toBe(false);
        expect(isSquareDrawer36201103(null)).toBe(false);
    });
});
