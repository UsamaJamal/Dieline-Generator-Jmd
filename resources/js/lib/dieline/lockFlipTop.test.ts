import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds, generateDieline } from './index';
import { lockFlipTopDetails, lockFlipTopMarks } from '../../components/editor/lockFlipTopMeasurements';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';

const params:BoxParams={style:'flip-top',length:151.6,width:100.6,depth:60.6,thickness:.5,unit:'mm',construction:'folding',options:{lockFlipTop:true}};
describe('lock flip top 152020',()=>{
    it('generates the requested base, side and flap measurements',()=>{
        const r=generateDieline(params),part=(id:string)=>bounds([r.panels.find(p=>p.id===id)!.polygon]);
        expect(part('lock-flip-base').width).toBeCloseTo(151.6);
        expect(part('lock-flip-base').height).toBeCloseTo(100.6);
        expect(part('lock-flip-left').width).toBeCloseTo(60.6);
        expect(part('lock-flip-glue-left').width).toBeCloseTo(16);
        expect(part('lock-flip-dust-rear-left').width).toBeCloseTo(25);
        expect(r.bleed).toBe(3);
        expect(r.cutPath).not.toContain('NaN');
    });
    it('exposes the requested flap values and produces marks for each expanded group',()=>{
        const r=generateDieline(params),ds=lockFlipTopDetails(params);
        const dust=ds.find(d=>d.key==='dust')!;
        expect(dust.children?.find(c=>c.label==='OF')?.value).toBe(.5);
        for(const d of ds){const marks=lockFlipTopMarks(r,params,'outside',d.key,d.children?[d.key]:[]);expect(marks).toHaveLength(1+(d.children?.length??0));}
    });
    it('sets back both ends of each dust flap and gives both glue flaps a matching bottom relief',()=>{
        const r=generateDieline(params),panel=(id:string)=>r.panels.find(p=>p.id===id)!;
        for(const [end,wall] of [['rear','back'],['front','front']] as const) for(const side of ['left','right'] as const){
            const flap=bounds([panel(`lock-flip-dust-${end}-${side}`).polygon]);
            const parent=bounds([panel(`lock-flip-${wall}`).polygon]);
            expect(flap.minY-parent.minY).toBeCloseTo(2);
            expect(parent.maxY-flap.maxY).toBeCloseTo(2);
            const corner=panel(`lock-flip-dust-${end}-${side}`);
            expect(corner.hinge!.a.y).toBeCloseTo(flap.minY);
            expect(corner.hinge!.b.y).toBeCloseTo(flap.maxY);
        }
        const left=panel('lock-flip-glue-left'),right=panel('lock-flip-glue-right');
        expect(left.polygon.length).toBeGreaterThan(4);
        expect(right.polygon.length).toBe(left.polygon.length);
        expect(left.polygon.map(p=>p.y)).toEqual(right.polygon.map(p=>p.y));
    });
    it('draws rounded slit ends in the wall rather than straight square closures',()=>{
        const r=generateDieline(params);
        for(const id of ['lock-flip-back','lock-flip-front']){
            const wall=r.panels.find(p=>p.id===id)!;
            expect(wall.bends).toHaveLength(4);
            expect(wall.slits).toHaveLength(48);
            const first=wall.slits!.slice(0,12);
            const x0=first[0].a.x;
            expect(Math.max(...first.flatMap(s=>[Math.abs(s.a.x-x0),Math.abs(s.b.x-x0)]))).toBeCloseTo(1);
            expect(r.cutPath).toContain(String(first[5].b.x));
        }
    });
    it('folds into a bounded box with the requested face dimensions',()=>{
        const r=generateDieline(params),piece=buildAssembly('flip-top',r,1,params.thickness)[0];
        const box=foldedBounds(piece.result.panels,piece.fold,piece.orientation);
        expect(box.max.x-box.min.x).toBeCloseTo(params.length,1);
        expect(box.max.y-box.min.y).toBeCloseTo(params.depth,1);
        expect(box.max.z-box.min.z).toBeCloseTo(params.width,1);
    });
});
