import resized from '@/fixtures/dielines/stock-after-resize.json';
import menus from '@/fixtures/dielines/material-menu-by-size.json';
import { foldingBoardTop } from '@/lib/dieline/boardRange';
import { roundThickness } from '@/lib/dieline/geometry';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { boxStock } from './boxStock';
import { fitStockToSize, thicknessRange } from './materials';

type Row = [number[], string];
const FLUTES = ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc', 'ab'];
/** The last flute that is on, as the readings name it. */
const TOP: Record<string, { last: string; mm: number; custom?: number }> = {
    none: { last: '', mm: 0.5 }, F: { last: 'f', mm: 1 }, E: { last: 'e', mm: 1.5 }, B: { last: 'b', mm: 3 }, BE: { last: 'be', mm: 4 }, A: { last: 'a', mm: 5 },
    // Its custom board stops at 5.5 mm, where BC-flute begins (read on Pacdora at 600 x 150 x 90).
    BB: { last: 'bb', mm: 6, custom: 5.5 }, AB: { last: 'ab', mm: 8, custom: 7 },
};
/** E-flute's own range reaches 2 mm; on 156260 it stops at 1.5. */
const topOf = (style: string, top: string) => (top === 'E' && style !== 'flip-top-folio' ? 2 : TOP[top].mm);
const box = (style: string, [length, width, depth]: number[], more: Partial<BoxParams> = {}) =>
    ({ style, construction: 'folding', unit: 'mm', length, width, depth, thickness: 1, ...more }) as BoxParams;

describe.each(Object.entries(menus.boxes))('Pacdora %s: the material menu follows the size', (_id, { style, rows }) => {
    it.each(rows as Row[])('%j offers up to %s-flute', (size, top) => {
        const params = box(style, size), { last, custom } = TOP[top], mm = topOf(style, top);
        const on = FLUTES.filter((f) => boxStock(params, `corrugated-${f}`) === 'on');
        expect(on).toEqual(FLUTES.slice(0, FLUTES.indexOf(last) + 1));
        expect(foldingBoardTop(params)).toBe(mm);
        expect(boxStock(params, 'corrugated-custom')).toBe(last ? 'on' : 'greyed');
        if (last) expect(thicknessRange(params, 'corrugated-custom')).toEqual({ min: 0.8, max: custom ?? mm, fixed: false });
    });

    it('reads the same sizes in inches', () => {
        for (const [size, top] of rows as Row[]) {
            expect(foldingBoardTop(box(style, size.map((v) => v / 25.4), { unit: 'in' }))).toBe(topOf(style, top));
        }
    });
});

describe.each(Object.entries(resized.boxes))('a size edit and the stock of %s, as on Pacdora', (style, rows) => {
    it.each(rows as [number[], string, number, string, number][])('%j: %s %d mm becomes %s %d mm', (size, from, mm, to, then) => {
        const { params, material } = fitStockToSize(box(style, size, { thickness: mm }), from);
        expect([material, params.thickness]).toEqual([to, then]);
    });
});

describe('a size edit and the stock of the box', () => {
    it('gives back the same box when nothing changes', () => {
        const same = box('hanging-flip-top-window', [120, 20, 160], { thickness: 1.5 });
        expect(fitStockToSize(same, 'corrugated-e').params).toBe(same);
    });

    it('works in inches', () => {
        const { params, material } = fitStockToSize(box('flip-top-folio', [8, 6, 4], { unit: 'in', thickness: 0.2 }), 'corrugated-a');
        expect([material, params.thickness]).toEqual(['corrugated-c', roundThickness(4 / 25.4, 'in')]);
    });

    it('leaves the boxes where it was not read alone', () => {
        const box100010 = box('reverse-tuck', [40, 30, 20], { thickness: 3 });
        for (const stock of ['corrugated-b', 'corrugated-custom', 'white-custom']) expect(fitStockToSize(box100010, stock)).toEqual({ params: box100010, material: stock });
    });

    it('offers custom papers from 0.1 mm on 11208301 only', () => {
        expect(thicknessRange(box('cake-handle', [150, 150, 151]), 'white-custom')).toEqual({ min: 0.1, max: 0.8, fixed: false });
        expect(thicknessRange(box('cake-handle', [150, 150, 151]), 'art-custom')).toEqual({ min: 0.1, max: 0.5, fixed: false });
        expect(thicknessRange(box('tuck-end-handle', [120, 60, 200]), 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
    });
});

describe('the editor\'s own size edit', () => {
    const start = (stock: string, thickness: number) => {
        useEditorStore.getState().setSource({ kind: 'parametric', params: box('fefco-0471', [165, 102, 83.5], { thickness }) });
        useEditorStore.setState(({ design }) => ({ design: { ...design, material: stock, source: { kind: 'parametric', params: box('fefco-0471', [165, 102, 83.5], { thickness }) } } }));
    };
    const now = () => {
        const { material, source } = useEditorStore.getState().design;
        return [material, source.kind === 'parametric' && source.params.thickness];
    };

    it('changes the stock when a size changes, not when the unit or the thickness does', () => {
        start('white-custom', 0.7);
        useEditorStore.getState().updateParams({ length: 165 });
        expect(now()).toEqual(['white-custom', 0.7]);
        useEditorStore.getState().updateParams({ unit: 'in', length: 165 / 25.4, width: 102 / 25.4, depth: 83.5 / 25.4, thickness: 0.7 / 25.4 });
        expect(now()[0]).toBe('white-custom');
        useEditorStore.getState().updateParams({ unit: 'mm', length: 165, width: 102, depth: 83.5, thickness: 0.6 });
        expect(now()).toEqual(['white-custom', 0.6]);
        useEditorStore.getState().updateParams({ length: 170 });
        expect(now()).toEqual(['art-200g', 0.2]);
    });
});
