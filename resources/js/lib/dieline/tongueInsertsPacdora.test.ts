import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';

/**
 * Tuck end box variation — tongue inserts, Pacdora 110810 (302 × 102 × 153.5 mm, corrugated).
 * Measured live on Pacdora's on-screen dieline at its E-flute default caliper (1.5 mm): the overall
 * cut sheet is 879.5 × 291 mm. Pacdora's custom-thickness field for this box is limited to 1.1–2 mm,
 * and the sheet extent does not move across that range, so this locks the absolute default match.
 */
const base: BoxParams = {
    style: 'tuck-tongue-inserts', length: 302, width: 102, depth: 153.5,
    unit: 'mm', thickness: 1.5, construction: 'corrugated',
};

describe('tongue inserts 110810 matches Pacdora', () => {
    it('overall sheet is 879.5 × 291 mm at the 1.5 mm default', () => {
        const { width, height } = generateDieline(base).overallSize;
        expect(width).toBeCloseTo(879.5, 1);
        expect(height).toBeCloseTo(291, 1);
    });
});
