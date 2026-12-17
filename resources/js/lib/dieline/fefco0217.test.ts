import { describe, expect, it } from 'vitest';
import { flapMarks } from '../../components/editor/flapAnnotations';
import type { BoxParams } from '../../types/design';
import { buildFoldTree, panelMatrices, styleOrientation } from '../three/foldTree';
import { bounds, flapFields, generateDieline, isStyleSupported } from './index';

const params: BoxParams = { style: 'fefco-0217', length: 300, width: 150, depth: 180, thickness: 1.5, unit: 'mm', construction: 'folding', options: { bottom: 'snap-lock' } };

describe('FEFCO 0217 variation', () => {
    it('generates the handle panels, snap-lock flaps and green measurements', () => {
        expect(isStyleSupported(params.style)).toBe(true);
        const result = generateDieline(params);
        expect(result.panels.map((p) => p.id)).toEqual(expect.arrayContaining(['handle-back', 'handle-front', 'top-gable-1', 'top-gable-2', 'bottom-front-tab']));
        expect(flapFields(params).fefcoHandle.value).toBe(75.5);
        expect(flapMarks(result, params, 'outside', null).map((m) => m.key)).toEqual(expect.arrayContaining(['fefcoGlue', 'fefcoSnap', 'fefcoHandle', 'fefcoSlot', 'fefcoOffset', 'bleed']));
        const bleed = flapMarks(result, params, 'outside', null).find((m) => m.key === 'bleed')!;
        expect(bleed.to!.x).toBeCloseTo(bounds(result.panels.map((p) => p.polygon)).maxX + 5, 3);
        const tree = buildFoldTree(result.panels);
        expect(panelMatrices(tree, 1).size).toBeGreaterThan(0);
        expect(styleOrientation('fefco-0217').angleTo(styleOrientation('gable'))).toBeCloseTo(0, 6);
    });
});
