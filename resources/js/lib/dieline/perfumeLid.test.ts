import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { generateDieline, bounds } from './index';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import type { BoxParams } from '../../types/design';

const params: BoxParams = { style:'lid-base', length:240, width:200, depth:60, thickness:1.5, unit:'mm', construction:'folding', options:{perfumeLid:true} };

describe('perfume lid box', () => {
    it('keeps a one millimetre gap and rounded relief at each corner of both pieces', () => {
        const result=generateDieline(params);
        for(const part of ['base','lid']) {
            const floor=result.panels.find(p=>p.id===`${part}-floor`)!;
            const f=bounds([floor.polygon]);
            for(const side of ['left','right']) for(const end of ['top','bottom']) {
                const panel=result.panels.find(p=>p.id===`${part}-${side}-${end}-corner`)!;
                const b=bounds([panel.polygon]);
                expect(side==='left'?f.minX-b.maxX:b.minX-f.maxX).toBeCloseTo(1);
                expect(panel.polygon.length).toBeGreaterThan(4);
            }
        }
        expect(result.bleed).toBe(5);
        const base=bounds(result.panels.filter(p=>p.part==='base').map(p=>p.polygon));
        const lid=bounds(result.panels.filter(p=>p.part==='lid').map(p=>p.polygon));
        expect(lid.minX-base.maxX).toBeCloseTo(15);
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
