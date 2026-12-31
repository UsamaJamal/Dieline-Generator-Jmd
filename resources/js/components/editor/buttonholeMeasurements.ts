import { lotion10001029Board, lotion10001029Row } from '@/lib/dieline/styles/lotion10001029Profile';
import { dims } from '@/lib/dieline/styles/parts'; 
import { cream10201103Profile } from '@/lib/dieline/styles/cream10201103';
import { bounds, fromMm, resolveFlaps, round, type FlapGroupKey } from '@/lib/dieline';
import type { BoxParams, DielineResult, FlapKey, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key = Extract<FlapKey, 'glue'|'glueAngle'|'tuck'|'lock'|'tuckRadius'|'tuckAngle'|'tuckGap'|'lockOffset'|'lockNotch'|'lockRadius'|'dust'|'dustRadius'|'dustAngle'|'dustGap'|'dustFoot'|'dustShoulderWidth'|'dustShoulderHeight'|'dustLidTop'|'dustLidFoot'|'dustLidGap'|'dustRelief'|'dustOffset'|'rscMain'|'rscSide'|'gableGT'|'gableSnap'|'gableS1'|'gableK3'|'gableMT'|'gableMR'|'gableBR'|'gableRY'|'bleed'>;
type Detail={key:Key;label:string;value:number;unit:'mm'|'in'|'°';children?:Detail[];reference?:boolean};
export function buttonholeDetails(params:BoxParams):Detail[]{
 const lotion=!!params.options?.bodyLotion;
 const stock = cream10201103Profile(params);
 const body = lotion ? lotion10001029Row(params) : undefined;
 const features: Partial<Record<Key, number>> = stock
    ? { ...stock.tooling, lockRadius: stock.t, bleed: resolveFlaps(params).bleed }
    : body ? { ...body.tooling, bleed: resolveFlaps(params).bleed }
    // 10001029 at a changed size/custom caliper: Flap Details follow the
    // same measured board rule the generator draws, instead of freezing
    // at the 0.5 mm seed values. Glue/tuck/dust lengths stay seed sizes
    // (changed L/W/H not read on Pacdora yet).
    : lotion ? { glue: 13, glueAngle: 15, tuck: 13, lock: 6, tuckRadius: 7, tuckAngle: 0,
        dust: 29, dustRadius: 7, dustAngle: 13, dustFoot: 4, dustShoulderWidth: 3, dustShoulderHeight: 3,
        ...lotion10001029Board(dims(params).t), bleed: resolveFlaps(params).bleed } : {};
 const mm=(key:Key,label:string,value:number,unit:'mm'|'°'='mm'):Detail=>({key,label,value:unit==='mm'?round(fromMm(features[key] ?? value,params.unit),params.unit==='in'?4:2):value,unit:unit==='mm'?params.unit:unit});
 const root=(key:Key,label:string,value:number,children?:Detail[]):Detail=>({key,label,value:round(fromMm(features[key] ?? value,params.unit),params.unit==='in'?4:2),unit:params.unit,children});
 return [
  root('glue','Glue flap',lotion?13:16,[mm('glueAngle','GT',15,'°')]),
  root('tuck',lotion?'Tuck flap and lock':'Tuck flap',13,[mm('lock','E',lotion?6:8),mm('tuckRadius','CR',7),mm('tuckAngle','CT',0,'°'),mm('tuckGap','CX',0.5),mm('lockOffset','Y1',0.75),mm('lockNotch','Y2',0.5),mm('lockRadius','CR1',0.5)]),
  root('dust','Dust flap',lotion?29:37,[mm('dustRadius','AR',lotion?7:11),mm('dustAngle','ATT',13,'°'),mm('dustGap','AX1',0.3),mm('dustFoot','S',lotion?4:6),mm('dustShoulderWidth','NX',3),mm('dustShoulderHeight','NY',3),mm('dustLidTop','AX',3.5),mm('dustLidFoot','AXX',4.5),mm('dustLidGap','AS',3.5),mm('dustRelief','R',0.65),mm('dustOffset','OF',0.5)]),
  ...(!lotion ? [root('rscMain','Snap-lock bottom',19,[mm('gableGT','S1',0),mm('gableSnap','K3',10),mm('gableS1','MT',0,'°'),mm('gableK3','MR',5),mm('gableMT','BR',0.5),mm('gableMR','RY',0.3)]),
  root('rscSide','Thumb cut',18,[mm('gableBR','KB',9),mm('gableRY','KX',37.5)])] : []),
  root('bleed','Bleed',3),
 ];
}
export function buttonholeMarks(result:DielineResult,params:BoxParams,side:BoxSide,focus:FlapGroupKey|null,groups:FlapGroupKey[]):FlapMark[]{
 const panel=(id:string)=>result.panels.find(p=>p.id===id); const glue=panel('glue'),tuck=panel('top-tuck'),lid=panel('top-lid'),dust=panel('top-dust-1'),dust2=panel('top-dust-2'),sideWall=panel('side-1'),sideWall2=panel('side-2'),base=panel('front'),lock=panel('bottom-front-tab');
 if(!glue||!tuck||!lid||!dust||!dust2||!sideWall||!sideWall2||!base||(!lock&&!params.options?.bodyLotion))return [];
 const b=(x:Pt[])=>bounds([x]),g=b(glue.polygon),t=b(tuck.polygon),d=b(dust.polygon),d2=b(dust2.polygon),dw=b(sideWall.polygon),dw2=b(sideWall2.polygon),bb=b(base.polygon),l=b((lock??base).polygon),flip=(q:Pt)=>({x:side==='inside'?result.overallSize.width-q.x:q.x,y:q.y});
 const leader=(key:Key,at:Pt,to:Pt):FlapMark=>({key,text:'',at:flip(at),to:flip(to)}); const arrow=(key:Key,at:Pt,a:Pt,z:Pt):FlapMark=>({key,text:'',at:flip(at),line:{a:flip(a),b:flip(z)}});
 const f=Math.max(6,Math.max(result.overallSize.width,result.overallSize.height)*.029),mid=(a:number,z:number)=>(a+z)/2,slots=base.holes??[],slot=slots[0]?b(slots[0]):bb;
 const glueOuterTop=glue.polygon.filter(p=>Math.abs(p.x-g.minX)<0.01).sort((a,b)=>a.y-b.y)[0]??glue.polygon[0];
 const tuckCr1=tuck.polygon.filter(p=>p.x>t.minX+2&&p.x<mid(t.minX,t.maxX)&&p.y>t.maxY-1).sort((a,b)=>a.y-b.y)[0]??{x:t.minX,y:t.maxY};
 const tuckY2=lid.slits?.[0]?.b??{x:t.minX+6,y:t.maxY+0.5};
 const dustPts=dust.polygon,dustLidFoot=dustPts[1]??dust.hinge?.a??{x:d.minX,y:d.maxY},dustLidTop=dustPts[2]??{x:d.minX,y:d.minY},dustShoulder=dustPts.at(-3)??{x:d.maxX,y:d.maxY},dustFoot=dustPts.at(-2)??{x:d.maxX,y:d.maxY},dustFarHinge=dust.hinge?.b??dustPts.at(-1)??{x:d.maxX,y:d.maxY};
 const dustArc=dustPts.slice(3,-3),dustRadiusAt=dustArc[Math.floor(dustArc.length/2)]??{x:d.maxX,y:d.minY},dustTaperStart=dustPts.at(-4)??dustRadiusAt,dustTaperAt={x:mid(dustTaperStart.x,dustShoulder.x),y:mid(dustTaperStart.y,dustShoulder.y)},dust2Pts=dust2.polygon,dust2Foot=dust2Pts[1]??{x:d2.minX,y:d2.maxY},dust2Hinge=dust2Pts[0]??dust2.hinge?.a??{x:d2.minX,y:d2.maxY},dust2LidFoot=dust2Pts.at(-2)??{x:d2.maxX,y:d2.maxY},dustLeftX=d.minX-f*2.6,dustRightX=d.maxX+f*2.6,dustMidX=mid(d.minX,d.maxX),dustMidY=mid(d.minY,d.maxY),dust2MidX=mid(d2.minX,d2.maxX),dust2MidY=mid(d2.minY,d2.maxY),dustOffsetY=lid.hinge?.a.y??dust.hinge?.a.y??d.maxY;
 const dustCallout=(key:Key,at:Pt,to:Pt):FlapMark=>leader(key,at,to);
 const dustDimension=(key:Key,at:Pt,a:Pt,z:Pt,to:Pt):FlapMark=>({key,text:'',at:flip(at),line:{a:flip(a),b:flip(z)},to:flip(to)});
 const marks:Record<Key,FlapMark>={
  glue:arrow('glue',{x:mid(g.minX,g.maxX),y:mid(g.minY,g.maxY)},{x:g.minX,y:mid(g.minY,g.maxY)},{x:g.maxX,y:mid(g.minY,g.maxY)}), glueAngle:leader('glueAngle',{x:glueOuterTop.x+f*0.7,y:glueOuterTop.y-f*1.1},glueOuterTop),
  tuck:arrow('tuck',{x:mid(t.minX,t.maxX),y:t.minY-f},{x:t.minX,y:t.minY},{x:t.maxX,y:t.minY}),lock:leader('lock',{x:t.minX-f,y:t.minY+f*2},{x:t.minX,y:t.minY}),tuckRadius:leader('tuckRadius',{x:t.maxX+f,y:t.minY},{x:t.maxX,y:t.minY}),tuckAngle:leader('tuckAngle',{x:t.maxX+f,y:t.maxY},{x:t.maxX,y:t.maxY}),tuckGap:leader('tuckGap',{x:mid(t.minX,t.maxX),y:t.minY+f},{x:mid(t.minX,t.maxX),y:t.minY}),lockOffset:leader('lockOffset',{x:t.minX-f,y:t.maxY-f},{x:t.minX,y:t.maxY}),lockNotch:leader('lockNotch',{x:tuckY2.x+f*1.2,y:tuckY2.y+f*2},{x:tuckY2.x,y:tuckY2.y}),lockRadius:leader('lockRadius',{x:tuckCr1.x+f*1.2,y:tuckCr1.y+f*0.5},tuckCr1),
  // Distribute paired-flap measurements like the reference dieline: long drop and bottom-foot
  // dimensions go to the far dust flap, while each remaining callout stays by its own feature.
  dust:{...arrow('dust',{x:dust2MidX,y:dust2MidY},{x:dust2MidX,y:d2.minY},{x:dust2MidX,y:d2.maxY}),to:flip({x:dust2MidX,y:dust2MidY})},
  dustRadius:dustCallout('dustRadius',{x:dustRadiusAt.x,y:d.minY-f*1.2},dustRadiusAt),
  dustAngle:dustCallout('dustAngle',{x:dustTaperAt.x+f*1.5,y:dustTaperAt.y-f*.8},dustTaperAt),
  dustGap:dustDimension('dustGap',{x:dustRightX,y:d.maxY+f*1.2},{x:dustFarHinge.x,y:dustFarHinge.y},{x:dw.maxX,y:dustFarHinge.y},{x:mid(dustFarHinge.x,dw.maxX),y:dustFarHinge.y}),
  dustFoot:dustDimension('dustFoot',{x:dust2Hinge.x-f*1.6,y:mid(dust2Foot.y,dust2Hinge.y)},{x:dust2Foot.x,y:dust2Foot.y},{x:dust2Hinge.x,y:dust2Hinge.y},{x:dust2Hinge.x,y:mid(dust2Foot.y,dust2Hinge.y)}),
  dustShoulderWidth:dustDimension('dustShoulderWidth',{x:dustShoulder.x-f*1.5,y:dustShoulder.y+f*.9},{x:dustShoulder.x,y:dustShoulder.y},{x:dustFoot.x,y:dustShoulder.y},{x:mid(dustShoulder.x,dustFoot.x),y:dustShoulder.y}),
  dustShoulderHeight:dustDimension('dustShoulderHeight',{x:dustFoot.x+f*2,y:mid(dustShoulder.y,dustFoot.y)},{x:dustFoot.x,y:dustShoulder.y},{x:dustFoot.x,y:dustFoot.y},{x:dustFoot.x,y:mid(dustShoulder.y,dustFoot.y)}),
  dustLidTop:dustDimension('dustLidTop',{x:mid(dw.minX,dustLidTop.x),y:dustLidTop.y-f*1.2},{x:dw.minX,y:dustLidTop.y},{x:dustLidTop.x,y:dustLidTop.y},{x:mid(dw.minX,dustLidTop.x),y:dustLidTop.y}),
  dustLidFoot:dustDimension('dustLidFoot',{x:dustLidFoot.x-f*1.7,y:mid(dustLidFoot.y,dust.hinge?.a.y??d.maxY)},{x:dustLidFoot.x,y:dustLidFoot.y},{x:dustLidFoot.x,y:dust.hinge?.a.y??d.maxY},{x:dustLidFoot.x,y:mid(dustLidFoot.y,dust.hinge?.a.y??d.maxY)}),
  dustLidGap:dustDimension('dustLidGap',{x:dw2.maxX-f*1.35,y:dust2LidFoot.y+f*.8},{x:dust2LidFoot.x,y:dust2LidFoot.y},{x:dw2.maxX,y:dust2LidFoot.y},{x:mid(dust2LidFoot.x,dw2.maxX),y:dust2LidFoot.y}),
  dustRelief:dustCallout('dustRelief',{x:d.minX-f*3.2,y:d.maxY+f*2.2},dust.hinge?.a??dustPts[0]),
  dustOffset:dustDimension('dustOffset',{x:dustMidX,y:d.maxY+f*2.9},{x:dw.minX,y:dustOffsetY},{x:dw.minX,y:dust.hinge?.a.y??d.maxY},{x:dw.minX,y:mid(dustOffsetY,dust.hinge?.a.y??d.maxY)}),
  rscMain:arrow('rscMain',{x:mid(l.minX,l.maxX),y:l.maxY+f},{x:l.minX,y:l.maxY},{x:l.maxX,y:l.maxY}),rscSide:leader('rscSide',{x:mid(bb.minX,bb.maxX),y:bb.minY-f*2},{x:mid(bb.minX,bb.maxX),y:bb.minY}),
  gableGT:leader('gableGT',{x:l.minX-f,y:l.minY},{x:l.minX,y:l.minY}),gableSnap:leader('gableSnap',{x:l.minX+10,y:l.minY-f},{x:l.minX+10,y:l.minY}),gableS1:leader('gableS1',{x:l.maxX+f,y:l.maxY},{x:l.maxX,y:l.maxY}),gableK3:leader('gableK3',{x:l.minX-f,y:l.maxY},{x:l.minX,y:l.maxY}),gableMT:leader('gableMT',{x:l.maxX+f,y:l.minY},{x:l.maxX,y:l.minY}),gableMR:leader('gableMR',{x:l.minX+f,y:l.minY-f},{x:l.minX,y:l.minY}),gableBR:leader('gableBR',{x:t.minX-f,y:t.minY},{x:t.minX,y:t.minY}),gableRY:leader('gableRY',{x:slot.minX-f,y:slot.minY},{x:slot.minX,y:slot.minY}),bleed:leader('bleed',{x:bb.minX+f*2,y:bb.minY+bb.height/2},{x:bb.minX,y:bb.minY+bb.height/2}),
 };
 if (params.options?.buttonholeFaceCream && cream10201103Profile(params)) {
  // The relief arc has a variable number of vertices. Find the start
  // of the straight top edge instead of indexing into the arc.
  const topIndex = dustPts.findIndex(p => Math.abs(p.y - d.minY) < 1e-6);
  const top = dustPts[topIndex], foot = dustPts[topIndex - 1];
  if (top && foot && dust.hinge) {
   marks.dustLidTop = dustDimension('dustLidTop', { x: mid(dw.minX, top.x), y: top.y - f * 1.2 },
    { x: dw.minX, y: top.y }, top, { x: mid(dw.minX, top.x), y: top.y });
   marks.dustLidFoot = dustDimension('dustLidFoot', { x: foot.x - f * 1.7, y: mid(foot.y, dust.hinge.a.y) },
    foot, { x: foot.x, y: dust.hinge.a.y }, { x: foot.x, y: mid(foot.y, dust.hinge.a.y) });
  }
  const tx = mid(t.minX, t.maxX), lx = mid(l.minX, l.maxX), cx = mid(bb.minX, bb.maxX);
  marks.tuck = arrow('tuck', { x: tx + f * 1.5, y: mid(t.minY, t.maxY) }, { x: tx, y: t.minY }, { x: tx, y: t.maxY });
  marks.rscMain = arrow('rscMain', { x: lx + f * 1.5, y: mid(l.minY, l.maxY) }, { x: lx, y: l.minY }, { x: lx, y: l.maxY });
  marks.rscSide = arrow('rscSide', { x: cx, y: bb.minY - f * 2 }, { x: cx - 9, y: bb.minY }, { x: cx + 9, y: bb.minY });
  marks.gableBR = leader('gableBR', { x: cx, y: bb.minY + f * 2.5 }, { x: cx, y: bb.minY + 9 });
  marks.gableRY = arrow('gableRY', { x: mid(cx, bb.minX), y: bb.minY - f * 1.4 }, { x: bb.minX, y: bb.minY }, { x: cx, y: bb.minY });
  marks.bleed = leader('bleed', { x: g.minX + f * 1.5, y: mid(g.minY, g.maxY) + f * 3 },
   { x: g.maxX - (result.bleed ?? 3), y: mid(g.minY, g.maxY) });
 }
 if(params.options?.bodyLotion){
  // OF is the offset between the adjacent fold lines; the reference shows it
  // in the middle of the first dust flap, separate from the left relief (R).
  marks.dustOffset=arrow('dustOffset',{x:dustMidX+f*1.5,y:dustOffsetY+f*1.2},{x:dustMidX,y:dustOffsetY},{x:dustMidX,y:dust.hinge?.a.y??d.maxY});
  const bottomTuck=panel('bottom-tuck');
  if(bottomTuck){const bt=b(bottomTuck.polygon);const hingeY=bottomTuck.hinge?.a.y??bt.minY;const x=mid(bt.minX,bt.maxX);marks.tuck=arrow('tuck',{x:x+f*1.5,y:mid(hingeY,bt.maxY)},{x,y:hingeY},{x,y:bt.maxY});marks.tuckRadius=leader('tuckRadius',{x:bt.maxX+f,y:bt.maxY+f},{x:bt.maxX,y:bt.maxY});const left=bottomTuck.hinge?Math.min(bottomTuck.hinge.a.x,bottomTuck.hinge.b.x):bt.minX;marks.lockRadius=leader('lockRadius',{x:left+f*1.7,y:hingeY-f*1.3},{x:left,y:hingeY});}
  const lower1=panel('bottom-dust-1'),lower2=panel('bottom-dust-2');
  if(lower1&&lower2){const a=b(lower1.polygon),z=b(lower2.polygon);const y=lower1.hinge?.a.y??a.minY;marks.dustShoulderWidth=leader('dustShoulderWidth',{x:a.minX+f,y:y+f*2},{x:a.minX,y});marks.dustLidTop=leader('dustLidTop',{x:a.maxX-f,y:y+f*2},{x:a.maxX,y});marks.dustLidFoot=leader('dustLidFoot',{x:a.maxX-f,y:y+f*4},{x:a.maxX,y:a.maxY});marks.dustLidGap=leader('dustLidGap',{x:z.minX+f,y:y+f*2},{x:z.minX,y});}
  marks.bleed=leader('bleed',{x:g.minX+f*1.5,y:mid(g.minY,g.maxY)+f*3},{x:g.maxX-(result.bleed ?? 3),y:mid(g.minY,g.maxY)});
 }
 const details=buttonholeDetails(params),opened=details.filter(d=>groups.includes(d.key)),shown=opened.length?opened.flatMap(d=>[d,...(d.children??[])]):focus?details.flatMap(d=>[d,...(d.children??[])]).filter(d=>d.key===focus):details;
 return shown.map(d=>({...marks[d.key],key:d.key,text:d.unit==='°'?`${d.value}°`:`${d.value} ${d.unit}`}));
}
