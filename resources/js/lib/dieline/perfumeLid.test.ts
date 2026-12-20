import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { generateDieline, bounds } from './index';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import type { BoxParams } from '../../types/design';

const params: BoxParams = { style:'lid-base', length:240, width:200, depth:60, thickness:1.5, unit:'mm', construction:'folding', options:{perfumeLid:true} };

describe('perfume lid box', () => {
    it('cuts a round relief on each corner crease of both pieces, as Pacdora 16001002 at 1.5 mm', () => {
        const result=generateDieline(params);
        for(const part of ['base','lid']) {
            const floor=result.panels.find(p=>p.id===`${part}-floor`)!;
            const f=bounds([floor.polygon]);
            const wall=bounds([result.panels.find(p=>p.id===`${part}-left`)!.polygon]);
            for(const side of ['left','right']) for(const end of ['top','bottom']) {
                const panel=result.panels.find(p=>p.id===`${part}-${side}-${end}-corner`)!;
                const b=bounds([panel.polygon]);
                // Pacdora: the flap's straight edge stops 1.5 mm short of the crease, its relief arc ends on it.
                expect(side==='left'?f.minX-b.maxX:b.minX-f.maxX).toBeCloseTo(0);
                expect(panel.polygon.filter(q=>Math.abs(q.x-(side==='left'?f.minX-1.5:f.maxX+1.5))<1e-6).length).toBeGreaterThanOrEqual(2);
                expect(b.height).toBeCloseTo(wall.width);
                expect(panel.polygon.length).toBeGreaterThan(4);
            }
        }
        expect(result.bleed).toBe(5);
        const base=bounds(result.panels.filter(p=>p.part==='base').map(p=>p.polygon));
        const lid=bounds(result.panels.filter(p=>p.part==='lid').map(p=>p.polygon));
        expect(lid.minX-base.maxX).toBeCloseTo(15);
    });

    // Read from Pacdora 16001002 (240 × 200 × 60 mm, Manufacture dimensions) on 2026-12-20, one row
    // per caliper: [thickness, lid floor L, lid floor W, relief radius, base side-crease length,
    // lid sheet width, lid sheet height]. Named stocks and the custom thickness fields; see
    // docs/pacdora-reverse-engineering/perfume-box-with-lid-16001002.md.
    const pacdora:[number,number,number,number,number,number,number][]=[
        [0.2,240.7,200.9,1,200,361.1,321.3],[0.24,240.93,201.17,1,200,361.41,321.65],[0.26,240.97,201.23,1,199,361.49,321.75],
        [0.27,240.99,201.26,1,199,361.53,321.79],[0.33,241.26,201.59,1,199,361.92,322.25],[0.35,241.3,201.65,1,199,362,322.35],
        [0.42,241.59,202.01,1,199,362.43,322.85],[0.46,241.82,202.28,1,199,362.74,323.2],[0.5,241.9,202.4,1,199,362.9,323.4],
        [0.52,241.94,202.46,1.5,199,362.98,323.5],[0.55,242.15,202.7,1.5,199,363.25,323.8],[0.6,242.25,202.85,1.5,199,363.45,324.05],
        [0.7,242.75,203.45,1.5,199,364.15,324.85],[0.8,243.1,203.9,1.5,198,364.7,325.5],[1,243.5,204.5,1.5,198,365.5,326.5],
        [1.2,243.9,205.1,1.5,198,366.3,327.5],[1.3,244.1,205.4,1.5,198,366.7,328],[1.4,244.3,205.7,1.5,198,367.1,328.5],
        [1.5,246,207.5,1.5,198,369,330.5],[1.6,246.2,207.8,1.5,198,369.4,331],[1.8,246.6,208.4,2,198,370.2,332],
        [2,247,209,2,198,371,333],[2.2,247.4,209.6,2,198,371.8,334],[2.3,249.1,211.4,2.5,196,373.7,336],
        [2.4,249.3,211.7,2.5,196,374.1,336.5],[2.5,249.5,212,2.5,196,374.5,337],[2.8,250.1,212.9,3,196,375.7,338.5],
        [2.9,250.3,213.2,3,196,376.1,339],[3,252,215,3,196,378,341],
    ];
    const cutBox=(d:string)=>{const n=(d.match(/-?\d+\.?\d*(?:e-?\d+)?/g)??[]).map(Number);const xs=n.filter((_,k)=>k%2===0),ys=n.filter((_,k)=>k%2===1);return {w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};};
    it.each(pacdora)('matches Pacdora 16001002 at %s mm board', (t,lidL,lidW,notch,sideSpan,lidSheetW,lidSheetH) => {
        const r=generateDieline({...params,thickness:t});
        const b=(id:string)=>bounds([r.panels.find(p=>p.id===id)!.polygon]);
        // The tray never changes size: 240 × 200 floor, 60 mm walls, 360 × 320 sheet.
        expect(b('base-right').minX-b('base-left').maxX).toBeCloseTo(240,2);
        expect(b('base-bottom').minY-b('base-top').maxY).toBeCloseTo(200,2);
        const base=bounds(r.panels.filter(p=>p.part==='base').map(p=>p.polygon));
        expect(base.width).toBeCloseTo(360,2);
        expect(base.height).toBeCloseTo(320,2);
        expect(b('base-left').height).toBeCloseTo(sideSpan,1);
        // The corner flap's free edge is straight for 60 - notch, then the relief arc runs to the crease.
        const flap=r.panels.find(p=>p.id==='base-left-top-corner')!.polygon, fb=bounds([flap]);
        expect(fb.width).toBeCloseTo(60,2);
        expect(60-(Math.max(...flap.filter(q=>Math.abs(q.y-fb.minY)<1e-6).map(q=>q.x))-fb.minX)).toBeCloseTo(notch,2);
        // The lid: floor L + 2t + ease by W + 3t + ease, walls D + t.
        expect(Math.abs(b('lid-right').minX-b('lid-left').maxX-lidL)).toBeLessThan(0.011);
        expect(Math.abs(b('lid-bottom').minY-b('lid-top').maxY-lidW)).toBeLessThan(0.011);
        expect(b('lid-left').width).toBeCloseTo(60+t,2);
        expect(b('lid-top').height).toBeCloseTo(60+t,2);
        const lid=bounds(r.panels.filter(p=>p.part==='lid').map(p=>p.polygon));
        expect(Math.abs(lid.width-lidSheetW)).toBeLessThan(0.02);
        expect(Math.abs(lid.height-lidSheetH)).toBeLessThan(0.02);
        // The cut line itself: tray, 15 mm gap, lid, side by side.
        const cut=cutBox(r.cutPath);
        expect(Math.abs(cut.w-(375+lidSheetW))).toBeLessThan(0.02);
        expect(Math.abs(cut.h-lidSheetH)).toBeLessThan(0.02);
    });

    it('redraws the cut line when the board thickness changes', () => {
        const cut=(t:number)=>generateDieline({...params,thickness:t}).cutPath;
        expect(cut(0.5)).not.toBe(cut(1.5));
        expect(cut(1.4)).not.toBe(cut(1.5));
        expect(cut(3)).not.toBe(cut(1.5));
    });

    it('places the closed lid around the folded base', () => {
        const pieces=buildAssembly('lid-base',generateDieline(params),1,params.thickness);
        const world=(part:typeof pieces[number])=>foldedBounds(part.result.panels,part.fold,part.orientation).applyMatrix4(new Matrix4().makeTranslation(new Vector3(...part.position)));
        const base=world(pieces.find(p=>p.key==='base')!),lid=world(pieces.find(p=>p.key==='lid')!);
        expect(lid.min.x).toBeLessThan(base.min.x);
        expect(lid.max.x).toBeGreaterThan(base.max.x);
        expect(lid.min.z).toBeLessThan(base.min.z);
        expect(lid.max.z).toBeGreaterThan(base.max.z);
        expect(lid.max.y).toBeCloseTo(base.max.y+.05,2);
    });
});
