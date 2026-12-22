import { applyMeasuredPaperLayers, squareAmpouleGrade } from './measuredPaperLayers';
import type { BoxParams, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect, segmentToPath } from '../geometry';
import { buildDielineResult } from '../result';
import { roundedRect } from './options';
import { autoLockDustFlap, dims, DOWN, hinge, pacdoraLidPolygon, pacdoraTuckFlap, tuckShoulderSlits, UP } from './parts';

// Shared features of the two measured tuck ends. The grade table is in
// hundredths of a millimetre. The Ampoule loses the relief below 0.35 mm.
type Grade = [drop: number, gap: number, foot: number, radius: number];
const grades: Record<number, Grade> = {
    20: [.30,.10,3.20,.25], 26: [.40,.15,3.25,.35], 27: [.40,.15,3.25,.35],
    32: [.50,.20,3.30,.40], 33: [.50,.20,3.35,.45], 35: [.50,.20,3.35,.45],
    42: [.65,.25,3.40,.50], 46: [.70,.30,3.45,.50], 50: [.75,.30,3.50,.65],
    55: [.55,.55,3.55,.65], 100: [1,1,4,1.2], 120: [1.2,1.2,4.2,1.45],
    150: [1.5,1.5,4.5,1.8], 300: [3,3,6,3],
};

