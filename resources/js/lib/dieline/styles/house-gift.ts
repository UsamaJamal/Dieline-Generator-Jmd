import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import reference from '../reference/house-gift.json';
import { interpolateReference, referencePath, type ReferenceEntity } from './reference-paths';
import { svgPathToPolylines } from '../svgPath';

/** Four-wall house carton with a gabled roof and locking base. */
export function generateHouseGift(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const l=Math.max(20,L), w=Math.max(20,W), h=Math.max(15,D), glue=Math.min(19,w*.2);
    const roof=w*94/125, bottom=w*124.5/125;
    const x=[0,l,l+w,2*l+w,2*l+2*w];
    const panels:Panel[]=[];
    const ids=['back','side-1','front','side-2'];
    for(let i=0;i<4;i++) {
        const id=ids[i], parent=i ? ids[i-1] : undefined;
        panels.push({id,name:id,polygon:rect(x[i],0,x[i+1]-x[i],h),side:'outside',foldAngle:parent?90:0,
            ...(parent?{parentId:parent,hinge:hinge(pt(x[i],0),pt(x[i],h)),foldStage:[0,.4] as [number,number]}:{})});
    }
    // The window and heart cuts in the DXF are closed loops inside the walls.
    // Give those same loops to the foldable panels so they remain holes in 3D.
    const sourceWalls=[49,189,314,454,578.5];
    const entities=reference.entities as ReferenceEntity[];
    for (let i=0;i<4;i++) {
        const from=sourceWalls[i], to=sourceWalls[i+1];
        const inside=(p:Pt)=>p.x>from+0.01 && p.x<to-0.01 && p.y>188.26 && p.y<293.24;
        const mapWall=(p:Pt)=>({x:x[i]+(p.x-from)*(x[i+1]-x[i])/(to-from),y:(293.25-p.y)*h/105});
        const pieces=entities.filter((e)=>e.layer==='cuts' && (e.vertices?.length ? e.vertices.every(inside) : e.center ? inside(e.center) : false))
            .flatMap((e)=>svgPathToPolylines(referencePath(e,mapWall)).map((p)=>[...p.pts])).filter((p)=>p.length>1);
        const close=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y)<.03;
        const holes:Pt[][]=[];
        while(pieces.length) {
            const loop=pieces.shift()!;
            while(pieces.length && !close(loop[0],loop[loop.length-1])) {
                const end=loop[loop.length-1], n=pieces.findIndex((p)=>close(p[0],end)||close(p[p.length-1],end));
                if(n<0) break;
                const next=pieces.splice(n,1)[0]; if(!close(next[0],end)) next.reverse(); loop.push(...next.slice(1));
            }
            if(loop.length>3 && close(loop[0],loop[loop.length-1])) holes.push(loop.slice(0,-1));
        }
        if(holes.length) panels.find((p)=>p.id===ids[i])!.holes=holes;
    }
    panels.push({id:'glue',name:'Glue flap',polygon:[pt(0,0),pt(-glue,h*.05),pt(-glue,h*.85),pt(0,h)],parentId:'back',hinge:hinge(pt(0,0),pt(0,h)),foldAngle:90,foldStage:[0,.35],side:'inside'});
    for(let i=0;i<4;i++) {
        const a=x[i], b=x[i+1], side=i%2===1;
        const roofShape:Pt[]=side?[pt(a,0),pt((a+b)/2,-roof),pt(b,0)]:rect(a,-roof,b-a,roof);
        panels.push({id:`roof-${i}`,name:side?'Gable end':'Roof',polygon:roofShape,parentId:ids[i],hinge:hinge(pt(a,0),pt(b,0)),foldAngle:side?0:60,foldStage:[.65,.95],side:'outside'});
        const depth=i===2?bottom:bottom*.5;
        panels.push({id:`bottom-${i}`,name:'Bottom flap',polygon:[pt(a,h),pt(a+(b-a)*.04,h+depth),pt(b-(b-a)*.04,h+depth),pt(b,h)],parentId:ids[i],hinge:hinge(pt(a,h),pt(b,h)),foldAngle:90,foldStage:[.4,.7],side:'outside'});
    }
    const result=buildDielineResult(panels,{bleed:3});
    const srcX=[30,49,189,314,454,578.5], dstX=[0,glue,glue+l,glue+l+w,glue+2*l+w,glue+2*l+2*w];
    const srcY=[63.75,125.75,188.25,293.25,387.25], dstY=[roof+h+bottom,roof+h+w/2,roof+h,roof,0];
    const map=(p:Pt)=>({x:interpolateReference(p.x,srcX,dstX),y:interpolateReference(p.y,srcY,dstY)});
    return {...result,cutPath:entities.filter(e=>e.layer==='cuts').map(e=>referencePath(e,map)).join(' '),creasePaths:entities.filter(e=>e.layer==='folds').map(e=>referencePath(e,map)),bleedPath:entities.filter(e=>e.layer==='bleeds').map(e=>referencePath(e,map)).join(' ')};
}
