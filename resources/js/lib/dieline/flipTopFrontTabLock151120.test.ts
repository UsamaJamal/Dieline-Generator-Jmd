import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds, generateDieline } from './index';

// Pacdora 151120 (flip top box with front tab lock), 380 × 290 × 57 mm, Manufacture dimensions.
// Overall cut extents and crease positions read from the Pacdora editor: 0.5 mm is the default
// 350 g white paperboard, 0.8–1.0 mm come from the "Custom corrugated board" thickness field
// (Pacdora allows 0.8–1 mm there for this box).
// See docs/pacdora-reverse-engineering/flip-top-front-tab-lock-151120.md.
const params=(thickness:number):BoxParams=>({style:'flip-top',length:380,width:290,depth:57,thickness,unit:'mm',construction:'folding'});
// [t, overall width, overall height, side panel width, lid length]
const pacdora:[number,number,number,number,number][]=[
    [0.5,495,751.5,57.5,290.5],
    [0.8,495.6,751.8,57.8,290.8],
    [0.9,495.8,751.9,57.9,290.9],
    [1.0,496,752,58,291],
];
describe('flip top front tab lock 151120',()=>{
    it.each(pacdora)('matches the Pacdora panel sizes at %s mm board',(t,width,height,side,lid)=>{
        const r=generateDieline(params(t)),b=(id:string)=>bounds([r.panels.find(p=>p.id===id)!.polygon]);
        const all=bounds(r.panels.map(p=>p.polygon));
        expect(all.width).toBeCloseTo(width,1);
        expect(all.height).toBeCloseTo(height,1);
        expect(b('base').width).toBeCloseTo(380);
        expect(b('base').height).toBeCloseTo(290);
        expect(b('back').height).toBeCloseTo(57);
        expect(b('front').height).toBeCloseTo(57);
        expect(b('base-left').width).toBeCloseTo(side);
        expect(b('base-right').width).toBeCloseTo(side);
        expect(b('lid').height).toBeCloseTo(lid);
        expect(r.cutPath).not.toContain('NaN');
    });
    it('redraws the cut when the board changes',()=>{
        expect(generateDieline(params(1)).cutPath).not.toBe(generateDieline(params(.5)).cutPath);
    });
});
