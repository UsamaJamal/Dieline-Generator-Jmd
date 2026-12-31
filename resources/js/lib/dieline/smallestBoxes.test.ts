import { describe, expect, it } from 'vitest';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { resolveFlaps } from './flaps';
import { formDimensionMin, generateDieline, validateParams } from './index';
import { pacdoraFormSize } from './size';

/** The smallest box Pacdora's form takes, on each of the boxes it was read on: it must draw, fold and export whole. */
const BOXES: [BoxParams['style'], BoxParams['construction'], number[]][] = [
    ['cake-handle', 'folding', [0.5, 1]],
    ['tuck-end-handle', 'folding', [0.5, 1]],
    ['ampoule-lock-top', 'folding', [0.2, 0.5, 1, 3, 5]],
    ['gift-sleeve-128024', 'folding', [0.5, 1.5]],
    ['lock-end', 'folding', [0.5, 1]],
    ['rotating-gift', 'folding', [0.2, 0.5, 1, 3]],
    ['six-grid', 'folding', [0.5, 1]],
    ['flip-top-folio', 'folding', [0.5]],
    ['fefco-0471', 'folding', [0.5]],
    ['hanging-flip-top-window', 'folding', [0.5]],
    ['slide-square-gift', 'folding', [0.5]],
    ['rigid-flip-top-luxury', 'rigid', [0.5, 2]],
    ['rigid-box-with-lid', 'rigid', [0.5]],
    ['rigid-luxury-360090', 'rigid', [0.5]],
    ['rigid-luxury-360151', 'rigid', [0.5]],
];

const check = (params: BoxParams) => {
    expect(validateParams(params)).toEqual([]);
    const result = generateDieline(params);
    for (const path of [result.cutPath, ...result.creasePaths, result.bleedPath, dielineToSvg(result), dielineToDxf(result)]) expect(path).not.toMatch(/NaN|Infinity|undefined/);
    expect(Object.values(resolveFlaps(params)).every((v) => Number.isFinite(Number(v)))).toBe(true);
    expect(JSON.stringify(boxFlapPlaces(result, params, 4, () => 3))).not.toMatch(/NaN|Infinity/);
    expect(pickBasicDimensions(result, 'outside', params).length).toBeGreaterThan(0);
    const roots = buildFoldTree(result.panels);
    for (const amount of [0, 0.5, 1]) {
        for (const matrix of panelMatrices(roots, amount).values()) expect(matrix.elements.every(Number.isFinite)).toBe(true);
    }
};

describe('the smallest box of each form draws, folds and exports', () => {
    it.each(BOXES.flatMap(([style, construction, boards]) => boards.map((t) => [style, t, construction] as const)))('%s on %d mm', { timeout: 60_000 }, (style, thickness, construction) => {
        const base = { style, construction, unit: 'mm', thickness, ...(construction === 'rigid' ? { rigid: { boardThickness: thickness, turnIn: 20, magnet: true } } : {}) } as BoxParams;
        const typed = { ...base, length: formDimensionMin(base, 'length'), width: formDimensionMin(base, 'width'), depth: formDimensionMin(base, 'depth') };
        check({ ...typed, ...pacdoraFormSize(typed) });
    });

    it('112043: so high and narrow that it has no handle slot', { timeout: 60_000 }, () => {
        const params = { style: 'tuck-end-handle', construction: 'folding', unit: 'mm', thickness: 0.5, length: 20, width: 20, depth: 1500 } as BoxParams;
        check(params);
    });
});
