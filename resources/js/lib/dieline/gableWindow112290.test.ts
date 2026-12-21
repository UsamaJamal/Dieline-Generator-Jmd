import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { bounds } from './geometry';

const measured: BoxParams = { style: 'gable', construction: 'folding', length: 300, width: 150, depth: 180,
    thickness: .5, unit: 'mm', options: { window: true, bottom: 'snap-lock' } };

describe('Gable with Window, Pacdora 112290 saved Manufacture dimensions', () => {
    it.each([.3, .5, .6, .7, .8, 1, 1.2, 1.5, 3, 4])('splits the walls as measured at %s mm', thickness => {
        const result = generateDieline({ ...measured, thickness });
        const p = (id: string) => result.panels.find(panel => panel.id === id)!;
        const sideWidth = thickness <= .5 ? 149.5 : 149;
        expect(result.overallSize.width).toBeCloseTo(795 + sideWidth, 3);
        expect(result.overallSize.height).toBeCloseTo(446.6, 2);
        expect(['glue', 'side-1', 'front', 'side-2'].map(id => p(id).hinge!.a.x)).toEqual([45, 345, 495, 795]);
        expect(bounds([p('side-2').polygon]).width).toBeCloseTo(sideWidth, 3);
        expect(bounds([p('front').holes![0]])).toMatchObject({ width: 240, height: 120 });
    });
    it('leaves the unbeveled wall row of an unmeasured variant unchanged', () => {
        const result = generateDieline({ ...measured, thickness: 1.5, options: { bottom: 'snap-lock' } });
        expect(result.overallSize.width).toBeCloseTo(944.5, 3);
    });
});
