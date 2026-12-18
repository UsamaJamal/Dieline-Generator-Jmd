import { describe, expect, it } from 'vitest';
import { generateDieline } from './index';
import type { BoxParams } from '@/types/design';

const params: BoxParams = { style:'reverse-tuck', length:160, width:160, depth:160, thickness:.4, unit:'mm', construction:'folding', options:{bottom:'snap-lock',partyFavor:true}, flapSizes:{glue:25,bleed:3} };
describe('Party Favor supplied DXF', () => {
    it('uses its cut, circular arc, fold and connected bleed geometry at the reference size', () => {
        const result=generateDieline(params);
        expect(result.cutPath.match(/M/g)).toHaveLength(95);
        expect(result.cutPath.match(/ A/g)).toHaveLength(47);
        expect(result.creasePaths).toHaveLength(18);
        expect(result.bleedPath.match(/ Q/g)).toHaveLength(54);
        expect(result.bleedPath).toContain(' Z');
    });
    it('keeps parametric paths when dimensions change', () => {
        const result=generateDieline({...params,length:165});
        expect(result.cutPath.match(/ A/g) ?? []).toHaveLength(0);
    });
    it('keeps the same reference outline after switching board thickness and switching back', () => {
        const white = generateDieline({ ...params, thickness:.42 });
        const kraft = generateDieline({ ...params, thickness:.35 });
        const whiteAgain = generateDieline({ ...params, thickness:.42 });
        expect(kraft.cutPath).toBe(white.cutPath);
        expect(whiteAgain.cutPath).toBe(white.cutPath);
        expect(kraft.cutPath.match(/ A/g)).toHaveLength(47);
    });
});
