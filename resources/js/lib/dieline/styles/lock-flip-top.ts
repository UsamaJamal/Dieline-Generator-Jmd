import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, fillet, hinge, pacdoraLidPolygon, pacdoraTuckFlap, tuckShoulderSlits, UP } from './parts';

/** Round selected outer vertices while preserving the order of the polygon. */
function rounded(poly:Pt[], corners:Pt[], radius:number):Pt[] {
    let out=poly;
    for(const c of corners){
        const i=out.findIndex(q=>Math.abs(q.x-c.x)<1e-7&&Math.abs(q.y-c.y)<1e-7);
        if(i<0)continue;
        const start=(i+out.length-1)%out.length;
        out=fillet([...out.slice(start),...out.slice(0,start)],1,radius,8);
    }
    return out;
}

export function generateLockFlipTop(params:BoxParams):DielineResult {
    const {L,W,D,t}=dims(params),tuck=25,dust=25,flapSetback=2;
    // Pacdora 152020 (Manufacture mode), measured at 0.5/0.8/1.0/1.2/1.3/1.4/1.5/1.8/2.0/2.2/2.5/3.0 mm:
    // the base L×W, the rear wall and the front wall stay at D for every caliper; the lid is W − t;
    // the side walls stay at D below 1.5 mm and then lose max(1, t − 1) rounded down to 0.5 mm;
    // the glue flaps stay 16 mm up to 2 mm and then gain 2·(t − 2) rounded to 0.5 mm.
    // Pacdora only offers 0.5–3 mm for this box; above 3 mm the same rule is extrapolated.
    // See docs/pacdora-reverse-engineering/lock-flip-top-152020.md.
    const floorHalf=(v:number)=>Math.floor(v*2+1e-9)/2, roundHalf=(v:number)=>Math.round(v*2)/2;
    const sideShrink=t<1.5?0:Math.max(1,floorHalf(t-1));
    const glue=16+Math.max(0,roundHalf(2*(t-2)));
    const sideW=D-sideShrink;      // left/right side walls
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
