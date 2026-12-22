import { expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import seeds from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';

const slug = 'full-overlap';
const preset = newBoxParams(catalogueMeasurement(seeds[slug] as BoxParams, slug)!.params);

// Pacdora 200030, Manufacture, B-flute 3 mm. The back and side creases are inset.
it.each(['outside', 'inside'] as const)('measures 0203 height on the front folds (%s)', side => {
    const params = drawingForMaterial({ ...preset, length: 434, width: 214, depth: 282, thickness: 3 }, 'corrugated-b');
    const sheet = generateDieline(params);
    expect(sheet.overallSize).toMatchObject({ width: 1339, height: 702 });
    const specs = pickBasicDimensions(sheet, side, params);
    expect(specs.map(s => s.valueMm)).toEqual([434, 214, 282]);
    const x = side === 'outside' ? 720 : 1339 - 720;
    expect(specs[0]).toMatchObject({ x1: side === 'outside' ? 45 : 1339 - 479, y1: 334, y2: 334 });
    expect(specs[1]).toMatchObject({ x1: side === 'outside' ? 479 : 1339 - 693, labelBelowLine: true, y1: 334, y2: 334 });
    expect(specs[2]).toMatchObject({ orientation: 'vertical', x1: x, x2: x, y1: 210, y2: 492 });
});

// Local resize checks. These are not additional Pacdora captures.
it.each([
    [300, 200, 150, 'corrugated-b', 3],
    [410, 210, 263, 'corrugated-e', 1.5],
    [360, 180, 225, 'corrugated-c', 4],
] as const)('uses the real front span after resizing to %i × %i × %i', (length, width, depth, stock, thickness) => {
    const params = drawingForMaterial({ ...preset, length, width, depth, thickness }, stock);
    const sheet = generateDieline(params);
    const specs = pickBasicDimensions(sheet, 'outside', params);
    [length, width, depth].forEach((mm, i) => expect(specs[i].valueMm).toBeCloseTo(mm, 8));
    expect(specs[2].y2 - specs[2].y1).toBeCloseTo(depth, 8);
});
