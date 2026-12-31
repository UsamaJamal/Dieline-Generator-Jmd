import nativeBleed from '../reference/bleed-152020-5mm.json';
import profiles from '../reference/lock-152020-editor.json';
import { svgPathToPolylines } from '../svgPath';
import { flipTopBleed } from './flipTopBleed';
import { glueStep, lockTuckStep } from '../pacdoraSteps';
import { STEPS } from '../betweenGrades';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { polygonsToPath, pt, rect, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, fillet, hinge, pacdoraLidPolygon, pacdoraTuckFlap, tuckShoulderSlits, UP } from './parts';

/** Round selected outer vertices while preserving the order of the polygon. */
function rounded(poly:Pt[], corners:Pt[], radius:number, steps=8):Pt[] {
    let out=poly;
    for(const c of corners){
        const i=out.findIndex(q=>Math.abs(q.x-c.x)<1e-7&&Math.abs(q.y-c.y)<1e-7);
        if(i<0)continue;
        const start=(i+out.length-1)%out.length;
        out=fillet([...out.slice(start),...out.slice(0,start)],1,radius,steps);
    }
    return out;
}

// Apply the measured return, print contour and insertion timing only to the
// recorded stock/size combination. A bleed override keeps the tooling.
function editorProfile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !p.flapSizes?.standard || !stock || stock.startsWith('corrugated-custom-')
        || p.style !== 'flip-top' || !p.options?.lockFlipTop || p.construction !== 'folding' || p.unit !== 'mm'
        || p.length !== 151.6 || p.width !== 100.6 || p.depth !== 60.6
        || Object.entries(p.options).some(([k, v]) => k !== 'lockFlipTop' && v)
        || Object.entries(p.flapSizes).some(([k, v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)) return;
    const key = stock === 'corrugated-custom' && p.thickness === 1 ? 'corrugated-custom-1' : stock;
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) < 1e-7) return row;
}

// The details panel and dieline must use the same caliper and grade selection.
export function lockFlipTopSettings(params:BoxParams) {
    const { L,W,D,t } = dims(params);
    const key = Math.round(t*100);
    const custom = !!params.measuredPaperPreset && /-custom$/.test(params.measuredEditorStock ?? '') && t>=.2 && t<=3;
    const grade = params.flapSizes?.standard && (custom || Math.abs(t-key/100)<1e-6) && L>=55 && D>=25 && W>=25
        ? namedGrades[key] ?? (custom ? gradeAt(t) : undefined) : undefined;
    // Designs saved before the catalogue's own preset keep the flaps they were drawn with.
    const bySize = !!params.measuredPaperPreset;
    const tuck = bySize ? lockTuckStep(L) : 25;
    const glue = (bySize ? glueStep(L + D) : 16) + Math.max(0, Math.round(4*(t-2))/2);
    const override = params.flapSizes?.bleed;
    const bleed = grade && override !== undefined && Number.isFinite(override)
        ? Math.max(0, Math.min(15, toMm(override, params.unit))) : grade && (custom ? params.measuredEditorStock!.startsWith('corrugated-') : t>=1) ? 5 : 3;
    return { grade, glue, tuck, bleed, editor: editorProfile(params), inset: grade ? (t<=.5?.5:t>=3?2:1) : .5,
        gap: grade && t>.5 ? t : .75, notch: grade && t>=3 ? 2 : 1 };
}

