import reference from '@/fixtures/dielines/party-favor-160.json';
import { bounds } from '../geometry';
import type { BoxParams, DielineResult } from '@/types/design';
import { partyFavorNativeVectors } from './partyFavorNative';

/** Use the supplied DXF at its original dimensions; other sizes remain parametric. */
const PARTY_FAVOR_REFERENCE_THICKNESS = 0.5;

export function applyPartyFavorReference(result: DielineResult, params: BoxParams): DielineResult {
    const native = partyFavorNativeVectors(params);
    if (native) return { ...result, ...native };
    const mm = params.unit === 'in' ? 25.4 : 1;
    if ([params.length, params.width, params.depth].some((v) => Math.abs(v * mm - 160) > .001)) return result;
    // The reference DXF is a single 0.5 mm stock. Other calipers must
    // keep their live, thickness-dependent outline rather than reuse it.
    if (Math.abs(params.thickness * mm - PARTY_FAVOR_REFERENCE_THICKNESS) > .001) return result;
    const back = result.panels.find((p) => p.id === 'back');
    if (!back) return result;
    const wall = bounds([back.polygon]);
    const point = (x:number,y:number) => `${+(wall.minX + x - 55).toFixed(5)} ${+(wall.minY + 335 - y).toFixed(5)}`;
    const svg = (e: typeof reference[number]) => {
        if (e.type === 'LINE' && e.vertices) return `M${point(e.vertices[0].x,e.vertices[0].y)} L${point(e.vertices[1].x,e.vertices[1].y)}`;
        if (e.type !== 'ARC' || !e.center || e.radius === undefined || e.startAngle === undefined || e.endAngle === undefined) return '';
        const {x,y} = e.center, r=e.radius, a=e.startAngle, b=e.endAngle;
        const sweep=((b-a)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
        return `M${point(x+r*Math.cos(a),y+r*Math.sin(a))} A${r} ${r} 0 ${sweep>Math.PI?1:0} 0 ${point(x+r*Math.cos(b),y+r*Math.sin(b))}`;
    };
    const cutPath = reference.filter((e)=>e.layer==='cuts').map(svg).join(' ');
    const creasePaths = reference.filter((e)=>e.layer==='folds').map(svg);
    // DXF bleed is made of independent lines and quadratic Béziers. Connect
    // endpoints so the canvas can use the resulting closed outline as a fill.
    const remaining = reference.filter((e)=>e.layer==='bleeds').map((e)=> {
        const p=e.type==='LINE'?e.vertices!:e.controlPoints!;
        return {start:p[0],end:p[p.length-1],control:e.type==='SPLINE'?p[1]:undefined};
    });
    let bleedPath = '';
    const near=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y)<.02;
    while (remaining.length) {
        const first=remaining.shift()!; let current=first.end;
        bleedPath += ` M${point(first.start.x,first.start.y)}${first.control?` Q${point(first.control.x,first.control.y)}`:' L'}${point(current.x,current.y)}`;
        while (remaining.length && !near(current,first.start)) {
            const i=remaining.findIndex((s)=>near(s.start,current)||near(s.end,current));
            if(i<0) break;
            const seg=remaining.splice(i,1)[0]; const next=near(seg.start,current)?seg.end:seg.start;
            bleedPath += seg.control?` Q${point(seg.control.x,seg.control.y)} ${point(next.x,next.y)}`:` L${point(next.x,next.y)}`;
            current=next;
        }
        if(near(current,first.start)) bleedPath+=' Z';
    }
    const useReferenceBleed = params.flapSizes?.bleed === undefined || Math.abs(params.flapSizes.bleed * mm - 3) < .001;
    return { ...result, cutPath, creasePaths, ...(useReferenceBleed ? { bleedPath } : {}) };
}
