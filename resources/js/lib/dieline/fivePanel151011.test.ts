import { dielineToDxf } from '../export/dxf';
import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { resolveFlaps } from './flaps';
import { generateFivePanelFolder } from './styles/corrugated';

// Pacdora 151011 live editor, 300 × 200 × 50 mm in Manufacture dimensions.
it.each([
    [0.46, 525.69],
    [0.5, 525.75],
    [1.5, 527.25],
    [3, 529.5],
])('matches the measured 151011 net and default bleed at %s mm', (thickness, height) => {
    const params: BoxParams = { style: 'five-panel-folder', length: 300, width: 200, depth: 50, thickness, unit: 'mm', construction: 'corrugated' };
    const sizes = resolveFlaps(params);
    const result = generateFivePanelFolder(params);
    expect(result.overallSize).toEqual({ width: 400, height });
    expect(sizes.foldOffset).toBeCloseTo(thickness, 6);
    expect(sizes.cornerFlap).toBeCloseTo(50 + thickness, 6);
    expect(sizes.lidFlap).toBe(25);
    expect(result.bleed).toBe(5);
    expect(dielineToDxf(result)).toContain('\n8\nBLEED\n');
    expect(generateFivePanelFolder({ ...params, flapSizes: { bleed: 2 } }).bleed).toBe(2);
});
