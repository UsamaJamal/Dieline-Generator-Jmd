import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { flapMarks } from '../../components/editor/flapAnnotations';
import { buildAssembly } from '../three/assembly';
import { bounds, flapFields, generateDieline } from './index';

const box: BoxParams = { style: 'fefco-0300', length: 300, width: 200, depth: 60, thickness: 1, unit: 'mm', construction: 'folding' };

describe('FEFCO 0300', () => {
    it('creates both reference sized pieces and their flap labels', () => {
        const result = generateDieline(box);
        const size = (part: string) => bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
        expect(size('base').width).toBeCloseTo(424, 1);
        expect(size('base').height).toBeCloseTo(326, 1);
        expect(size('lid').width).toBeCloseTo(433, 1);
        expect(size('lid').height).toBeCloseTo(336.5, 1);
        expect(flapFields(box).telescopeLidHeight.value).toBe(62.5);
        expect(flapMarks(result, box, 'outside', null)).toHaveLength(8);
        expect(buildAssembly(box.style, result, 1, box.thickness)).toHaveLength(2);
    });
    it('keeps a one millimetre slit between the base wall and the corner flap', () => {
        const result = generateDieline(box);
        const wall = bounds([result.panels.find((p) => p.id === 'base-back')!.polygon]);
        const corner = bounds([result.panels.find((p) => p.id === 'base-corner-back-left')!.polygon]);
        expect(wall.minX - corner.maxX).toBeCloseTo(1, 3);
        expect(result.cutPath).toContain('L60 0 L60 61 L61 61 L61 0');
        const adjusted = generateDieline({ ...box, flapSizes: { telescopeFoldOffset: 3 } });
        const adjustedWall = bounds([adjusted.panels.find((p) => p.id === 'base-back')!.polygon]);
        const adjustedCorner = bounds([adjusted.panels.find((p) => p.id === 'base-corner-back-left')!.polygon]);
        expect(adjustedWall.minX - adjustedCorner.maxX).toBeCloseTo(3, 3);
    });
});
