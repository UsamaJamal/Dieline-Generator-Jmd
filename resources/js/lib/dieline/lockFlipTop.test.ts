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
        // The lid outline runs 0.75 mm past its tuck crease (Pacdora's lid is W − t crease to crease),
        // so at 0.5 mm board the folded lid stands 0.25 mm proud of the base width.
        expect(box.max.z-box.min.z).toBeCloseTo(params.width+.25,1);
    });
    // Pacdora 152020 (Manufacture mode), crease and cut extents read from the Pacdora editor with the
    // "Custom corrugated board" thickness field (true caliper confirmed from the lid = W − t crease).
    // [t, side wall, glue flap, lid height, overall width, overall height]
    // See docs/pacdora-reverse-engineering/lock-flip-top-152020.md.
    const pacdora:[number,number,number,number,number,number][]=[
        [0.5,60.6,16,100.1,304.8,346.9],
        [0.8,60.6,16,99.8,304.8,346.6],
        [1.0,60.6,16,99.6,304.8,346.4],
        [1.2,60.6,16,99.4,304.8,346.2],
        [1.4,60.6,16,99.2,304.8,346.0],
        [1.5,59.6,16,99.1,302.8,345.9],
        [1.8,59.6,16,98.8,302.8,345.6],
        [2.0,59.6,16,98.6,302.8,345.4],
        [2.2,59.6,16.5,98.4,303.8,345.2],
        [2.5,59.1,17,98.1,303.8,344.9],
        [3.0,58.6,18,97.6,304.8,344.4],
    ];
    it.each(pacdora)('matches the Pacdora 152020 panel sizes at %s mm board',(t,side,glue,lid,width,height)=>{
        const r=generateDieline({...params,thickness:t}),b=(id:string)=>bounds([r.panels.find(p=>p.id===id)!.polygon]);
        expect(b('lock-flip-base').width).toBeCloseTo(151.6);
        expect(b('lock-flip-base').height).toBeCloseTo(100.6);
        expect(b('lock-flip-back').height).toBeCloseTo(60.6);
        expect(b('lock-flip-front').height).toBeCloseTo(60.6);
        expect(b('lock-flip-left').width).toBeCloseTo(side);
        expect(b('lock-flip-right').width).toBeCloseTo(side);
        expect(b('lock-flip-glue-left').width).toBeCloseTo(glue);
        const all=bounds(r.panels.map(p=>p.polygon));
        expect(all.width).toBeCloseTo(width,1);
        expect(all.height).toBeCloseTo(height,1);
        // Lid length between the rear-wall crease and the tuck crease.
        const tuck=r.panels.find(p=>p.id==='lock-flip-tuck')!;
        expect(b('lock-flip-back').minY-tuck.hinge!.a.y).toBeCloseTo(lid);
        expect(r.cutPath).not.toContain('NaN');
    });
    it('redraws the cut when the board changes',()=>{
        const cut=(t:number)=>generateDieline({...params,thickness:t}).cutPath;
        expect(cut(1)).not.toBe(cut(.5));
        expect(cut(1.5)).not.toBe(cut(1));
        expect(cut(3)).not.toBe(cut(1.5));
    });
});

describe('152020 named grades in Manufacture mode',()=>{
    // t, sheet width/height, rear hinge x/start y, front hinge end y,
    // left glue end y, top shoulder x/y. Read independently from the rendered SVG.
    it.each([
        [.27,304.8,347.15,77.1,126.85,345.15,286.28,77.35,24.6],
        [.35,304.8,347.05,77.1,126.75,345.05,286.10,77.35,24.5],
        [.42,304.8,347,77.1,126.7,345,285.98,77.35,24.35],
        [.5,304.8,346.9,77.1,126.6,344.9,285.8,77.35,24.25],
        [.55,304.8,346.85,77.6,127.05,343.85,285.7,77.15,24.15],
        [.26,304.8,347.15,77.1,126.85,345.15,286.29,77.35,24.6],
        [.33,304.8,347.05,77.1,126.75,345.05,286.12,77.35,24.5],
        [.46,304.8,346.95,77.1,126.65,344.95,285.89,77.35,24.3],
        [.2,304.8,347.2,77.1,126.9,345.2,286.4,77.35,24.7],
        [.32,304.8,347.1,77.1,126.8,345.1,286.18,77.35,24.5],
        [1,304.8,346.4,77.6,126.6,343.4,284.8,77.6,24.5],
        [1.2,304.8,346.2,77.6,126.4,343.2,284.4,77.8,24.5],
        [1.5,302.8,345.9,76.6,126.1,342.9,283.8,77.1,24],
        [3,304.8,344.4,78.6,125.6,339.4,280.8,79.6,23],
    ])('tracks the measured stock at %s mm',(thickness,width,height,x,y,front,glue,sx,sy)=>{
        const r=generateDieline({...params,thickness,flapSizes:{standard:true}});
        const panel=(id:string)=>r.panels.find(p=>p.id==='lock-flip-'+id)!;
        expect(r.overallSize.width).toBeCloseTo(width);
        expect(r.overallSize.height).toBeCloseTo(height);
        expect(r.creasePaths).toHaveLength(12);
        expect(panel('dust-rear-left').hinge!.a).toEqual({x,y});
        expect(panel('dust-front-left').hinge!.b).toEqual({x,y:front});
        expect(panel('glue-left').hinge!.b.y).toBe(glue);
        expect(panel('tuck').polygon).toContainEqual({x:sx,y:sy});
        expect(r.bleed).toBe(thickness>=1?5:3);
        const details = lockFlipTopDetails({...params,thickness,flapSizes:{standard:true}});
        expect(details.find(d=>d.key==='bleed')!.value).toBe(r.bleed);
        expect(details.find(d=>d.key==='glue')!.value).toBeCloseTo(bounds([panel('glue-left').polygon]).width);
        expect(r.bleedPath+r.cutPath).not.toMatch(/NaN|Infinity/);
        const piece=buildAssembly('flip-top',r,1,thickness)[0];
        const box=foldedBounds(piece.result.panels,piece.fold,piece.orientation);
        expect(box.max.x-box.min.x).toBeCloseTo(params.length+1,1);
        expect(box.max.y-box.min.y).toBeCloseTo(params.depth,1);
        expect(box.max.z-box.min.z).toBeLessThan(params.width+1);
    });
});
