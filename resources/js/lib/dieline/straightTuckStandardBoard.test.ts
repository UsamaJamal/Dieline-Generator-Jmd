import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline, newBoxParams } from './index';
import { dielineToDxf } from '../export/dxf';

const params: BoxParams = { style: 'straight-tuck', construction: 'folding', unit: 'mm', length: 120, width: 60, depth: 160, thickness: .5 };

describe('Straight Tuck default editor board response', () => {
    it.each([[.5, 309.25], [1.5, 308.25], [3, 306.75]])('uses the plain stock response from the editor at %s mm', (thickness, flatHeight) => {
        const input = { ...params, thickness };
        const editor = newBoxParams(input);
        expect(editor.flapSizes).toEqual({ standard: true });
        expect(generateDieline(editor).overallSize).toEqual({ width: 375.5, height: flatHeight });
        expect(dielineToDxf(generateDieline(editor))).toEqual(dielineToDxf(generateDieline(input)));
    });

    it('preserves explicit manual flaps and the other tuck variant', () => {
        const manual: BoxParams = { ...params, flapSizes: { standard: true, glue: 20 } };
        const window: BoxParams = { ...params, options: { window: true }, flapSizes: { standard: true } };
        expect(generateDieline(manual).overallSize).toEqual({ width: 380, height: 309.5 });
        expect(generateDieline(window).overallSize).toEqual({ width: 376, height: 309.5 });
    });
});