export function generateLockFlipTop(params:BoxParams):DielineResult {
    const {L,W,D,t}=dims(params),dust=25,flapSetback=2;
    // Pacdora 152020 (Manufacture mode), measured at 0.5/0.8/1.0/1.2/1.3/1.4/1.5/1.8/2.0/2.2/2.5/3.0 mm:
    // the base L×W, the rear wall and the front wall stay at D for every caliper; the lid is W − t;
    // the side walls stay at D below 1.5 mm and then lose max(1, t − 1) rounded down to 0.5 mm;
    // the glue flaps stay 16 mm up to 2 mm and then gain 2·(t − 2) rounded to 0.5 mm.
    // The custom corrugated range ends at 3 mm. Named papers go as thin as 0.2 mm.
    // See docs/pacdora-reverse-engineering/lock-flip-top-152020.md.
    const floorHalf=(v:number)=>Math.floor(v*2+1e-9)/2;
    const sideShrink=t<1.5?0:Math.max(1,floorHalf(t-1));
    const settings = lockFlipTopSettings(params);
    const { glue, grade, tuck } = settings;
    const sideW=D-sideShrink;      // left/right side walls
    if(grade) {
        return measuredLock(L,W,D,t,sideW,settings,grade);
    }
    const frontH=D;                // front (lock) wall, fixed like the rear wall
    // The tuck crease sits 0.75 mm inside the lid outline, so the outline is 0.75 mm longer than
    // Pacdora's crease-to-crease lid length of W − t.
    const lidH=W-t+.75;
    const panels:Panel[]=[];
    const root='lock-flip-base';
    const add=(id:string,name:string,polygon:Pt[],parentId:string,a:Pt,b:Pt,foldAngle=90)=>panels.push({id,name,polygon,parentId,hinge:hinge(a,b),foldAngle,side:'outside'});
    panels.push({id:root,name:'Base',polygon:rect(0,0,L,W),foldAngle:0,side:'outside'});
    add('lock-flip-left','Left side',rect(-sideW,0,sideW,W),root,pt(0,0),pt(0,W));
    add('lock-flip-right','Right side',rect(L,0,sideW,W),root,pt(L,0),pt(L,W));
    add('lock-flip-back','Rear wall',rect(0,-D,L,D),root,pt(0,0),pt(L,0));
    add('lock-flip-front','Front wall',rect(0,W,L,frontH),root,pt(0,W),pt(L,W));
    add('lock-flip-lid','Lid',pacdoraLidPolygon(pt(0,-D),pt(L,-D),UP,lidH,11,.75,.5),'lock-flip-back',pt(0,-D),pt(L,-D));
    const base=-D-lidH;
    add('lock-flip-tuck','Tuck flap',pacdoraTuckFlap(pt(0,base),pt(L,base),UP,tuck-.75,13,.75,11,.75,0,.5),'lock-flip-lid',pt(11,base+.75),pt(L-11,base+.75));
    panels.find(p=>p.id==='lock-flip-lid')!.slits=tuckShoulderSlits(pt(0,base),pt(L,base),UP,11,.75,1,.5);
    const taper=Math.min(glue*Math.tan(15*Math.PI/180),W/4);
    for(const [name,x,dir,parent] of [['left',-sideW,-1,'lock-flip-left'],['right',L+sideW,1,'lock-flip-right']] as const){
        // At the bottom the free edge steps into the wall crease with a short rounded relief.
        const step=Math.min(3,glue/4,W/8);
        const corner=pt(x+dir*(glue-step),W-step);
        const polygon=rounded([pt(x,0),pt(x+dir*glue,taper),pt(x+dir*glue,W-taper),corner,pt(x+dir*(glue-2*step),W),pt(x,W)],[corner],.5);
        add(`lock-flip-glue-${name}`,`${name} glue flap`,polygon,parent,pt(x,0),pt(x,W),180);
    }
    for(const [end,y,parent,wallH] of [['rear',-D,'lock-flip-back',D],['front',W,'lock-flip-front',frontH]] as const){
        for(const [name,x,dir] of [['left',0,-1],['right',L,1]] as const){
            const inset=Math.min(flapSetback,wallH/4);
            const outer=x+dir*dust, y0=y+inset, h=Math.max(0.1,wallH-2*inset);
            const box=rect(Math.min(x,outer),y0,dust,h);
            const poly=rounded(box,[pt(outer,y0),pt(outer,y0+h)],6.5);
            add(`lock-flip-dust-${end}-${name}`,`${end} ${name} dust flap`,poly,parent,pt(x,y0),pt(x,y0+h));
            // Replace the straight wall edge at each short slit with a rounded end.
            const parentPanel=panels.find(p=>p.id===parent)!;
            for(const start of [y,y+wallH-inset]) {
                const radius=inset/2;
                const curve=Array.from({length:13},(_,i)=>{
                    const a=Math.PI*i/12;
                    return pt(x-dir*radius*Math.sin(a),start+radius*(1-Math.cos(a)));
                });
                parentPanel.bends=[...(parentPanel.bends??[]),{a:pt(x,start),b:pt(x,start+inset)}];
                parentPanel.slits=[...(parentPanel.slits??[]),...curve.slice(1).map((b,i)=>({a:curve[i],b}))];
            }
        }
    }
    return buildDielineResult(panels,{bleed:3,tidyBleed:true});
}