/** Keep original panel names, parents, stages and face assignments for saved artwork. */
export function measuredWindowAmpoule(params: BoxParams, panels: Panel[]) {
    if (!params.flapSizes?.standard || Object.entries(params.flapSizes).some(([k,v]) =>
        k !== 'standard' && k !== 'bleed' && v !== undefined)) return;
    const gift = params.style === 'barbie-gift';
    const {L,W,D,t: raw} = dims(params);
    const code = Math.round(100*raw), t = code / 100;
    const square = squareAmpouleGrade(params)?.t === raw;
    const customBoard = square && params.measuredEditorStock === 'corrugated-custom';
    const [l,w,d] = gift ? [120,60,180] : square ? [45,45,60] : [44,39,60];
    if (!grades[code] || Math.max(Math.abs(L-l),Math.abs(W-w),Math.abs(D-d),Math.abs(t-raw)) > .000001
        || (!gift && t > 1)) return;

    const [drop,gap,foot,r] = grades[code];
    const plain = !gift && t < .35;
    const rise = plain ? 0 : Math.min(2,t);
    const radius = plain ? 0 : !gift && code === 42 ? .55 : !gift && code === 46 ? .6 : r;
    const stand = radius + Math.sqrt(radius*radius-rise*rise);
    const flap = gift ? 15 : 11;
    const shoulder = gift ? 8 : 6;
    const nick = foot-3;
    const glue = gift ? 16 : 13;
    const trim = t >= 1 ? 1 : .5;
    const [a,b,c,e] = [glue,glue+L,glue+L+W,glue+2*L+W];
    const end = e+W-trim;
    const top = W + flap - drop, low = top+D;
    const dustY = top+rise;
    const byId = (id:string) => panels.find(p=>p.id===id)!;
    const set = (id:string, polygon:Pt[], start?:Pt, stop?:Pt) => {
        const p=byId(id);
        p.polygon=polygon;
        if(start && stop) p.hinge=hinge(start,stop);
        return p;
    };

    // Tangency point between a wall and its dust flap. The cut terminates
    // at the score, with the rest of the arc carried by the dust panel.
    const corner = (x:number,dir:number) => !radius ? [pt(x,top)] :
        arcPoints(pt(radius,0),radius,Math.PI,Math.asin(rise/radius),28)
            .map(p=>pt(x+dir*p.x,top+p.y));
    function cover(which:'top'|'bottom',y:number,dir:number) {
        const x = gift ? c : a;
        const out = dir<0 ? UP : DOWN;
        const start = pt(x,y), stop=pt(x+L,y);
        const u = pt(x,y+dir*W), v = pt(x+L,u.y);
        const lid = set(which+'-lid',pacdoraLidPolygon(start,stop,out,W,shoulder,drop,t,true),start,stop);
        lid.slits=tuckShoulderSlits(u,v,out,shoulder,drop,nick,t);
        set(which+'-tuck',pacdoraTuckFlap(u,v,out,flap-drop,shoulder,t,shoulder,drop,0,t,36,true),
            pt(x+shoulder,u.y-dir*drop),pt(x+L-shoulder,u.y-dir*drop));
        for (const left of [true,false]) {
            const lidFirst=gift ? !left : left;
            const attached=gift || left;
            const margin=gift && !left ? 0 : gap;
            const root = attached ? stand : 0;
            const startX=left?b:e, stopX=left?c:end;
            const scoreY=y-dir*rise;
            const shape={radius:gift?9:square?7:6, angle:13, gap:margin, foot:gift?6:4, shoulder:pt(3,3),
                lidFoot:pt(foot,foot), lidTop:foot+(t===3?2:1), standOff:root};
            const polygon=autoLockDustFlap(pt(startX,scoreY),pt(stopX,scoreY),out,gift?38:22,
                lidFirst,attached,shape,radius?{radius,rise}:undefined);
            const name = gift ? which+'-dust-'+(left?'1':'2') : 'top-dust-'+(left?'left':'right');
            set(name,polygon,pt(startX+(lidFirst?root:margin),scoreY),pt(stopX-(lidFirst?margin:root),scoreY));
        }
    }
    const glueLow=gift?low-rise:low-(customBoard ? .3 : .2);
    const taper=glue*Math.tan(Math.PI/12);
    set('glue',[pt(a,dustY),pt(0,dustY+taper),pt(0,glueLow-taper),pt(a,glueLow)],pt(a,dustY),pt(a,glueLow));
    cover('top',top,-1);
    if (gift) {
        cover('bottom',low,1);
        set('back',rect(a,dustY,L,glueLow-dustY),pt(b,dustY),pt(b,glueLow));
        set('front',rect(c,top,L,D)).holes=[roundedRect(c+15,top+20,90,140,6,24)];
        const side = (x:number,dir:number,outer:number) => {
            const edge = [...corner(x,dir),pt(outer,dustY)];
            return [...edge,...edge.map(p=>pt(p.x,low+top-p.y)).reverse()];
        };
        set('side-1',side(c,-1,b),pt(c,top),pt(c,low));
        set('side-2',side(e,1,end),pt(e,low),pt(e,top));
    } else {
        // All four bottom scores sit on one level. Custom corrugated
        // uses a larger bottom relief than N/F even at the same caliper.
        const joint = customBoard ? 1 : .5;
        const center = customBoard ? .7 : .3;
        const run = Math.sqrt(joint ** 2 - center ** 2);
        const angle = -Math.asin(center / joint);
        const relief = (x:number,dir:number) => arcPoints(pt(0,center),joint,-Math.PI/2,angle,12)
            .map(p=>pt(x+dir*p.x,low+p.y));
        const wall = (x:number,x2:number) => [
            ...(x2===end?[pt(end,low)]:relief(x2,-1)), ...relief(x,1).reverse(),
        ];
        set('front',[pt(a,top),pt(b,top),...wall(a,b)],pt(b,top),pt(b,glueLow));
        set('side-1',[...corner(b,1),pt(c,dustY),...wall(b,c)],pt(c,dustY),pt(c,glueLow));
        set('back',[pt(c,dustY),...arcPoints(pt(c+L/2,dustY),9,Math.PI,0,48),pt(e,dustY),...wall(c,e)]);
        set('side-2',[pt(e,dustY),pt(end,dustY),...wall(e,end)],pt(e,dustY),pt(e,glueLow));

        const toe = (x:number,dir:number) => arcPoints(pt(0,center),joint,angle,0,10)
            .map(p=>pt(x+dir*p.x,low+p.y));
        const arc = (x:number,y:number,from:number,to:number) => arcPoints(pt(x,low+y),3,from*Math.PI/2,to*Math.PI/2,18);
        // 10201104 has two measured bases. The larger lock reaches 35.5 mm
        // below the score, with the same 15 mm receiving slot and 3 mm corners.
        const reach = square ? 35.5 : 30.5, slot = square ? 22.5 : 19.5;
        const sideDepth = customBoard ? 21.5 : square ? 21 : 20.5, leftEdge = square ? 80.5 : 76.5, rightEdge = square ? 170.5 : 159.5;
        const slotLeft = a + L/2 - 7.5, slotRight = slotLeft + 15;
        set('bottom-left',[...toe(a,1),pt(a+joint,low+reach),...arc(slotLeft-3,reach-3,1,0),
            pt(slotLeft,low+slot),pt(slotRight,low+slot),...arc(slotRight+3,reach-3,2,1),
            pt(b-joint,low+reach),...toe(b,-1).reverse()],pt(a+run,low),pt(b-run,low));
        set('bottom-side-left',[pt(b+run,low),pt(leftEdge,low+sideDepth-6),...arc(leftEdge+3,sideDepth-3,2,1),
            pt(c-joint,low+sideDepth),...toe(c,-1).reverse()],pt(b+run,low),pt(c-run,low));
        const lockInset = customBoard ? 1 : t/2;
        const x1=c+L/2-7.5+lockInset, x2=c+L/2+7.5-lockInset;
        set('bottom-lock',[pt(c+run,low),pt(x1,low+slot),...arc(x1+3,reach-3,2,1),
            ...arc(x2-3,reach-3,1,0),pt(x2,low+slot),pt(e-run,low)],pt(c+run,low),pt(e-run,low));
        set('bottom-side-right',[...toe(e,1),pt(e+joint,low+sideDepth),...arc(rightEdge-3,sideDepth-3,1,0),
            pt(rightEdge,low+sideDepth-6),pt(end,low)],pt(e+run,low),pt(end,low));
    }
    const manual=params.flapSizes.bleed;
    const bleed=manual===undefined ? (t>=1?5:3) : Math.max(0,Math.min(10,manual*(params.unit==='mm'?1:25.4)));
    const result = buildDielineResult(panels,{bleed,tidyBleed:true});
    // The unrelieved paper lid and the dust score meet at one point.
    // Retain the two distinct hinge runs in the drawing and the 3D tree.
    if (plain) result.creasePaths = result.panels.flatMap(p=>p.hinge ? [segmentToPath(p.hinge)] : []);
    return applyMeasuredPaperLayers(params, result);
}
