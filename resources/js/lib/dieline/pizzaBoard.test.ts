import { expect, it } from 'vitest';
import live from '@/fixtures/dielines/pizza-156216-manufacture.json';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import type { BoxParams } from '../../types/design';
import { bounds, generateDieline } from './index';
import { pizzaDetails } from '../../components/editor/pizzaMeasurements';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices } from '../three/foldTree';

// Legacy drawings with the original E calibration and the earlier local 5 mm approximation. See docs/pacdora-reverse-engineering/trays-20261221.md.
const params: BoxParams = { style: 'hinged-lid-tray', length: 265, width: 267, depth: 47, thickness: 1.5, unit: 'mm', construction: 'folding' };

it.each([
    ['E', 1.5, 358, 723],
    ['A', 5, 351, 715],
] as const)('unmarked %s flute retains the saved geometry and fixed Manufacture dimensions', (_, thickness, width, height) => {
    const stock = { ...params, thickness };
    const sheet = generateDieline(stock);
    const cut = bounds(sheet.panels.map(panel => panel.polygon));
    expect(cut.width).toBeCloseTo(width, 5);
    expect(cut.height).toBeCloseTo(height, 5);
    expect(sheet.overallSize.width).toBeCloseTo(width, 5);
    expect(sheet.overallSize.height).toBeCloseTo(height, 5);
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    expect(panel('lid-right').hinge!.a.x - panel('lid-left').hinge!.a.x).toBeCloseTo(267, 5);
    expect(panel('back').hinge!.a.y - panel('lid-band').hinge!.a.y).toBeCloseTo(265, 5);
    expect(bounds([panel('lid-band').polygon]).height).toBeCloseTo(47, 5);
    expect(pizzaDetails(stock).find(field => field.key === 'pizzaLid')!.value).toBeCloseTo(bounds([panel('left').polygon]).width, 5);
    expect(bounds([panel('lid').holes![0]]).height).toBeGreaterThan(thickness);
    expect(summariseClashes(foldClashes(sheet.panels, .01))).toEqual([]);
    const tree = buildFoldTree(sheet.panels);
    for (const step of [0, .5, 1]) {
        const transforms = panelMatrices(tree, step);
        expect([...transforms.values()].every(m => m.elements.every(Number.isFinite))).toBe(true);
    }
});

it('redraws both cutting and scoring paths for A instead of retaining the E sheet', () => {
    const e = generateDieline(params);
    const a = generateDieline({ ...params, thickness: 5 });
    expect(a.cutPath).not.toBe(e.cutPath);
    expect(a.creasePaths).not.toEqual(e.creasePaths);
    expect(a.bleedPath).not.toBe(e.bleedPath);
    expect(generateDieline(params).cutPath).toBe(e.cutPath);
});

const factory = catalogueMeasurement(params, 'tuck-top-tray')!.params;
const drawing = (stock: string, thickness: number) => drawingForMaterial({ ...factory, thickness }, stock);

it.each(live)('matches 156216 Manufacture $stock panel sizes, origins and flap reach', (ref) => {
    const input = drawing(ref.stock, ref.caliper);
    const result = generateDieline(input);
    const get = (id: string) => result.panels.find(p => p.id === id)!;
    const size = (id: string) => bounds([get(id).polygon]);
    const check = (actual: number[], expected: number[]) => {
        expect(actual).toHaveLength(expected.length);
        actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 4));
    };
    expect(result.panels).toHaveLength(ref.faces);
    check([result.overallSize.width, result.overallSize.height], ref.sheet);
    check([size('lid').minX, size('lid').minY], ref.H);
    check([size('base').minY, size('front').minX, size('front').minY], [ref.F, ...ref.FB]);
    check([size('left').minX, size('left').minY, size('lid-left').width, size('lid-left').minY], [ref.FR, 419, ref.HR, 107]);
    check([size('lid-lip').minX, size('lid-lip').minY, size('lid-lip').height], ref.HT1);
    check([size(ref.faces === 14 ? 'lid-band' : 'lid-rim').height], [ref.HT2]);
    check([get('back').hinge!.a.y - get('lid-band').hinge!.a.y, get('base').hinge!.a.y - get('back').hinge!.a.y], [265, 47]);
    expect(pizzaDetails(input).find(d => d.key === 'pizzaLid')!.value).toBeCloseTo(size('left').width, 5);
    const tree = buildFoldTree(result.panels);
    for (const step of [0, .5, 1]) {
        const transforms = panelMatrices(tree, step);
        expect([...transforms.values()].every(m => m.elements.every(Number.isFinite))).toBe(true);
    }
});

