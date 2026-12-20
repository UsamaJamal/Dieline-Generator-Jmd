import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { dielineToDxf } from '../export/dxf';
import { generateDieline } from './index';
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

const rscB: BoxParams = { ...params, length: 434, width: 214, depth: 278, thickness: 3 };
const optIn = { rscReference: 'pacdora-200010-b3-manufacture-v1' as const };
const realDxf = (p: BoxParams) => dielineToDxf(generateDieline(p));
const linesOn = (dxf: string, layer: string) =>
    [...dxf.matchAll(new RegExp(`^0\\nLINE\\n8\\n${layer}$`, 'gm'))].length;

it('exports the explicit measured Pacdora RSC B3 Manufacture profile on three layers', () => {
    const result = generateDieline({ ...rscB, options: optIn });
    expect(result.overallSize).toEqual({ width: 1340, height: 494 });
    const measured = dielineToDxf(result);
    expect(['CUT', 'FOLD', 'BLEED'].map(layer => linesOn(measured, layer))).toEqual([220, 12, 12]);
    expect(['CUT', 'FOLD', 'BLEED'].map(layer => linesOn(realDxf(rscB), layer))).toEqual([38, 12, 0]);
});

it('keeps alternate cases out of the B3 reference route', () => {
    const controls: BoxParams[] = [
        params, { ...rscB, depth: 279 }, { ...rscB, thickness: 2.99 },
        { ...rscB, style: 'full-overlap' }, { ...rscB, style: 'half-slotted' },
        { ...rscB, options: { flaps: 'rsc' } },
        { ...rscB, flapSizes: { bleed: 0 } }, { ...rscB, flapSizes: { bleed: 4 } },
        { ...rscB, unit: 'in', length: 434 / 25.4, width: 214 / 25.4, depth: 278 / 25.4, thickness: 3 / 25.4 },
    ];
    for (const legacy of controls) {
        expect(realDxf({ ...legacy, options: { ...legacy.options, ...optIn } })).toBe(realDxf(legacy));
    }
});
