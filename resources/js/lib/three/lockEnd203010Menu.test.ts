import read from '@/fixtures/dielines/cartons-lock-end-203010-menu.json';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { generateDieline } from '../dieline';
import { boxStock } from './boxStock';
import { fitStockToSize, thicknessRange } from './materials';

const FLUTES = ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa'];
const box = ([length, width, depth]: number[], more: Partial<BoxParams> = {}) =>
    ({ style: 'lock-end', construction: 'folding', unit: 'mm', length, width, depth, thickness: 1, ...more }) as BoxParams;

describe('Pacdora 203010: the material menu follows the size', () => {
    it.each(read.menu as [number[], string][])('%j offers up to %s-flute', (size, last) => {
        const want = FLUTES.slice(0, FLUTES.indexOf(last.toLowerCase()) + 1);
        for (const f of FLUTES) expect(boxStock(box(size), `corrugated-${f}`), f).toBe(want.includes(f) ? 'on' : 'greyed');
    });

    it.each(read.ranges as unknown as [number[], Record<string, number[]>][])('%j shows the ranges %j', (size, ranges) => {
        for (const [flute, [min, max]] of Object.entries(ranges)) expect(thicknessRange(box(size), `corrugated-${flute}`), flute).toMatchObject({ min, max });
    });

    it.each(read.edits as [number[], string, number, string, number][])('%j: a size edit turns %s %d mm into %s %d mm', (size, from, mm, to, then) => {
        const { params, material } = fitStockToSize(box(size, { thickness: mm }), from);
        expect([material, params.thickness]).toEqual([to, then]);
    });

    it.each(read.info as [number[], string, number, number[], number[]][])('%j in %s %d mm: the Info panel', (size, stock, thickness, inner, outer) => {
        const { sizes } = generateDieline(box(size, { thickness, measuredEditorStock: stock }));
        expect([sizes!.inner, sizes!.outer].map((s) => [s.length, s.width, s.depth])).toEqual([inner, outer]);
    });
});
