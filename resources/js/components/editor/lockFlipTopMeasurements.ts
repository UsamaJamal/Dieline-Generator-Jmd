import { lockFlipTopSettings } from '@/lib/dieline/styles/lock-flip-top';
import { bounds, fromMm, round, type FlapGroupKey } from '@/lib/dieline';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key='glue'|'tuck'|'dust'|'bleed'|'gableGT'|'gableSnap'|'gableS1'|'gableK3'|'gableMT'|'gableMR'|'gableBR'|'gableRY'|'gableHandle'|'gableHR'|'gableSW'|'gableSD'|'gableHT'|'gableR1';
type Detail={key:Key;label:string;value:number;unit:'mm'|'in'|'°';reference:boolean;children?:Detail[]};
export function lockFlipTopDetails(p:BoxParams):Detail[]{
    const f=(key:Key,label:string,v:number,children?:Detail[],angle=false):Detail=>({key,label,value:angle?v:round(fromMm(v,p.unit),p.unit==='in'?4:2),unit:angle?'°':p.unit,reference:true,children});
    const { grade, glue, gap, notch, bleed, inset } = lockFlipTopSettings(p);
    return [f('glue','Glue flap',glue,[f('gableGT','GT',15,undefined,true)]),f('tuck','Tuck flap and lock',25,[f('gableSnap','E',11),f('gableS1','CR',13),f('gableK3','CX',gap),f('gableMT','Y1',grade?.[1] ?? .75),f('gableMR','Y2',notch),f('gableBR','CR1',grade?.[2] ?? .5)]),f('dust','Dust flap',25,[f('gableRY','AR',6.5),f('gableHandle','ATT',13),f('gableHR','AX',2),f('gableSW','S',9),f('gableSD','NX',3),f('gableHT','NY',3),f('gableR1','OF',inset)]),f('bleed','Bleed',bleed)];
}
export function lockFlipTopMarks(r:DielineResult,p:BoxParams,side:BoxSide,focus:FlapGroupKey|null,groups:FlapGroupKey[]):FlapMark[]{
    const find=(id:string)=>r.panels.find(q=>q.id===id),glue=find('lock-flip-glue-left'),tuck=find('lock-flip-tuck'),dust=find('lock-flip-dust-rear-left'),base=find('lock-flip-base');
    if(!glue||!tuck||!dust||!base)return [];
    const g=bounds([glue.polygon]),t=bounds([tuck.polygon]),d=bounds([dust.polygon]),b=bounds([base.polygon]),f=Math.max(6,Math.max(r.overallSize.width,r.overallSize.height)*.025),flip=(q:Pt)=>({x:side==='inside'?r.overallSize.width-q.x:q.x,y:q.y});
    const lead=(key:Key,at:Pt,to:Pt):FlapMark=>({key,text:'',at:flip(at),to:flip(to)}), arrow=(key:Key,at:Pt,a:Pt,z:Pt):FlapMark=>({key,text:'',at:flip(at),line:{a:flip(a),b:flip(z)}});
    const mx=(a:number,z:number)=>(a+z)/2;
    const marks:Record<Key,FlapMark>={
        glue:arrow('glue',{x:mx(g.minX,g.maxX),y:mx(g.minY,g.maxY)},{x:g.minX,y:mx(g.minY,g.maxY)},{x:g.maxX,y:mx(g.minY,g.maxY)}),gableGT:lead('gableGT',{x:g.minX-f*1.3,y:g.minY-f*1.3},{x:g.minX,y:g.minY}),
        tuck:arrow('tuck',{x:mx(t.minX,t.maxX),y:mx(t.minY,t.maxY)},{x:mx(t.minX,t.maxX),y:t.minY},{x:mx(t.minX,t.maxX),y:t.maxY}),
        gableSnap:lead('gableSnap',{x:t.maxX+f,y:t.maxY+f},{x:t.maxX-11,y:t.maxY}),gableS1:lead('gableS1',{x:t.minX-f,y:t.minY-f},{x:t.minX+4,y:t.minY+4}),gableK3:lead('gableK3',{x:t.minX-f*2,y:t.maxY-f*2},{x:t.minX,y:t.maxY}),gableMT:lead('gableMT',{x:t.minX-f*2,y:t.maxY},{x:t.minX+1,y:t.maxY}),gableMR:lead('gableMR',{x:t.maxX+f*2,y:t.maxY-f*2},{x:t.maxX-1,y:t.maxY}),gableBR:lead('gableBR',{x:t.maxX+f*2,y:t.minY-f},{x:t.maxX,y:t.maxY}),
        dust:arrow('dust',{x:mx(d.minX,d.maxX),y:mx(d.minY,d.maxY)},{x:d.minX,y:mx(d.minY,d.maxY)},{x:d.maxX,y:mx(d.minY,d.maxY)}),gableRY:lead('gableRY',{x:d.minX-f*2,y:d.minY-f},{x:d.minX+2,y:d.minY+2}),gableHandle:lead('gableHandle',{x:g.minX-f*2,y:g.maxY+f},{x:g.minX,y:g.maxY}),gableHR:lead('gableHR',{x:d.maxX+f*2,y:d.maxY+f},{x:d.maxX,y:d.maxY}),gableSW:lead('gableSW',{x:g.minX-f*2,y:g.maxY+f*3},{x:g.minX,y:g.maxY}),gableSD:lead('gableSD',{x:g.minX-f*2,y:g.maxY+f*5},{x:g.maxX,y:g.maxY}),gableHT:lead('gableHT',{x:g.maxX+f*2,y:g.maxY+f*3},{x:g.maxX,y:g.maxY}),gableR1:lead('gableR1',{x:d.maxX+f*2,y:d.minY-f},{x:d.maxX,y:d.minY}),bleed:lead('bleed',{x:b.maxX+f*2,y:mx(b.minY,b.maxY)},{x:b.maxX+(r.bleed ?? 3),y:mx(b.minY,b.maxY)})};
    const ds=lockFlipTopDetails(p),open=ds.filter(q=>groups.includes(q.key)),shown=open.length?open.flatMap(q=>[q,...q.children??[]]):focus?ds.flatMap(q=>[q,...q.children??[]]).filter(q=>q.key===focus):ds;
    return shown.map(q=>({...marks[q.key],text:q.unit==='°'?`${q.value}°`:`${q.value} ${q.unit}`}));
}
