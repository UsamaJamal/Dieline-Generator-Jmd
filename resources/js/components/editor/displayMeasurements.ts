import { bounds, fromMm, round, type FlapGroupKey } from '@/lib/dieline';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key = 'gableGlue'|'gableGT'|'gableSnap'|'gableS1'|'gableK3'|'gableMT'|'gableMR'|'gableHandle'|'gableHR'|'gableMating'|'gableHX'|'gableBleed'|'gableBR'|'gableSD'|'gableHT'|'gableR1'|'gableSW';
type Detail={key:Key;label:string;value:number;unit:string;children?:Detail[];reference?:boolean};
export function displayDetails(params:BoxParams){
 const ref=(key:Key,label:string,value:number,children?:Detail[]):Detail=>({key,label,value:round(fromMm(value,params.unit),params.unit==='in'?4:2),unit:params.unit,children,reference:true});
 return [
  ref('gableGlue','Corner flaps',81,[ref('gableGT','NX',3),ref('gableSnap','R',1.5),ref('gableS1','NY',3)]),
  ref('gableMating','Locking tabs and slots',2,[ref('gableK3','SW',40),ref('gableMT','SP',80),ref('gableMR','SR',2.5),ref('gableBR','SW1',39)]),
  ref('gableHandle','Rear inner panel',102.5,[ref('gableHR','D2',98.75),ref('gableHX','SX',1.5)]),
  ref('gableSD','Front inner panel',51,[ref('gableHT','DC1',52.5),ref('gableR1','D3',48.75)]),
  ref('gableSW','Side panel',155),
  ref('gableBleed','Bleed',5),
 ];
}
export function displayMarks(result:DielineResult,params:BoxParams,side:BoxSide,focus:FlapGroupKey|null,groups:FlapGroupKey[]):FlapMark[]{
 const find=(id:string)=>result.panels.find(p=>p.id===id);
 const base=find('base'),cf=find('corner-front-left'),cb=find('corner-back-left'),rear=find('inner-back'),front=find('inner-front'),wall=find('left'),slotBase=find('base');
 if(!base||!cf||!cb||!rear||!front||!wall||!slotBase)return [];
 const b=(p:Pt[])=>bounds([p]), B=b(base.polygon), F=b(cf.polygon), C=b(cb.polygon), R=b(rear.polygon), N=b(front.polygon), W=b(wall.polygon);
 const font=Math.max(5,Math.max(result.overallSize.width,result.overallSize.height)*.02), mid=(a:number,c:number)=>(a+c)/2;
 const flip=(p:Pt)=>({x:side==='inside'?result.overallSize.width-p.x:p.x,y:p.y});
 const leader=(key:Key,at:Pt,to:Pt):FlapMark=>({key,text:'',at:flip(at),to:flip(to)});
 const arrow=(key:Key,at:Pt,a:Pt,c:Pt):FlapMark=>({key,text:'',at:flip(at),line:{a:flip(a),b:flip(c)}});
 const slots=slotBase.holes??[]; const slot=(i:number)=>slots[i]?b(slots[i]):B;
 const sl0=slot(0),sl1=slot(1);
 const center=mid(B.minX,B.maxX);
 const mark:Record<Key,FlapMark>={
  gableGlue:leader('gableGlue',{x:F.minX-font*3,y:F.minY-font},{x:F.minX,y:F.minY}),
  gableGT:leader('gableGT',{x:F.minX-font*2,y:F.minY+font*2},{x:F.minX,y:F.minY}),
  gableSnap:leader('gableSnap',{x:F.maxX+font*2,y:F.minY-font},{x:F.maxX,y:F.minY}),
  gableS1:leader('gableS1',{x:C.minX-font*2,y:C.maxY+font},{x:C.minX,y:C.maxY}),
  gableK3:arrow('gableK3',{x:center,y:sl0.minY-font},{x:sl0.minX,y:sl0.minY},{x:sl0.maxX,y:sl0.minY}),
  gableMT:arrow('gableMT',{x:center,y:mid(sl0.minY,sl0.maxY)},{x:mid(sl0.minX,sl0.maxX),y:sl0.minY},{x:mid(sl0.minX,sl0.maxX),y:sl1.maxY}),
  gableMR:leader('gableMR',{x:sl1.maxX+font,y:sl1.maxY},{x:sl1.maxX,y:sl1.maxY}),
  gableBR:arrow('gableBR',{x:center,y:sl1.minY-font},{x:sl1.minX,y:sl1.minY},{x:sl1.maxX,y:sl1.minY}),
  gableHandle:arrow('gableHandle',{x:mid(R.minX,R.maxX),y:mid(R.minY,R.maxY)},{x:R.minX,y:mid(R.minY,R.maxY)},{x:R.maxX,y:mid(R.minY,R.maxY)}),
  gableHR:arrow('gableHR',{x:R.maxX+font,y:mid(R.minY,R.maxY)},{x:R.maxX,y:R.minY},{x:R.maxX,y:R.maxY}),
  gableHX:leader('gableHX',{x:R.minX-font,y:R.minY-font},{x:R.minX+1.5,y:R.minY}),
  gableSD:arrow('gableSD',{x:mid(N.minX,N.maxX),y:N.minY-font},{x:N.minX,y:N.minY},{x:N.maxX,y:N.minY}),
  gableHT:arrow('gableHT',{x:N.maxX+font,y:mid(N.minY,N.maxY)},{x:N.maxX,y:N.minY},{x:N.maxX,y:N.maxY}),
  gableR1:leader('gableR1',{x:N.minX-font,y:N.minY},{x:N.minX,y:N.minY}),
  gableSW:arrow('gableSW',{x:W.minX-font,y:mid(W.minY,W.maxY)},{x:W.minX,y:W.minY},{x:W.minX,y:W.maxY}),
  gableBleed:leader('gableBleed',{x:W.minX-font*2,y:mid(W.minY,W.maxY)},{x:W.minX,y:mid(W.minY,W.maxY)}),
  gableMating:leader('gableMating',{x:center,y:B.maxY+font*2},{x:center,y:B.maxY}),
 };
 const details=displayDetails(params),opened=details.filter(d=>groups.includes(d.key));
 const shown=opened.length?opened.flatMap(d=>[d,...(d.children??[])]):focus?details.flatMap(d=>[d,...(d.children??[])]).filter(d=>d.key===focus):details;
 return shown.map(d=>({...mark[d.key],key:d.key,text:`${d.value} ${d.unit}`}));
}