// 152020 Manufacture, named grades indexed by hundredths of a millimetre.
// Lid and shoulder allowances are stepped independently of the glue end.
type Grade = [lidLoss:number, drop:number, slitRadius:number];
const namedGrades: Record<number,Grade> = {
    20:[.2,.3,0], 26:[.25,.4,0], 27:[.25,.4,0], 32:[.3,.5,.5], 33:[.35,.5,.5],
    35:[.35,.5,.5], 42:[.4,.65,.5], 46:[.45,.7,.5], 50:[.5,.75,.5], 55:[.55,.85,.5],
    100:[1,.5,.5], 120:[1.2,.5,.5], 150:[1.5,1,1], 300:[3,2,2],
};

// A custom board between them follows the same steps.
const gradeAt = (t: number): Grade => {
    const step = Math.floor((4 * t) / 3 + 1e-9) / 2;
    return [STEPS.fine(t), t < .6 ? STEPS.fine(1.5 * t) : Math.max(.5, step), t < .3 ? 0 : Math.max(.5, step)];
};

// The 152020 side returns sit under the lid. Form the tray and turn in
// those returns first, with the lid upright and the tongue pre-folded.
function assembleLockTop(panels: Panel[], lid: number, loss: number, depth: number, tuck: number) {
    const panel = (id: string) => panels.find(p => p.id === 'lock-flip-' + id)!;
    for (const end of ['front', 'rear']) {
        for (const side of ['left', 'right']) panel(`dust-${end}-${side}`).foldStage = [0, .18];
    }
    for (const id of ['front', 'back']) panel(id).foldStage = [.12, .38];
    for (const id of ['left', 'right']) panel(id).foldStage = [.35, .54];
    for (const id of ['glue-left', 'glue-right', 'tuck']) panel(id).foldStage = [.54, .68];
    const start = .68;
    panel('lid').foldStage = [start, 1];

    // The two glue returns finish one caliper short of the front. In
    // section, the line from the moving tongue hinge to its final seat
    // leans by half the remaining lid angle. Steer at least that far out
    // to clear the returns. Let the front give slightly on thin papers.
    const reserve = .7 * loss, deg = 180 / Math.PI;
    const from = start + .68 * (1 - start), tip: number[] = [], wall: number[] = [];
    for (let i = 0; i <= 96; i++) {
        const progress = from + i / 96 * (1 - from);
        const u = (progress - start) / (1 - start);
        const angle = Math.PI / 2 * (1 - u * u * (3 - 2 * u));
        const room = lid * (1 - Math.cos(angle)) + reserve;
        const lean = Math.max(angle / 2, Math.asin(Math.min(1, room / tuck)));
        tip.push(deg * Math.max(0, angle - lean));
        const extra = Math.max(0, tuck * Math.sin(angle / 2) - room);
        const height = depth + Math.min(0, lid * Math.sin(angle) - tuck);
        wall.push(-deg * Math.atan(extra / height));
    }
    panel('tuck').foldBiasCurve = { from, offsets: tip };
    if (wall.some(value => value < 0)) panel('front').foldBiasCurve = { from, offsets: wall };
}

