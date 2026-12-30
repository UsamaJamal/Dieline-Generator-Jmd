import { it, expect } from 'vitest';
import { editorCatalogueMeasurement } from './catalogueMeasurements';
import { generateDieline, validateParams } from './index';
import { thicknessRange } from '../three/materials';

const { params } = editorCatalogueMeasurement({ style: 'gift-sleeve', construction: 'rigid', unit: 'mm',
    length: 184.3, width: 50, depth: 30, thickness: 2 }, 'sleeve-pen-box-36201107')!;
it('36201107 opens at the recorded manufacture dimensions', () => {
    const sizes = generateDieline(params).sizes!;
    expect(sizes.inner).toEqual({ length: 180, width: 45.7, depth: 27.85 });
    expect(sizes.outer).toEqual({ length: 187.6, width: 50.8, depth: 30.8 });
});
for (const sleevePenMode of ['inside', 'outer'] as const) {
    it('36201107 reinterprets the same entries in ' + sleevePenMode, () => {
        const sizes = generateDieline({ ...params, sleevePenMode }).sizes!;
        expect(sizes[sleevePenMode === 'inside' ? 'inner' : 'outer']).toEqual({ length: 184.3, width: 50, depth: 30 });
    });
}
it('36201107 validates endpoints without extrapolating 2 mm offsets', () => {
    expect(thicknessRange(params, 'board')).toEqual({ min: 0.5, max: 5, fixed: false });
    for (const thickness of [0.5, 5]) {
        const p = { ...params, thickness };
        expect(validateParams(p)).toEqual([]);
        expect(generateDieline(p).sizes).toBeUndefined();
    }
    for (const thickness of [0.49, 5.01]) expect(validateParams({ ...params, thickness }).length).toBeGreaterThan(0);
});