it('selects the same calibrated E profile and bypasses unmeasured stock, caliper and dimension combinations', () => {
    const original = generateDieline(params);
    const e = generateDieline(drawing('corrugated-e', 1.5));
    // The public 156216 E reference confirms the same tool but a different
    // 5 mm print outline. The full measured overlay lives in publicDefaults20261222.
    expect([e.cutPath, e.creasePaths]).toEqual([original.cutPath, original.creasePaths]);
    const saved = generateDieline({ ...drawing('corrugated-e', 1.5), measuredPaperPreset: undefined });
    expect(saved.bleedPath).toBe(original.bleedPath);
    expect(e.dxfBleed).toBe(true);
    expect(e.bleedPath).not.toBe(saved.bleedPath);
    const white = drawing('white-350g', 0.5);
    for (const patch of [
        { pizzaStock: undefined }, { pizzaStock: 'white-custom', measuredPaperPreset: undefined },
        { pizzaStock: 'white-custom', thickness: 0.473 }, { thickness: 0.52 },
        { flapSizes: undefined }, { flapSizes: { standard: true, bleed: 5 } }, { length: 266 },
    ]) {
        const p = { ...white, ...patch };
        expect(generateDieline(p).cutPath).toBe(generateDieline({ ...p, flapSizes: undefined, pizzaStock: undefined }).cutPath);
    }
});

it.each(live)('checks local fold clearances for $stock', ref => {
    const sheet = generateDieline(drawing(ref.stock, ref.caliper));
    expect(summariseClashes(foldClashes(sheet.panels, .01))).toEqual([]);
});

// HT1 shoulder, tab flank, tip and free edge, in the same absolute frame as the SVG.
it.each([
    ['corrugated-n', 46.5, 56.5, 11, 100.5, 101.5, 8, 151.5],
    ['corrugated-f', 46.4, 55.8, 10.3, 100.3, 101.55, 7.3, 151.05],
    ['corrugated-c', 43.5, 53.5, 12.5, 97.5, 101.5, 4.5, 145.5],
    ['corrugated-a', 42.5, 53, 13.5, 96.5, 101.5, 4, 143.5],
    ['art-200g', 46.9, 59.3, 12.3, 101.3, 101.55, 10.8, 153.05],
    ['art-350g', 46.83, 59.2, 12.95, 101.18, 101.43, 10.7, 152.93],
    ['kraft-190g', 46.89, 59.25, 13, 101.24, 101.49, 10.75, 152.99],
    ['kraft-250g', 46.82, 59.15, 12.9, 101.17, 101.42, 10.65, 152.92],
    ['kraft-350g', 46.79, 58.55, 12.3, 101.04, 101.54, 10.05, 152.54],
    ['white-210g', 46.88, 59.25, 13, 101.23, 101.48, 10.75, 152.98],
    ['white-250g', 46.85, 59.15, 12.9, 101.15, 101.4, 10.65, 152.9],
    ['white-300g', 46.78, 58.6, 12.35, 101.08, 101.58, 10.1, 152.58],
    ['white-350g', 46.75, 58.5, 12.25, 101, 101.5, 10, 152.5],
    ['white-400g', 46.75, 58.45, 12.2, 100.95, 101.45, 9.95, 152.45],
] as const)('matches the measured %s lip shoulder and locking tab', (stock, x, y, lipY, foot, left, tipY, right) => {
    const input = drawing(stock, live.find(r => r.stock === stock)!.caliper);
    const lip = generateDieline(input).panels.find(p => p.id === 'lid-lip')!;
    for (const [u, v] of [[x, y], [x, lipY], [foot, lipY], [left, tipY], [right, tipY]]) {
        expect(lip.polygon).toContainEqual({ x: u, y: v });
    }
});

it.each([
    ['corrugated-a', 5, 96, 102, 2, 35.5, 55, 5, 498, 13, 502],
    ['corrugated-c', 4, 97, 103, 2.5, 37, 56, 4, 498.25, 13, 502.75],
] as const)('checks %s lock slots, slanted wing and lid recess', (stock, t, x, y, depth, wing, shoulder, edge, before, inset, after) => {
    const sheet = generateDieline(drawing(stock, t));
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    expect(panel('lid').holes!.map(q => bounds([q]))).toMatchObject([
        { minX: x, minY: y, width: 53, height: depth },
        { minX: x + 106, minY: y, width: 53, height: depth },
    ]);
    expect(panel('lid-left-top').polygon).toContainEqual({ x: wing, y: 0 });
    expect(panel('lid-left-top').polygon).toContainEqual({ x: wing + 4, y: shoulder });
    expect(panel('left').polygon).toContainEqual({ x: edge, y: before });
    expect(panel('left').polygon).toContainEqual({ x: inset, y: after });
});

it('uses clefts, a single folding lip and 90 mm flap recesses on White 350', () => {
    const sheet = generateDieline(drawing('white-350g', .5));
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    expect(panel('lid').holes).toBeUndefined();
    expect(panel('lid-lip').parentId).toBe('lid-band');
    expect(panel('lid').polygon.slice(1, 5)).toEqual([{ x: 100.5, y: 106.5 }, { x: 101, y: 107 }, { x: 153, y: 107 }, { x: 153.5, y: 106.5 }]);
    for (const y of [505.55, 595.55]) expect(panel('left').polygon).toContainEqual({ x: 9.5, y });
    for (const x of [135, 225]) expect(panel('front').polygon).toContainEqual({ x, y: 719.6 });
});
