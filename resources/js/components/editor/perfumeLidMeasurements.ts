import { bounds, fromMm, round, toMm, type FlapGroupKey } from '@/lib/dieline';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key='gableGlue'|'gableGT'|'gableSnap'|'gableS1'|'gableK3'|'gableMT'|'gableMR'|'gableBR'|'gableRY';
type Detail={key:Key;label:string;value:number;unit:'mm'|'in';reference:boolean;children?:Detail[]};
export function perfumeLidDetails(p:BoxParams):Detail[]{
    const t=toMm(p.thickness,p.unit),h=toMm(p.depth,p.unit);
    const f=(key:Key,label:string,v:number,children?:Detail[]):Detail=>({key,label,value:round(fromMm(v,p.unit),p.unit==='in'?4:2),unit:p.unit,reference:true,children});
    return [f('gableGlue','Lid fit allowance',4*t,[f('gableGT','SD1',5*t)]),f('gableSnap','Tray corner flap length',h),f('gableS1','Lid corner flap length',h+t),f('gableK3','Shared tray and lid corner radius',t),f('gableMT','Lid height',h+t),f('gableMR','Fold-line offset',1),f('gableBR','Part spacing',15),f('gableRY','Bleed',5)];
}
export function perfumeLidMarks(r:DielineResult,p:BoxParams,side:BoxSide,focus:FlapGroupKey|null,groups:FlapGroupKey[]):FlapMark[]{
    const group=(part:string)=>r.panels.filter(q=>q.part===part),base=group('base'),lid=group('lid'); if(!base.length||!lid.length)return [];
    const baseFloor=base.find(q=>q.id==='base-floor'),lidFloor=lid.find(q=>q.id==='lid-floor'); if(!baseFloor||!lidFloor)return [];
    const b=bounds(base.map(q=>q.polygon)),l=bounds(lid.map(q=>q.polygon)),bf=bounds([baseFloor.polygon]),lf=bounds([lidFloor.polygon]),f=Math.max(6,Math.max(r.overallSize.width,r.overallSize.height)*.029),flip=(q:Pt)=>({x:side==='inside'?r.overallSize.width-q.x:q.x,y:q.y});
    const lead=(key:Key,at:Pt,to:Pt):FlapMark=>({key,text:'',at:flip(at),to:flip(to)});
    const arrow=(key:Key,at:Pt,a:Pt,z:Pt):FlapMark=>({key,text:'',at:flip(at),line:{a:flip(a),b:flip(z)},to:flip({x:(a.x+z.x)/2,y:(a.y+z.y)/2})});
    const rounded=base.find(q=>q.id==='base-right-top-corner');
    const radiusTarget={x:bf.maxX+1+toMm(p.thickness,p.unit)*.293,y:bf.minY-toMm(p.thickness,p.unit)*.293};
    const radiusPoint=rounded?.polygon.reduce((best,q)=>Math.hypot(q.x-radiusTarget.x,q.y-radiusTarget.y)<Math.hypot(best.x-radiusTarget.x,best.y-radiusTarget.y)?q:best)??radiusTarget;
    const marks:Record<Key,FlapMark>={
      gableGlue:lead('gableGlue',{x:l.minX+f*2,y:l.minY-f},{x:l.minX,y:l.minY}),gableGT:lead('gableGT',{x:l.minX+f*5,y:l.minY-f},{x:l.minX,y:l.minY}),
      gableSnap:arrow('gableSnap',{x:(bf.maxX+b.maxX)/2+f*1.8,y:(b.minY+bf.minY)/2},{x:(bf.maxX+b.maxX)/2,y:b.minY},{x:(bf.maxX+b.maxX)/2,y:bf.minY}),
      gableS1:arrow('gableS1',{x:(lf.maxX+l.maxX)/2,y:(lf.minY+lf.maxY)/2+f*1.3},{x:lf.maxX,y:(lf.minY+lf.maxY)/2},{x:l.maxX,y:(lf.minY+lf.maxY)/2}),
      gableK3:lead('gableK3',{x:bf.maxX-f*1.8,y:bf.minY+f*.8},radiusPoint),
      gableMT:arrow('gableMT',{x:(lf.maxX+l.maxX)/2+f*1.8,y:(l.minY+lf.minY)/2},{x:(lf.maxX+l.maxX)/2,y:l.minY},{x:(lf.maxX+l.maxX)/2,y:lf.minY}),
      gableMR:arrow('gableMR',{x:bf.minX+f*1.5,y:bf.minY-f*.8},{x:bf.minX-1,y:bf.minY-5},{x:bf.minX,y:bf.minY-5}),gableBR:arrow('gableBR',{x:(b.maxX+l.minX)/2,y:(b.minY+b.maxY)/2+f*1.3},{x:b.maxX,y:(b.minY+b.maxY)/2},{x:l.minX,y:(b.minY+b.maxY)/2}),gableRY:lead('gableRY',{x:b.minX-f,y:b.maxY+f},{x:b.minX-5,y:b.maxY})};
    const ds=perfumeLidDetails(p),open=ds.filter(d=>groups.includes(d.key)),shown=open.length?open.flatMap(d=>[d,...d.children??[]]):focus?ds.flatMap(d=>[d,...d.children??[]]).filter(d=>d.key===focus):ds;
    return shown.map(d=>({...marks[d.key],text:`${d.value} ${d.unit}`}));
}
