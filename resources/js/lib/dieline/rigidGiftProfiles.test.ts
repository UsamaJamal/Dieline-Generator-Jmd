import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { extractPart, flapGroups, generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';
import { bounds } from './geometry';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';

const defaults: BoxParams[] = [
    { style: 'rigid-lid-base', rigidCoreProfile: 360012, length: 100, width: 100, depth: 110, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15, lidDepth: 22 } },
    { style: 'rigid-magnetic', rigidCoreProfile: 360150, length: 120, width: 110, depth: 110, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15, lidDepth: 22 } },
];
const cutExtents = (path: string) => bounds(svgPathToPolylines(path, { precise: true }).map(line => line.pts));

it('alternates width and length spans on the Luxury interior board at 220 × 100 × 75 mm', () => {
    const result = generateDieline({ ...defaults[1], length: 220, width: 100, depth: 75 });
    const board = extractPart(result, 'base-board');
    const points = svgPathToPolylines(board.cutPath, { precise: true }).flatMap(line => line.pts);
    for (const x of [95, 306, 401, 612]) {
        expect(points.some(point => Math.abs(point.x - x) < .01)).toBe(true);
    }
});

it.each([120, 220])('shortens the Luxury cover wrap shoulder when height decreases at length %i', length => {
    const result = generateDieline({ ...defaults[1], length, depth: 75 });
    const wrap = extractPart(result, 'lid');
    const points = svgPathToPolylines(wrap.cutPath, { precise: true }).flatMap(line => line.pts);
    const extent = bounds([points]);
    expect(points.some(p => Math.abs(p.x - extent.minX) < .01 && Math.abs(p.y - extent.minY - 33.5) < .01)).toBe(true);
    expect(points.some(p => Math.abs(p.x - extent.maxX) < .01 && Math.abs(p.y - extent.minY - 33.5) < .01)).toBe(true);
});

it('resizes the surprise lid board and paper by their measured height increments', () => {
    const before = generateDieline(defaults[0]);
    const after = generateDieline({ ...defaults[0], depth: 130 });
    for (const [part, growth] of [['base-board', 40], ['base', 40], ['lid-board', 4], ['lid', 6]] as const) {
        const initial = cutExtents(extractPart(before, part).cutPath);
        const resized = cutExtents(extractPart(after, part).cutPath);
        expect(resized.width - initial.width).toBeCloseTo(growth, 2);
        expect(resized.height - initial.height).toBeCloseTo(growth, 2);
    }
});

it('assigns Luxury cover width and height changes to the corresponding folded spans', () => {
    const params = defaults[1];
    const original = extractPart(generateDieline(params), 'lid-board');
    for (const change of [{ width: 140 }, { depth: 140 }]) {
        const resized = extractPart(generateDieline({ ...params, ...change }), 'lid-board');
        expect(cutExtents(resized.cutPath).height).toBeCloseTo(499, 2);
        const spans = resized.creasePaths.map(path => cutExtents(path).minY);
        const originalSpans = original.creasePaths.map(path => cutExtents(path).minY);
        expect(spans).not.toEqual(originalSpans);
    }
    const longer = extractPart(generateDieline({ ...params, length: 150 }), 'lid-board');
    expect(cutExtents(longer.cutPath).width).toBeCloseTo(150, 2);
});

it.each(defaults)('preserves the measured board and rebuilds $rigidCoreProfile', params => {
    const luxury = params.rigidCoreProfile === 360150;
    const result = generateDieline(params);
    expect(result.parts).toHaveLength(luxury ? 9 : 4);
    expect(flapGroups(params)).toEqual([]);
    const board = extractPart(result, luxury ? 'lid-board' : 'base-board');
    const extent = cutExtents(board.cutPath);
    expect(extent.width).toBeCloseTo(luxury ? 120 : 320, 2);
    expect(extent.height).toBeCloseTo(luxury ? 439 : 320, 2);
    const paper = extractPart(result, 'base');
    expect(dielineToDxf(paper)).toContain('\n8\nBLEED\n');
    expect(dielineToSvg(paper)).toContain('<path');
    for (const change of [{ length: params.length + 10.25 }, { width: params.width + 6 }, { depth: params.depth - 8 }]) {
        expect(generateDieline({ ...params, ...change }).cutPath).not.toBe(result.cutPath);
    }
    expect(generateDieline({ ...params, thickness: 3, rigid: { boardThickness: 3, turnIn: 15, lidDepth: 22 } }).cutPath).not.toBe(result.cutPath);
    for (const progress of [0, 0.5, 1]) {
        const pieces = buildAssembly(params.style, result, progress, 2);
        expect(pieces.length).toBeGreaterThan(1);
        expect(pieces.every(piece => piece.position.every(Number.isFinite))).toBe(true);
    }
}, 60000);

it.each([
    [360012, 'inside', 2, 'base-board', 328, 328],
    [360012, 'inside', 3, 'base-board', 332, 332],
    [360012, 'outer', 2, 'base-board', 307.9, 307.9],
    [360012, 'manufacture', 3, 'lid-board', 152.3, 152.3],
    [360150, 'inside', 2, 'lid-board', 129, 475],
    [360150, 'inside', 3, 'lid-board', 133, 491],
    [360150, 'outer', 2, 'lid-board', 119.7, 437.8],
    [360150, 'manufacture', 3, 'base-board', 420, 103],
] as const)('matches measured model %i in %s at %i mm for %s', (id, mode, thickness, part, width, height) => {
    const preset = defaults.find(p => p.rigidCoreProfile === id)!;
    const params: BoxParams = { ...preset, thickness, rigidGiftSizeMode: mode, rigid: { turnIn: 15, lidDepth: 22, boardThickness: thickness } };
    const sheet = extractPart(generateDieline(params), part);
    const extent = cutExtents(sheet.cutPath);
    expect(extent.width).toBeCloseTo(width, 2);
    expect(extent.height).toBeCloseTo(height, 2);
});

it('raises the surprise lid before the bottom walls open', () => {
    const params = defaults[0];
    const result = generateDieline(params);
    const frames = [0, .5, .95, 1].map(progress => buildAssembly(params.style, result, progress, 2));
    expect(frames[0].find(piece => piece.key === 'base')?.fold).toBe(0);
    expect(frames[3].find(piece => piece.key === 'base')?.fold).toBe(1);
    expect(frames[1].find(piece => piece.key === 'lid')!.position[1]).toBeGreaterThan(frames[3].find(piece => piece.key === 'lid')!.position[1]);
    expect(frames[2].find(piece => piece.key === 'base')?.fold).toBe(1);
});
