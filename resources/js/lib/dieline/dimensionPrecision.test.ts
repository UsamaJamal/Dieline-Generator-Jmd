import { describe, expect, it } from 'vitest';
import { convertStoredDimension, formatMeasuredDimension, measuredDimensionValue } from './geometry';

describe('dimension precision', () => {
    it.each([5.56, 541.625, 0.33])('preserves stored %s mm across a mm → in → mm round trip', (mm) => {
        const inches = convertStoredDimension(mm, 'mm', 'in');
        expect(convertStoredDimension(inches, 'in', 'mm')).toBeCloseTo(mm, 6);
    });

    it('keeps presentation separate from the stored dimension', () => {
        expect(formatMeasuredDimension(5.56)).toBe('5.56 mm');
        expect(formatMeasuredDimension(541.625)).toBe('541.63 mm');
        expect(measuredDimensionValue(254, 'in')).toBe(10);
    });
});
