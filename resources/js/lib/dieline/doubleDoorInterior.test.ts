import { describe, expect, it } from 'vitest';
import { bounds } from './geometry';
import { generateDieline } from './index';
import type { BoxParams } from '@/types/design';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';

const params: BoxParams = { style: 'rigid-book', length: 123, width: 103, depth: 41.5, thickness: 1.5, unit: 'mm', construction: 'rigid', options: { doubleDoor: true } };
describe('Double Door interior sheets', () => {
    it('uses the given dimensions on the interior board', () => {
        const result = generateDieline(params);
        const panel = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        expect(panel('double-door-interior-floor').width).toBeCloseTo(123);
        expect(panel('double-door-interior-floor').height).toBeCloseTo(103);
        expect(panel('double-door-interior-back').height).toBeCloseTo(41.5);
        expect(panel('double-door-interior-left').width).toBeCloseTo(41.5);
    });
    it('makes rectangular turn-ins and folded corner ears on the wrap', () => {
        const result = generateDieline(params);
        for (const side of ['back', 'front', 'left', 'right']) {
            const flap = result.panels.find((p) => p.id === `base-turnin-${side}`)!;
            expect(new Set(flap.polygon.map((p) => p.x)).size).toBe(2);
            expect(new Set(flap.polygon.map((p) => p.y)).size).toBe(2);
            expect(flap.hinge).toBeDefined();
        }
        for (const corner of ['back-left', 'back-right', 'front-left', 'front-right']) {
            expect(result.panels.find((p) => p.id === `base-ear-${corner}`)?.creases).toHaveLength(2);
        }
        for (const side of ['back', 'front', 'left', 'right']) {
            expect(result.panels.find((p) => p.id === `base-${side}`)?.creases).toHaveLength(1);
        }
        const top = bounds([result.panels.find((p) => p.id === 'base-turnin-back')!.polygon]);
        const bottom = bounds([result.panels.find((p) => p.id === 'base-turnin-front')!.polygon]);
        const ear = bounds([result.panels.find((p) => p.id === 'base-ear-back-left')!.polygon]);
        expect(bottom.height).toBeCloseTo(top.height);
        expect(ear.minY - top.minY).toBeCloseTo(1);
        expect(pickBasicDimensions(result, 'outside', params).map((d) => d.valueMm)).toEqual([123, 103, 41.5]);
    });
});
