import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { partyFavorNativeVectors } from './styles/partyFavorNative';

const params: BoxParams = {
    style: 'reverse-tuck', construction: 'folding', unit: 'mm', length: 160, width: 160, depth: 160, thickness: 2.2,
    options: { bottom: 'snap-lock', partyFavor: true }, flapSizes: { glue: 25, bleed: 3 },
};

describe('Party Favor Pacdora 112030 native cut and crease profile', () => {
    it('draws the 2.2 mm Manufacturing reference landmarks and both slotted heart types', () => {
        const vectors = partyFavorNativeVectors(params)!;
        expect(vectors.cutPath).toContain('L31.266305 59.28861 A40 40 0 0 1 66 -0.55');
        expect(vectors.cutPath).toContain('L261.1 87 A2.45 2.45 0 0 0 266 87');
        expect(vectors.cutPath).toContain('A40 40 0 0 1 621.1 -0.55');
        expect(vectors.cutPath).toContain('L584 424.25 A8 8 0 0 1 576 432.25');
        expect(vectors.cutPath).toContain('L450.5 461.25 A8 8 0 0 1 442.5 469.25');
        expect(vectors.cutPath).toContain('M102.55 70.8 A2.45 2.45 0 0 1 107.45 70.8 L107.45 165.9');
        expect(vectors.creasePaths).toHaveLength(18);
        expect(vectors.creasePaths).toContain('M225 118.35 L305 118.35');
        expect(vectors.creasePaths).toContain('M505.714143 357.25 L664 357.25');
    });

    it('feeds those geometry paths through the editor generator without shifting its measured sheet dimensions', () => {
        const vectors = partyFavorNativeVectors(params)!;
        const result = generateDieline(params);
        expect(result.cutPath).toBe(vectors.cutPath);
        expect(result.creasePaths).toEqual(vectors.creasePaths);
        expect(result.overallSize.width).toBeCloseTo(664, 5);
        expect(result.overallSize.height).toBeCloseTo(469.25, 5);
    });

    it('does not replace other dimensions, box styles, or customized flaps', () => {
        expect(partyFavorNativeVectors({ ...params, length: 161 })).toBeUndefined();
        expect(partyFavorNativeVectors({ ...params, options: { bottom: 'snap-lock' } })).toBeUndefined();
        expect(partyFavorNativeVectors({ ...params, flapSizes: { glue: 26 } })).toBeUndefined();
        expect(partyFavorNativeVectors({ ...params, options: { ...params.options, window: true } })).toBeUndefined();
    });
});
