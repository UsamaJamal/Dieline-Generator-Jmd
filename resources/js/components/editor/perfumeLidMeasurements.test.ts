import { expect, it } from 'vitest';
import { bounds, generateDieline } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { perfumeLidDetails, perfumeLidMarks } from './perfumeLidMeasurements';

const p: BoxParams = {
    style: 'lid-base', options: { perfumeLid: true }, construction: 'folding',
    unit: 'mm', length: 240, width: 200, depth: 60, thickness: 1.5,
};

// 16001002, Manufacture dimensions. SVG readings in perfume-box-with-lid-16001002.md.
it.for([
    ['art-200g', .20, 736.10, 321.30, .70, .90, 1, 0],
    ['white-210g', .27, 736.53, 321.80, .99, 1.26, 1, .5],
    ['art-350g', .32, 736.88, 322.20, 1.24, 1.56, 1, .5],
    ['kraft-250g', .33, 736.92, 322.25, 1.26, 1.59, 1, .5],
    ['corrugated-f', 1.2, 741.30, 327.50, 3.90, 5.10, 1.5, 1],
    ['corrugated-e', 1.5, 744, 330.50, 6, 7.5, 1.5, 1],
    ['corrugated-b', 3, 753, 341, 12, 15, 3, 2],
] as const)('16001002 marks follow %s', ([, thickness, width, height, fitL, fitW, radius, inset]) => {
    const params = { ...p, thickness };
    const sheet = generateDieline(params);
    expect(sheet.overallSize).toEqual({ width, height });
    const base = bounds(sheet.panels.filter(panel => panel.part === 'base').map(panel => panel.polygon));
    expect(base).toMatchObject({ minX: 0, width: 360, height: 320 });
    expect(bounds(sheet.panels.filter(panel => panel.part === 'lid').map(panel => panel.polygon)).minX).toBe(375);
    const fit = perfumeLidMarks(sheet, params, 'outside', null, ['gableGlue']);
    expect(fit.map(m => m.text)).toEqual([`${fitL} mm`, `${fitW} mm`]);
    const marks = perfumeLidMarks(sheet, params, 'outside', null, []);
    const relief = marks.find(m => m.key === 'gableK3')!;
    expect(relief.text).toBe(`${radius} mm`);
    expect(sheet.panels.find(panel => panel.id === 'base-right-top-corner')!.polygon).toContainEqual(relief.to);
    const crease = marks.find(m => m.key === 'gableMR')!;
    expect(crease.text).toBe(`${inset} mm`);
    if (inset) expect(crease.line!.b.y - crease.line!.a.y).toBeCloseTo(inset, 5);
    else expect(crease.line).toBeUndefined();
    const mirrored = perfumeLidMarks(sheet, params, 'inside', 'gableK3', []);
    expect(mirrored[0].to!.x + relief.to!.x).toBeCloseTo(width, 5);
});

it('converts allowances to inches after applying the millimetre rule', () => {
    const details = perfumeLidDetails({ ...p, unit: 'in', length: 240 / 25.4, width: 200 / 25.4, depth: 60 / 25.4, thickness: .33 / 25.4 });
    expect(details[0]).toMatchObject({ unit: 'in', value: .0496 });
    expect(details[0].children![0].value).toBe(.0626);
});
