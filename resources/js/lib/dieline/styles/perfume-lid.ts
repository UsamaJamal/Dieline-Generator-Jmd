import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, fillet, hinge } from './parts';
import { place } from './sheetGrid';

function tray(part:'base'|'lid', L:number, W:number, H:number, thickness:number):Panel[] {
    const root=`${part}-floor`;
    const add=(id:string, poly:Pt[], a:Pt, b:Pt, parent=root):Panel=>({id:`${part}-${id}`,name:`${part} ${id}`,part,polygon:poly,parentId:parent,hinge:hinge(a,b),foldAngle:90,side:'outside'});
    const pieces:Panel[]=[{id:root,name:`${part} floor`,part,polygon:rect(0,0,L,W),foldAngle:0,side:'outside'},
        add('top',rect(0,-H,L,H),pt(0,0),pt(L,0)),add('bottom',rect(0,W,L,H),pt(0,W),pt(L,W)),
        add('left',rect(-H,0,H,W),pt(0,0),pt(0,W)),add('right',rect(L,0,H,W),pt(L,0),pt(L,W))];
    const offset=Math.min(1,H/6), radius=Math.min(thickness,(H-offset)/4,H/4);
    for (const [name,parent] of [['left',`${part}-left`],['right',`${part}-right`]] as const) {
        const left=name==='left', x=left?-H:L+offset, width=H-offset;
        for (const top of [true,false]) {
            const y=top?-H:W, crease=top?0:W;
            const raw=rect(x,y,width,H), index=top?(left?2:3):(left?1:0), start=(index+3)%4;
            const rotated=[...raw.slice(start),...raw.slice(0,start)];
            const poly=fillet(rotated,1,radius,8);
            const a=pt(left?x:x+radius,crease), b=pt(left?x+width-radius:x+width,crease);
            pieces.push(add(`${name}-${top?'top':'bottom'}-corner`,poly,a,b,parent));
        }
    }
    return pieces;
}

export function generatePerfumeLid(params:BoxParams):DielineResult {
    const { L,W,D,t }=dims(params);
    const fitL=4*t,fitW=5*t,lidH=D+t;
    const base=tray('base',L,W,D,t),lid=tray('lid',L+fitL,W+fitW,lidH,t);
    const bw=bounds(base.map(q=>q.polygon)).width,lw=bounds(lid.map(q=>q.polygon)).width;
    const panels=[...place(base,0,0),...place(lid,bw+15,0)];
    const labels=[{text:'Tray',x:0,y:-8,width:bw},{text:'Lid',x:bw+15,y:-8,width:lw}];
    return buildDielineResult(panels,{parts:['base','lid'],combinedSheet:true,sheetLabels:labels,bleed:5});
}
