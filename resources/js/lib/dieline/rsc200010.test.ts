import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { dielineToDxf } from '../export/dxf';
import { generateSlotted } from './styles/shipping';

const params: BoxParams = { style: 'rsc', length: 300, width: 200, depth: 150, thickness: 1.5, unit: 'mm', construction: 'corrugated' };

// Pacdora 200010, 300 × 200 × 150 Manufacture, E-flute 1.5 mm (signed-in reference DXF).
it('matches the measured RSC E-flute sheet and full short-side hinge', () => {
    const result = generateSlotted(params);
    expect(result.overallSize).toEqual({ width: 1044, height: 351 });
    const top = result.panels.find(p => p.id === 'top-side-1')?.hinge;
    expect(top).toBeDefined();
    expect(top!.a.y).toBeCloseTo(101.5, 6);
    expect(Math.abs(top!.b.x - top!.a.x)).toBeCloseTo(200, 6);
    expect(result.bleedPath).toContain('41.5');
    expect(dielineToDxf(result)).toContain('\n8\nBLEED\n');
    expect(dielineToDxf(generateSlotted({ ...params, flapSizes: { bleed: 0 } }))).not.toContain('\n8\nBLEED\n');
});

it('leaves the separately observed B-flute sheet size unchanged', () => {
    const result = generateSlotted({ ...params, thickness: 3 });
    expect(result.overallSize).toEqual({ width: 1044, height: 352 });
});
