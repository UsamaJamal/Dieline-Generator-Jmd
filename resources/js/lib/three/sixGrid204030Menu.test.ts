import read from '@/fixtures/dielines/folding-box-6-grid-204030-menu.json';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { boxStock } from './boxStock';
import { fitStockToSize, thicknessRange } from './materials';

const FLUTES = ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa'];
const box = ([length, width, depth]: number[], more: Partial<BoxParams> = {}) =>
    ({ style: 'six-grid', construction: 'folding', unit: 'mm', length, width, depth, thickness: 1, ...more }) as BoxParams;
const on = (params: BoxParams) => FLUTES.filter((f) => boxStock(params, `corrugated-${f}`) === 'on');

describe('Pacdora 204030: the material menu follows the size', () => {
    it.each(read.menu as [number[], string][])('%j offers up to %s-flute', (size, last) => {
        const want = FLUTES.slice(0, FLUTES.indexOf(last.toLowerCase()) + 1);
        expect(on(box(size))).toEqual(want);
        expect(on(box(size.map((v) => v / 25.4), { unit: 'in' }))).toEqual(want);
        expect(boxStock(box(size), 'corrugated-custom')).toBe(want.length ? 'on' : 'greyed');
        for (const f of FLUTES.slice(want.length)) expect(boxStock(box(size), `corrugated-${f}`)).toBe('greyed');
    });

    it.each(read.ranges as unknown as [number[], Record<string, number[]>][])('%j shows the ranges %j', (size, ranges) => {
        for (const [flute, [min, max]] of Object.entries(ranges)) expect(thicknessRange(box(size), `corrugated-${flute}`), flute).toMatchObject({ min, max });
    });

    it.each(read.edits as [number[], string, number, string, number][])('%j: a size edit turns %s %d mm into %s %d mm', (size, from, mm, to, then) => {
        const { params, material } = fitStockToSize(box(size, { thickness: mm }), from);
        expect([material, params.thickness]).toEqual([to, then]);
    });
});
