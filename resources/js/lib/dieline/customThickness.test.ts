import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, formatDimension } from '../../components/editor/dielineAnnotations';
import type { BoxParams } from '../../types/design';
import { drawingForMaterial } from './catalogueMeasurements';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/**
 * Custom white paper and custom corrugated board, up to and past 0.8 mm where the one ends and the other starts. The
 * readings are Pacdora's; the same table is in docs/pacdora-reverse-engineering/range-check.md.
 */
type Row = [stock: string, thickness: number, width: number, height: number, bleedWidth?: number | null, bleedHeight?: number];
const read = (file: string) => JSON.parse(readFileSync(`resources/js/lib/dieline/reference/${file}.json`, 'utf8'));
const READINGS = read('custom-thickness').boxes as Record<string, Row[]>;

function across(path: string) {
    const points = svgPathToPolylines(path, { arcSegments: 64 }).flatMap((line) => line.pts);
    const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

describe.each(Object.entries(READINGS))('custom thickness of %s', (id, rows) => {
    const range = read(`range/${id}`);
    const [length, width, depth] = range.rows[0].size;

    it.each(rows)('%s of %s mm has Pacdora\'s sheet and bleed', (stock, thickness, ...sizes) => {
        const params = { ...range.params, length, width, depth, thickness } as BoxParams;
        const result = generateDieline(drawingForMaterial(params, stock));
        const drawn = [...across(result.cutPath), ...across(result.bleedPath)];
        sizes.forEach((size, i) => size !== null && expect(Math.abs(drawn[i] - size!), ['cut width', 'cut height', 'bleed width', 'bleed height'][i]).toBeLessThan(i < 2 ? 0.02 : 0.06));
    });
});

it('leaves a design of 0.8 mm that says nothing about its stock as corrugated', () => {
    const range = read('range/114090');
    const [length, width, depth] = range.rows[0].size;
    const at = (more: object) => across(generateDieline({ ...range.params, length, width, depth, thickness: 0.8, ...more } as BoxParams).bleedPath)[0];
    expect(at({})).toBeCloseTo(490.6, 2);
    expect(at({ paperBoard: true })).toBeCloseTo(486.6, 2);
});

/** What stands on the overall arrows, to the last digit: Pacdora's own labels, in custom white paper. */
const LABELS: [id: string, thickness: number, labels: string[]][] = [
    ['10001001', 0.2, ['252.5', '205.4']], ['10001001', 0.25, ['252.5', '205.2']], ['10001001', 0.3, ['252.5', '205.1']],
    ['10001001', 0.32, ['252.5', '205']], ['10001001', 0.34, ['252.5', '205.34']], ['10001001', 0.35, ['252.5', '205.35']],
    ['10001001', 0.45, ['252.5', '205.05']], ['10001001', 0.46, ['252.5', '205.06']],
    ['103010', 0.3, ['377.9', '283.05']], ['103010', 0.45, ['377.9', '282.8']],
    ['110081', 0.45, ['488', '469.25']], ['110081', 0.52, ['488', '469.52']], ['110081', 0.6, ['487', '469.5']],
    ['114070', 0.2, ['558.7', '336.53']], ['114070', 0.25, ['558.7', '336.43']], ['114070', 0.3, ['558.7', '336.32']],
    ['116730', 0.25, ['417.9', '241.27']], ['116730', 0.45, ['417.9', '242.77']],
    ['120260', 0.3, ['334.4', '534.55']], ['120260', 0.45, ['334', '534.3']],
    ['128021', 0.25, ['556.1', '655.1', '512.6', '865.58']], ['128021', 0.45, ['556.5', '654.7', '512.6', '868.08']],
];
it.each(LABELS)('%s in %s mm says what Pacdora says', (id, thickness, labels) => {
    const range = read(`range/${id}`);
    const [length, width, depth] = range.rows[0].size;
    const result = generateDieline(drawingForMaterial({ ...range.params, length, width, depth, thickness } as BoxParams, 'white-custom'));
    expect(buildOverallDimensionSpecs(result).map((d) => formatDimension(d.labelMm ?? d.valueMm, 'mm').replace(/ ?mm/, ''))).toEqual(labels);
});
