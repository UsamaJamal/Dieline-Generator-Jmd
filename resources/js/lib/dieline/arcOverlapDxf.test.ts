import { describe, expect, it } from 'vitest';
import { generateDieline } from './index';
import { arcDetails } from '@/components/editor/arcOverlapMeasurements';
import type { BoxParams } from '@/types/design';

const params: BoxParams = { style:'reverse-tuck', length:163.5, width:62, depth:208, thickness:1.5, unit:'mm', construction:'folding', options:{arcOverlap:true}, flapSizes:{glue:5,bleed:5} };
describe('Arc overlap supplied DXF', () => {
    it('uses the 34 cut lines, 30 circular arcs and 12 fold lines from the reference', () => {
        const result = generateDieline(params);
        expect(result.cutPath.match(/M/g)).toHaveLength(64);
        expect(result.cutPath.match(/ A/g)).toHaveLength(30);
        expect(result.creasePaths).toHaveLength(12);
        expect(result.bleed).toBe(5);
        expect(arcDetails(params).find((item) => item.key === 'bleed')?.value).toBe(5);
    });
    it('keeps parametric geometry for other sizes', () => {
        const result = generateDieline({ ...params, length:170 });
        expect(result.cutPath.match(/ A/g) ?? []).toHaveLength(0);
    });
});
