import { bounds, fromMm, round, type FlapGroupKey } from '@/lib/dieline';
import { arc109020Profile } from '@/lib/dieline/styles/arc109020Editor';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key = 'dust'|'dustRadius'|'dustLidTop'|'dustLidGap'|'dustRelief'|'dustOffset'|'glue'|'glueAngle'|'gableGT'|'rscMain'|'gableK3'|'gableMR'|'bleed';
type Detail = { key:Key; label:string; value:number; unit:'mm'|'in'|'°'; reference?:boolean; children?:Detail[] };
export function arcDetails(p:BoxParams):Detail[] {
    const f=(key:Key,label:string,v:number,children?:Detail[]):Detail=>({key,label,value:round(fromMm(v,p.unit),p.unit==='in'?4:2),unit:p.unit,reference:true,children});
    const profile = arc109020Profile(p);
    const angle = (key: Key, label: string, value: number): Detail => ({ key, label, value, unit: '°', reference: true });
    const inset = profile?.insetMm ?? 4.5;
    const offset = profile ? profile.scores[6][1] - profile.scores[0][1] : 1.5;
    const bleed = p.flapSizes?.bleed === undefined ? profile?.bleedMm ?? 5 : p.flapSizes.bleed * (p.unit === 'in' ? 25.4 : 1);
    return [
        f('dust', 'Dust flap', profile?.dustMm ?? 55, [
            f('dustRadius', 'AR', 6), f('dustLidTop', 'AX', inset), f('dustLidGap', 'AS', inset),
            f('dustRelief', 'R', profile?.reliefMm ?? 1.8), f('dustOffset', 'OF', offset),
        ]),
        f('glue', 'Glue flap', profile?.scores[2][0] ?? 5, [
            ...(profile ? [angle('glueAngle', 'End taper', 5)] : []), f('gableGT', 'GR', 6),
        ]),
        f('rscMain', 'End flaps', profile?.arcMm ?? 59.5, [
            profile ? angle('gableK3', 'WT', 1) : f('gableK3', 'WT', 1), f('gableMR', 'R1', 3),
        ]),
        f('bleed', 'Bleed', bleed),
    ];
}
export function arcMarks(result:DielineResult,p:BoxParams,side:BoxSide,focus:FlapGroupKey|null,groups:FlapGroupKey[]):FlapMark[] {
    const find=(id:string)=>result.panels.find(q=>q.id===id); const dust=find('arc-top-1'), end=find('arc-top-0'), endStraight=find('arc-top-2'), glue=find('glue'), wall=find('side-1'), front=find('front');
    if(!dust||!end||!endStraight||!glue||!wall||!front)return [];
    const d=bounds([dust.polygon]),e=bounds([end.polygon]),straight=bounds([endStraight.polygon]),g=bounds([glue.polygon]),w=bounds([wall.polygon]),frontBounds=bounds([front.polygon]),f=Math.max(6,Math.max(result.overallSize.width,result.overallSize.height)*.029),flip=(q:Pt)=>({x:side==='inside'?result.overallSize.width-q.x:q.x,y:q.y});
    const leader=(key:Key,at:Pt,to:Pt):FlapMark=>({key,text:'',at:flip(at),to:flip(to)}), arrow=(key:Key,at:Pt,a:Pt,b:Pt):FlapMark=>({key,text:'',at:flip(at),line:{a:flip(a),b:flip(b)}});
    const cx=(d.minX+d.maxX)/2,cy=(d.minY+d.maxY)/2;
    const glueTop=glue.polygon.filter(q=>q.x<g.minX+1).sort((a,b)=>a.y-b.y)[0] ?? {x:g.minX,y:g.minY};
    const glueBottom=glue.polygon.filter(q=>q.x<g.minX+1).sort((a,b)=>b.y-a.y)[0] ?? {x:g.minX,y:g.maxY};
    const closest=(points:Pt[], target:Pt)=>points.reduce((best,q)=>Math.hypot(q.x-target.x,q.y-target.y)<Math.hypot(best.x-target.x,best.y-target.y)?q:best);
    const arcCorner=closest(end.polygon,{x:e.minX+e.height*.293,y:e.minY+e.height*.293});
    const rightCorner=closest(endStraight.polygon,{x:straight.maxX-.88,y:straight.minY+.88});
    const wtStart={x:frontBounds.minX,y:straight.minY+3},wtEnd={x:straight.minX,y:straight.minY+3};
    const marks:Record<Key,FlapMark>={
        dust:arrow('dust',{x:cx,y:cy},{x:cx,y:d.minY},{x:cx,y:d.maxY}),
        dustRadius:leader('dustRadius',{x:d.minX-f*1.3,y:d.minY-f*1.2},{x:d.minX+1.8,y:d.minY+1.8}),
        dustLidTop:leader('dustLidTop',{x:d.maxX+f*2,y:d.minY-f*1.2},{x:(d.maxX+w.maxX)/2,y:d.minY}),
        dustLidGap:leader('dustLidGap',{x:d.maxX+f*2,y:d.maxY+f*1.15},{x:(d.maxX+w.maxX)/2,y:d.maxY}),
        dustRelief:leader('dustRelief',{x:d.minX-f*1.7,y:d.maxY+f*1.15},{x:(w.minX+d.minX)/2,y:d.maxY+(d.minX-w.minX)/2}),
        dustOffset:leader('dustOffset',{x:frontBounds.maxX+f*1.6,y:d.maxY+f*1.15},{x:frontBounds.maxX,y:d.maxY}),
        glueAngle:leader('glueAngle',{x:g.maxX-f,y:glueTop.y-f*1.25},{x:g.maxX,y:g.minY}),
        glue:leader('glue',{x:g.minX,y:glueTop.y-f*1.25},glueTop),gableGT:leader('gableGT',{x:g.minX-f*1.65,y:glueBottom.y+f*.65},glueBottom),
        rscMain:leader('rscMain',{x:e.minX+f*1.2,y:e.minY-f*1.1},arcCorner),
        gableK3:{...arrow('gableK3',{x:straight.minX+f*1.6,y:straight.minY-f*1.1},wtStart,wtEnd),to:flip({x:(wtStart.x+wtEnd.x)/2,y:wtStart.y})},
        gableMR:leader('gableMR',{x:straight.maxX+f*1.3,y:straight.minY-f*1.1},rightCorner),bleed:leader('bleed',{x:g.minX-f*2,y:g.maxY},{x:g.minX-3,y:g.maxY})};
    const details=arcDetails(p),open=details.filter(d=>groups.includes(d.key)),shown=open.length?open.flatMap(d=>[d,...d.children??[]]):focus?details.flatMap(d=>[d,...d.children??[]]).filter(d=>d.key===focus):details;
    return shown.map(d=>({...marks[d.key],text:`${d.value} ${d.unit}`}));
}
