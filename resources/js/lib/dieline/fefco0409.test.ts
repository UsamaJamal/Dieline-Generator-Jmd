import { dielineToDxf } from '../export/dxf';
import { expect, it } from 'vitest';
import type { BoxParams, FlapKey } from '../../types/design';
import { resolveFlaps } from './flaps';
import { generateFefco0409 } from './styles/fefco-0409';
import reference from './reference/fefco-0409.json';
import { referencePath, type ReferenceEntity } from './styles/reference-paths';
import { boxMaxThickness, boxStock } from '../three/boxStock';
import { pacdoraFormSize } from './size';
import type { Pt } from '../../types/design';

const box: BoxParams = { style: 'fefco-0409', length: 305, width: 202, depth: 62, thickness: 1.5, unit: 'mm', construction: 'folding' };
const baseline = generateFefco0409(box);

function segments(path: string) {
    let previous: Pt | undefined;
    return [...path.matchAll(/([ML])\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].flatMap(([, command, x, y]) => {
        const point = { x: Number(x), y: Number(y) };
        const pair = command === 'L' && previous ? [[previous, point] as const] : [];
        previous = point;
        return pair;
    });
}

it.each(['cuts', 'folds', 'bleeds'] as const)('matches DXF %s within the curve sampling tolerance', (layer) => {
    const origin = baseline.panels.find((p) => p.id === 'left')!.polygon[0];
    const expected = segments((reference.entities as ReferenceEntity[]).filter((e) => e.layer === layer)
        .map((e) => referencePath(e, (p) => ({ x: p.x - 30, y: origin.y + 432.75 - p.y }))).join(' '));
    const actual = segments(layer === 'cuts' ? baseline.cutPath : layer === 'folds' ? baseline.creasePaths.join(' ') : baseline.bleedPath);
    if (layer === 'bleeds') actual.push([actual.at(-1)![1], actual[0][0]]);
    const error = (source: typeof expected, target: typeof actual) => source.flatMap((segment) =>
        segment.map((p) => ({ p, distance: Math.min(...target.map(([a, b]) => {
            const dx = b.x - a.x, dy = b.y - a.y;
            const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
        })) }))).sort((a, b) => b.distance - a.distance)[0];
    const missing = error(expected, actual);
    expect(missing.distance, JSON.stringify(missing.p)).toBeLessThan(.02);
    const extra = error(actual, expected);
    expect(extra.distance, JSON.stringify(extra.p)).toBeLessThan(.02);
});
const checks: [FlapKey, number, RegExp][] = [
    ['cornerFlap', 70, /^(left|right|base|end)-/],
    ['fefcoCornerAngle', 10, /^(left|right|end)-/],
    ['fefcoCornerRadius', 3, /^(left|right|end)-/],
    ['fefcoThumbDepth', 12, /^end$/],
    ['fefcoThumbRadius', 12, /^end$/],
    ['fefcoThumbOffset', 130, /^end$/],
    ['lidDepth', 70, /^cover-/],
    ['foldOffset', 2.5, /^(left-|end|base|cover)/],
    ['fefcoSecondLayerOffset', 6, /^(cover|end)/],
    ['bleed', 8, /^$/],
];

function relativePanels(result: typeof baseline) {
    const origin = result.panels.find((p) => p.id === 'left')!.polygon[0];
    return new Map(result.panels.map((p) => [p.id, p.polygon.map((v) => [
        Math.round((v.x - origin.x) * 1000), Math.round((v.y - origin.y) * 1000),
    ])]));
}

it.each(checks)('%s changes its own FEFCO geometry', (key, value, affected) => {
    const result = generateFefco0409({ ...box, flapSizes: { [key]: value } });
    const before = relativePanels(baseline);
    const after = relativePanels(result);
    const changed = [...before.keys()].filter((id) => JSON.stringify(before.get(id)) !== JSON.stringify(after.get(id)));
    expect(result.bleedPath).not.toMatch(/NaN|Infinity/);
    if (key === 'bleed') {
        expect(changed).toEqual([]);
        expect(result.cutPath).toBe(baseline.cutPath);
        expect(result.creasePaths).toEqual(baseline.creasePaths);
        expect(result.bleedPath).not.toBe(baseline.bleedPath);
    } else {
        expect(changed.length).toBeGreaterThan(0);
        expect(changed.every((id) => affected.test(id)), changed.join(', ')).toBe(true);
        expect(result.cutPath).not.toBe(baseline.cutPath);
    }
});

// Live reference: Pacdora 151010, 305 × 202 × 62 mm, Manufacture dimensions.
// The E baseline and fresh B/C/white/kraft DXFs were checked independently, layer by layer.
it.each([
    { thickness: 0.46, width: 590.16, height: 430.38, corner: 62, layer: 1.15, span: 304.08 },
    { thickness: 0.5, width: 590.2, height: 430.5, corner: 62, layer: 1.25, span: 304 },
    { thickness: 1.5, width: 590.5, height: 433.5, corner: 62.5, layer: 3.75, span: 302 },
    { thickness: 3, width: 591, height: 438, corner: 63, layer: 7.5, span: 299 },
    { thickness: 4, width: 591.5, height: 441, corner: 63.5, layer: 10, span: 297 },
])('uses the verified $thickness mm stock allowances without changing the nominal spine', ({ thickness, width, height, corner, layer, span }) => {
    const params: BoxParams = { ...box, thickness, construction: 'corrugated' };
    const actual = generateFefco0409(params);
    const fold = resolveFlaps(params);
    const right = actual.panels.find(panel => panel.id === 'right')?.hinge;
    const cover = actual.panels.find(panel => panel.id === 'cover')?.hinge;
    expect(actual.overallSize).toEqual({ width, height });
    expect(fold.cornerFlap).toBeCloseTo(corner, 6);
    expect(fold.foldOffset).toBeCloseTo(thickness, 6);
    expect(fold.fefcoSecondLayerOffset).toBeCloseTo(layer, 6);
    expect(right).toBeDefined();
    expect(cover).toBeDefined();
    expect(cover!.a.x - right!.a.x).toBeCloseTo(62, 6);
    expect(right!.b.y - right!.a.y).toBeCloseTo(span, 6);
});

// Paper take-up steps down to the 0.05 mm grid: sheet widths measured on
// Pacdora 151010 for art/white/kraft/custom paper at 305 x 202 x 62.
it.each([
    { thickness: 0.2, width: 590.1, height: 429.6 },
    { thickness: 0.27, width: 590.12, height: 429.81 },
    { thickness: 0.42, width: 590.17, height: 430.26 },
    { thickness: 0.55, width: 590.2, height: 430.65 },
    { thickness: 0.8, width: 590.3, height: 431.4 },
])('steps paper take-up at $thickness mm without a stock proof', ({ thickness, width, height }) => {
    const actual = generateFefco0409({ ...box, thickness, construction: 'corrugated' });
    expect(actual.overallSize.width).toBeCloseTo(width, 6);
    expect(actual.overallSize.height).toBeCloseTo(height, 6);
});

it('151010 material by dimension, custom cap and W<=L (re-inspection 2026-12-31)', () => {
    // Art 200g enabled small only, greyed baseline/large, never hidden.
    expect(boxStock({ ...box, length: 100, width: 80, depth: 40 }, 'art-200g')).toBe('on');
    expect(boxStock(box, 'art-200g')).toBe('greyed');
    expect(boxStock({ ...box, length: 900, width: 600, depth: 200 }, 'art-200g')).toBe('greyed');
    // Closed Pacdora list + greyed below Custom grades stay listed.
    expect(boxStock(box, 'art-157g')).toBe('none');
    expect(boxStock(box, 'corrugated-ac')).toBe('greyed');
    expect(boxStock(box, 'corrugated-aaa')).toBe('greyed');
    expect(boxStock(box, 'corrugated-custom')).toBe('on');
    // Custom corrugated 0.8-7.
    expect(boxMaxThickness(box)).toBe(7);
    // W at most L, L/W clamp 22.
    expect(pacdoraFormSize({ style: 'fefco-0409', length: 100, width: 150, depth: 62, unit: 'mm' })).toEqual({ width: 100 });
    expect(pacdoraFormSize({ style: 'fefco-0409', length: 10, width: 10, depth: 62, unit: 'mm' })).toEqual({ length: 22, width: 22 });
});

it('151010 has no safe line (Pacdora 2026-12-31)', () => {
    expect(baseline.safePath).toBe('');
    expect(generateFefco0409({ ...box, flapSizes: { bleed: 0 } }).safePath).toBe('');
});

it('exports print bleed on a separate DXF layer for 0409', () => {
    expect(dielineToDxf(baseline)).toContain('\n8\nBLEED\n');
    expect(dielineToDxf(generateFefco0409({ ...box, flapSizes: { bleed: 0 } }))).not.toContain('\n8\nBLEED\n');
});
