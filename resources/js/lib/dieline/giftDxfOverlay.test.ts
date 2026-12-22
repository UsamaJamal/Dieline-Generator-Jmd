import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { dielineToDxf } from '../export/dxf';

const params: BoxParams = {
    style: 'flip-top-gift', length: 304, width: 304, depth: 101, thickness: 1.5, unit: 'mm', construction: 'folding',
};

function compareLayers(path: string, p: BoxParams) {
    const sheet = generateDieline(p);
    const dxf = dielineToDxf(sheet);
    // The project comparator samples both ways in sheet mm and rejects
    // unsupported entities. Never turn on missing layers just for the test.
    const report = compareDielineDxf(readFileSync(path, 'utf8'), dxf, .02);
    expect(report.referenceOverallMm).toEqual(sheet.overallSize);
    expect(report.candidateOverallMm).toEqual(sheet.overallSize);
    expect(report.layers).toMatchObject({
        cut: { status: 'sampled match' },
        crease: { status: 'sampled match' },
        bleed: { status: 'sampled match' },
    });
}

it('15001103 E exports the full cut, scores and measured 5 mm bleed', { timeout: 60000 }, () => {
    compareLayers('resources/js/fixtures/dielines/flip-top-gift-15001103-304x304x101-e-flute-1.5mm-reference.dxf', params);
});

it('15001103 changes the locking return and reliefs independently at 3 mm', { timeout: 15000 }, () => {
    const sheet = generateDieline({ ...params, thickness: 3 });
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    expect(panel('side-left-inner').polygon).toEqual(expect.arrayContaining([
        { x: 158.5, y: 6.5 }, { x: 162, y: 0 }, { x: 216, y: 0 }, { x: 219.5, y: 6.5 },
    ]));
    expect(panel('front').hinge).toMatchObject({ a: { x: 98, y: 215.5 }, b: { x: 98, y: 514.5 } });
    expect(panel('back').hinge).toMatchObject({ a: { x: 402, y: 214 }, b: { x: 402, y: 516 } });
    expect(panel('lid-front-ear-left').polygon).toContainEqual({ x: 908, y: 216 });
    expect(Math.min(...panel('lid-front-ear-left').polygon.map(q => q.y))).toBe(130);
});

it('15001103 never restores a measured bleed when bleed is disabled', { timeout: 15000 }, () => {
    const sheet = generateDieline({ ...params, flapSizes: { bleed: 0 } });
    expect(sheet.bleedPath).toBe('');
    expect(dielineToDxf(sheet)).not.toContain('\n8\nBLEED\n');
});

// 153080 is an external supplied DXF. Its stock label and size mode are unknown.
it('153080 overlays the supplied 306 × 201 × 61 export at 1.5 mm', { timeout: 60000 }, () => {
    compareLayers('resources/js/fixtures/dielines/double-snap-lock-153080-306x201x61-geometry.dxf', {
        ...params, style: 'double-snap-lock', length: 306, width: 201, depth: 61,
    });
});
