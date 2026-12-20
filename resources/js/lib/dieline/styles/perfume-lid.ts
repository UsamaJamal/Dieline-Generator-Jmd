import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { place } from './sheetGrid';

/**
 * Pacdora "Perfume Box with Lid" (16001002), Manufacture dimensions. Every number below was read
 * from Pacdora's own dieline at 240 × 200 × 60 mm across 0.2–3 mm board
 * (docs/pacdora-reverse-engineering/perfume-box-with-lid-16001002.md). The rules depend on the
 * caliper only (named stocks and the custom thickness field give the same drawing) and are stepped,
 * not linear:
 *
 * - `notch`: radius of the round relief at each corner, centred on the floor/side-wall crease. The
 *   corner flap and the long wall each stop this far from that crease.
 * - `inset`: how far the side-wall crease ends sit inside the long-wall crease line.
 * - `ease`: the lid's extra clearance. Lid floor = L + 2t + ease by W + 3t + ease, lid walls D + t.
 */
export function perfumeLidRule(t:number):{notch:number;inset:number;ease:number} {
    const notch=t<=0.5?1:Math.max(1.5,Math.round(2*t)/2);
    const inset=t<0.25?0:t<0.75?0.5:t<2.25?1:2;
    // Pacdora floors the caliper to a 0.075 mm grid below 0.75 mm and to a 0.75 mm grid from there on,
    // and doubles it. On the fine grid a caliper exactly on a grid line counts as the step below
    // (0.6 mm draws 1.05, seven steps: the only such point measured); on the coarse grid it counts
    // as its own step (1.5 mm draws 3, 3 mm draws 6).
    const ease=t<0.75?0.15*Math.floor((t-1e-9)/0.075):1.5*Math.floor((t+1e-9)/0.75);
    return {notch,inset,ease};
}

function tray(part:'base'|'lid', L:number, W:number, H:number, notch:number, inset:number):Panel[] {
    const n=Math.min(notch,H/2,L/4,W/4), i=Math.min(inset,n);
    const root=`${part}-floor`;
    const add=(id:string, poly:Pt[], a:Pt, b:Pt, parent=root):Panel=>({id:`${part}-${id}`,name:`${part} ${id}`,part,polygon:poly,parentId:parent,hinge:hinge(a,b),foldAngle:90,side:'outside'});
    // The relief is a circle of radius n round (0, i - n): it passes through the side crease's end
    // (0, i) and meets the long-wall crease (y = 0) at x = ±xc.
    const cy=i-n, a0=Math.asin((n-i)/n), xc=n*Math.cos(a0);
    const sweep=(from:number,to:number,steps=8):Pt[]=>Array.from({length:steps+1},(_,k)=>{const a=from+(to-from)*k/steps;return pt(n*Math.cos(a),cy+n*Math.sin(a));});
    const arcFloor=sweep(Math.PI/2,a0);      // (0, i) → (xc, 0)
    const arcWall=sweep(a0,0);               // (xc, 0) → (n, i - n)
    const arcFlap=sweep(Math.PI,Math.PI/2);  // (-n, i - n) → (0, i)
    const mx=(poly:Pt[])=>poly.map(q=>pt(L-q.x,q.y));
    const my=(poly:Pt[])=>poly.map(q=>pt(q.x,W-q.y));
    const rev=(poly:Pt[])=>[...poly].reverse();

    const floor=[...arcFloor,...rev(mx(arcFloor)),...mx(my(arcFloor)),...rev(my(arcFloor))];
    const top=[pt(n,-H),pt(L-n,-H),...rev(mx(arcWall)),...arcWall];
    const flap=[pt(-H,i-H),pt(-n,i-H),...arcFlap,pt(-H,i)];
    const pieces:Panel[]=[{id:root,name:`${part} floor`,part,polygon:floor,foldAngle:0,side:'outside'},
        add('top',top,pt(xc,0),pt(L-xc,0)),add('bottom',rev(my(top)),pt(xc,W),pt(L-xc,W)),
        add('left',rect(-H,i,H,W-2*i),pt(0,i),pt(0,W-i)),add('right',rect(L,i,H,W-2*i),pt(L,i),pt(L,W-i))];
    for (const left of [true,false]) for (const upper of [true,false]) {
        let poly=flap;
        if (!upper) poly=rev(my(poly));
        if (!left) poly=rev(mx(poly));
        const y=upper?i:W-i, a=pt(left?-H:L,y), b=pt(left?0:L+H,y);
        const side=left?'left':'right';
        pieces.push(add(`${side}-${upper?'top':'bottom'}-corner`,poly,a,b,`${part}-${side}`));
    }
    return pieces;
}

export function generatePerfumeLid(params:BoxParams):DielineResult {
    const { L,W,D,t }=dims(params);
    const { notch,inset,ease }=perfumeLidRule(t);
    const fitL=2*t+ease,fitW=3*t+ease,lidH=D+t;
    const base=tray('base',L,W,D,notch,inset),lid=tray('lid',L+fitL,W+fitW,lidH,notch,inset);
    const bw=bounds(base.map(q=>q.polygon)).width,lw=bounds(lid.map(q=>q.polygon)).width;
    const panels=[...place(base,0,0),...place(lid,bw+15,0)];
    const labels=[{text:'Tray',x:0,y:-8,width:bw},{text:'Lid',x:bw+15,y:-8,width:lw}];
    return buildDielineResult(panels,{parts:['base','lid'],combinedSheet:true,sheetLabels:labels,bleed:5});
}
