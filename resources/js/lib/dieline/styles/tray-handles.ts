import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle } from './options';
import { dims, hinge } from './parts';
import reference from '../reference/tray-handles.json';
import { interpolateReference, referencePath, type ReferenceEntity } from './reference-paths';

/** Tray with paired rounded covers and finger-hole handles. */
export function generateTrayHandles(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const l=Math.max(20,L), w=Math.max(10,W), d=Math.max(5,D), tab=l*22.4/90.6;
    const wing=l*113/90.6, handle=l*72/90.6, total=wing+handle, x=tab+d;
    const panels: Panel[] = [
        {id:'base',name:'Base',polygon:rect(x,0,l,w),foldAngle:0,side:'outside'},
        {id:'left',name:'Left wall',polygon:rect(tab,0,d,w),parentId:'base',hinge:hinge(pt(x,0),pt(x,w)),foldAngle:90,foldStage:[.1,.4],side:'outside'},
        {id:'right',name:'Right wall',polygon:rect(x+l,0,d,w),parentId:'base',hinge:hinge(pt(x+l,0),pt(x+l,w)),foldAngle:90,foldStage:[.1,.4],side:'outside'},
        {id:'left-tab',name:'Left locking flap',polygon:rect(0,0,tab,w),parentId:'left',hinge:hinge(pt(tab,0),pt(tab,w)),foldAngle:90,foldStage:[.4,.65],side:'outside'},
        {id:'right-tab',name:'Right locking flap',polygon:rect(x+l+d,0,tab,w),parentId:'right',hinge:hinge(pt(x+l+d,0),pt(x+l+d,w)),foldAngle:90,foldStage:[.4,.65],side:'outside'},
    ];
    const cap=(upper:boolean):Panel => {
        const y=upper?0:w, s=upper?-1:1;
        const points:Pt[]=[pt(x,y)];
        for(let i=0;i<=24;i++){ const t=i/24, a=Math.PI*(1-t); points.push(pt(x+l/2 + Math.cos(a)*l*.73, y+s*wing*Math.sin(Math.PI*t))); }
        points.push(pt(x+l,y));
        return {id:upper?'upper-cover':'lower-cover',name:upper?'Upper cover':'Lower cover',polygon:points,parentId:'base',hinge:hinge(pt(x,y),pt(x+l,y)),foldAngle:90,foldStage:[.45,.8],side:'outside'};
    };
    panels.push(cap(true),cap(false));
    for(const upper of [true,false]) {
        const side=upper?-1:1, cy=(upper?0:w)+side*(wing+handle/2), hy=(upper?0:w)+side*wing;
        panels.push({id:upper?'upper-handle':'lower-handle',name:upper?'Upper handle':'Lower handle',polygon:circle(x+l/2,cy,handle/2,48),holes:[circle(x+l/2,cy,handle*25/72,40)],parentId:upper?'upper-cover':'lower-cover',hinge:hinge(pt(x+l*.16,hy),pt(x+l*.84,hy)),foldAngle:90,foldStage:[.75,1],side:'outside'});
    }
    const result=buildDielineResult(panels,{bleed:3});
    const sourceX=[30,93,133.6,224.2,264.8,327.8], targetX=[0,tab,tab+d,tab+d+l,tab+2*d+l,2*tab+2*d+l];
    const sourceY=[63,135,248,308.6,421.6,493.6], targetY=[2*total+w,total+w+wing,total+w,total,total-wing,0];
    const map=(p:Pt)=>({x:interpolateReference(p.x,sourceX,targetX),y:interpolateReference(p.y,sourceY,targetY)});
    const entities=reference.entities as ReferenceEntity[];
    return {...result,cutPath:entities.filter(e=>e.layer==='cuts').map(e=>referencePath(e,map)).join(' '),creasePaths:entities.filter(e=>e.layer==='folds').map(e=>referencePath(e,map)),bleedPath:entities.filter(e=>e.layer==='bleeds').map(e=>referencePath(e,map)).join(' ')};
}
