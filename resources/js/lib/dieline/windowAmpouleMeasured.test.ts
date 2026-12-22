import {expect,it} from 'vitest';
import {generateDieline} from './index';
import {bounds} from './geometry';
import {svgPathToPolylines} from './svgPath';
import {buildFoldTree, panelMatrices} from '../three/foldTree';
import type {BoxParams} from '@/types/design';

const params=(gift:boolean,t:number):BoxParams=>({style:gift?'barbie-gift':'buttonhole-ampoule',unit:'mm',construction:'folding',
    length:gift?120:44,width:gift?60:39,depth:gift?180:60,thickness:t,flapSizes:{standard:true}});
// Signed-in Manufacture references, 21 December. In order: caliper, gift sheet
// height, left dust score start/end and y, ampoule height, left score start/y.
const cases=[
    [.2,329.4,136.1,195.6,74.9,140.2,57,49.7],
    [.26,329.2,136.15,195.415693,74.86,140.1,57,49.6],
    [.27,329.2,136.15,195.427289,74.87,140.1,57,49.6],
    [.32,329,136.2,195.36,74.82,140,57,49.5],
    [.33,329,136.2,195.244059,74.83,140,57,49.5],
    [.35,329,136.2,195.267157,74.85,140,57.732843,49.85],
    [.42,328.7,136.25,195.228707,74.77,139.85,57.905106,49.77],
    [.46,328.6,136.3,195.304041,74.76,139.8,57.985227,49.76],
    [.5,328.5,136.3,194.934669,74.75,139.75,58.065331,49.75],
    [.55,328.9,136.55,195.00359,75,139.95,57.99641,50],
    [1,328,137,194.136675,75,139.5,58.863325,50],
    [1.2,327.6,137.2,193.736059,75],
    [1.5,327,137.5,193.205013,75],
    [3,324,139,190.763932,74],
];
for(const [t,h,x,x2,y,ah,ax,ay] of cases){
    for(const gift of [true,false]){
        if(!gift&&!ah)continue;
        it((gift?'102630 ':'10201104 ')+t+' mm Manufacture sheet and relief',()=>{
            const sheet=generateDieline(params(gift,t));
            const cut=svgPathToPolylines(sheet.cutPath).map(l=>l.pts);
            const panel=(id:string)=>sheet.panels.find(p=>p.id===id)!;
            for(const b of [sheet.overallSize,bounds(cut)]){
                expect(b.width).toBeCloseTo((gift?375:178)+(t>=1?0:.5),3);
                expect(b.height).toBeCloseTo(gift?h:ah,3);
            }
            const dust=panel(gift?'top-dust-1':'top-dust-left').hinge!;
            expect(dust.a.x).toBeCloseTo(gift?x:ax,3);
            expect(dust.a.y).toBeCloseTo(gift?y:ay,3);
            expect(dust.b.x).toBeCloseTo(gift?x2:232-x,3);
            if(gift){
                const hole=bounds(panel('front').holes!);
                expect(hole.width).toBeCloseTo(90);
                expect(hole.height).toBeCloseTo(140);
                expect(hole.minY).toBeCloseTo((h-180)/2+20);
            }else{
                expect(panel('back').polygon).toContainEqual({x:118,y:Number((ay+9).toFixed(3))});
                expect(panel('bottom-lock').polygon).toContainEqual({x:125.5-t/2,y:Number((ah-11).toFixed(3))});
            }
            expect(sheet.bleed).toBe(t>=1?5:3);
            expect(sheet.creasePaths).toHaveLength(12);
            expect(sheet.cutPath+sheet.bleedPath).not.toMatch(/NaN|Infinity/);
            const roots=buildFoldTree(sheet.panels);
            for(const p of [0,.5,1]){
                const matrices=panelMatrices(roots,p);
                expect(matrices.size).toBe(13);
                for(const m of matrices.values())expect(m.elements.every(Number.isFinite)).toBe(true);
            }
        });
    }
}
