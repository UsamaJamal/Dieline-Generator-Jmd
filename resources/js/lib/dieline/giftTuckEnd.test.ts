import { describe, expect, it } from 'vitest';
import { generateDieline } from './index';
import type { BoxParams } from '@/types/design';

describe('gift tuck end box', () => {
    it('generates a straight tuck with both closures on the front', () => {
        const params: BoxParams = {
            style: 'straight-tuck', length: 120.6, width: 60.6, depth: 161.6,
            thickness: 0.4, unit: 'mm', construction: 'folding', flapSizes: { standard: true, glue: 15.5, tuck: 14.5 },
        };
        const result = generateDieline(params);
        expect(result.panels.find((panel) => panel.id === 'top-lid')?.parentId).toBe('front');
        expect(result.panels.find((panel) => panel.id === 'bottom-lid')?.parentId).toBe('front');
        expect(result.cutPath).toBeTruthy();
        expect(result.creasePaths.length).toBeGreaterThan(0);
        expect(result.bleedPath).toBeTruthy();
        expect(result.overallSize.width).toBeCloseTo(377.9, 1);
        expect(result.overallSize.height).toBeCloseTo(311.3, 1);
    });
});
