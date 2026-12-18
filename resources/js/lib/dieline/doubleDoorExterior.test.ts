import { describe, expect, it } from 'vitest';
import { bounds } from './geometry';
import { generateDieline } from './index';
import { buildAssembly } from '@/lib/three/assembly';
import type { BoxParams } from '@/types/design';

const params: BoxParams = { style:'rigid-book', length:123, width:103, depth:41.5, thickness:1.5, unit:'mm', construction:'rigid', options:{ doubleDoor:true } };
describe('Double Door exterior sheets', () => {
    it('cuts the centre of all three board sections and notches both sides', () => {
        const result = generateDieline(params);
        for (const id of ['centre','top','bottom']) expect(result.panels.find((p) => p.id === `double-door-exterior-${id}`)?.slits).toHaveLength(1);
        for (const id of ['left','right']) expect(result.panels.find((p) => p.id === `double-door-exterior-${id}`)?.polygon).toHaveLength(8);
    });
    it('gives the two exterior doors taller shaped flaps and double crease marks', () => {
        const result = generateDieline(params);
        const panel = (id:string) => result.panels.find((p) => p.id === id)!;
        const centre = bounds([panel('double-door-centre-top-turnin').polygon]);
        for (const side of ['left','right']) {
            const flap = panel(`double-door-${side}-top-turnin`);
            expect(bounds([flap.polygon]).height).toBeGreaterThan(centre.height);
            expect(flap.polygon).toHaveLength(5);
            expect(flap.creases).toHaveLength(2);
            expect(panel(`double-door-${side}-top-ear`)).toBeDefined();
        }
        expect(buildAssembly(params.style, result, 1, params.thickness).length).toBeGreaterThan(0);
    });
});