function measuredLock(L:number,W:number,D:number,t:number,sideW:number,settings:ReturnType<typeof lockFlipTopSettings>,[loss,drop,slit]:Grade) {
    const panels:Panel[]=[];
    const add=(id:string,name:string,polygon:Pt[],parent:string,a:Pt,b:Pt,foldAngle=90)=>{
        const panel:Panel={id:'lock-flip-'+id,name,polygon,parentId:'lock-flip-'+parent,hinge:hinge(a,b),foldAngle,side:'outside'};
        panels.push(panel);
        return panel;
    };
    panels.push({id:'lock-flip-base',name:'Base',polygon:rect(0,0,L,W),foldAngle:0,side:'outside'});
    add('left','Left side',rect(-sideW,0,sideW,W),'base',pt(0,0),pt(0,W));
    add('right','Right side',rect(L,0,sideW,W),'base',pt(L,0),pt(L,W));

    // Split each curved relief at the actual hinge endpoint. The shared edge
    // of the wall and dust flap therefore also locates the fold in 3D.
    const { inset, glue, gap, notch, bleed, editor } = settings;
    const r=inset+.5;
    for(const [end,y,dy,id] of [['rear',0,-1,'back'],['front',W,1,'front']] as const){
        const rear=end==='rear';
        const edges:Pt[][]=[];
        const dustPanels:Panel[]=[];
        for(const [name,x,dx] of [['left',0,-1],['right',L,1]] as const){
            const point=(u:number,v:number)=>pt(x+dx*(u-inset),y+dy*v);
            const arc=(radius:number,start:number,sign:number)=>Array.from({length:13},(_,i)=>{
                const a=Math.PI*i/24;
                return point(radius*(1-Math.cos(a)),start+sign*radius*Math.sin(a));
            });
            const foot=arc(r,r,-1);
            const tip=rear?arc(inset,D-inset,1):[point(0,D)];
            edges.push([...foot.reverse(),...tip]);
            const a=point(0,r), b=point(0,D-(rear?inset+1:2*r));
            const outerA=point(25,2*r),outerB=point(25,D-2*r);
            const poly=rounded([...arc(r,r,1),outerA,outerB,...(rear?arc(inset,D-inset-1,-1).reverse():[b])],[outerA,outerB],6.5,20);
            dustPanels.push({id:'lock-flip-dust-'+end+'-'+name,name:end+' '+name+' dust flap',polygon:poly,
                parentId:'lock-flip-'+id,hinge:rear?hinge(b,a):hinge(a,b),foldAngle:90,side:'outside'});
        }
        add(id,rear?'Rear wall':'Front wall',[...edges[0],...edges[1].reverse()],'base',pt(-.5,y),pt(L+.5,y));
        panels.push(...dustPanels);
    }
    const lid=W-loss+drop, base=-D-lid;
    const top=add('lid','Lid',pacdoraLidPolygon(pt(0,-D),pt(L,-D),UP,lid,11,drop,slit,true),'back',pt(0,-D),pt(L,-D));
    top.slits=tuckShoulderSlits(pt(0,base),pt(L,base),UP,11,drop,notch,slit);
    add('tuck','Tuck flap',pacdoraTuckFlap(pt(0,base),pt(L,base),UP,settings.tuck-drop,Math.min(13,settings.tuck-drop-.1),gap,11,drop,0,slit,32,true),
        'lid',pt(11,base+drop),pt(L-11,base+drop));
    for(const [name,x,dir] of [['left',-sideW,-1],['right',L+sideW,1]] as const){
        const point=(u:number,v:number)=>pt(x+dir*u,v);
        const end=W-t;
        const poly=[point(0,0),point(glue,glue*Math.tan(15*Math.PI/180)),
            point(glue,end-3-(glue-12)*Math.tan(13*Math.PI/180)),point(12,end-3),point(9,end),point(0,end)];
        add('glue-'+name,name+' glue flap',poly,name,point(0,0),point(0,end),90);
    }
    if (editor) assembleLockTop(panels, W - loss, loss, D, settings.tuck);
    const sheet=buildDielineResult(panels,{bleed,tidyBleed:true});
    if (editor && inset > gap) {
        // White 400 has a 1 mm dust inset but only a .55 mm tongue gap.
        // Keep its measured scores. In 3D the board turns around one
        // caliper on the dust side of each front score, clearing the tuck.
        for (const face of sheet.panels) {
            if (!face.id.startsWith('lock-flip-dust-front-')) continue;
            face.hingeKind = 'bend';
            face.bendSpan = [0, Math.PI / 2 * t];
        }
    }
    sheet.dxfBleed = bleed > 0;
    if (!bleed) sheet.bleedPath = '';
    const native = Math.abs(L-151.6)+Math.abs(W-100.6)+Math.abs(D-60.6)+Math.abs(t-.5)<1e-6;
    if (editor && bleed === editor.bleedMm) {
        // The printed contour uses quadratic joins, measured before the
        // editor translates the entire margin by its bleed on both axes.
        sheet.bleedPath = polygonsToPath(svgPathToPolylines(editor.bleed, { precise: true })
            .map(c => c.pts.map(q => pt(q.x - bleed, q.y - bleed))));
    } else if (native && bleed === 5) sheet.bleedPath = flipTopBleed(nativeBleed);
    if (native || editor) {
        // The drawing traces the 0.5 mm return over the left front score twice. Cut it once.
        const x=sideW+glue, y=sheet.overallSize.height-D;
        sheet.cutPath += ' M '+(x-.5)+' '+y+' L '+x+' '+y;
    }
    return sheet;
}
