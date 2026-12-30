import { describe, expect, it } from 'vitest';
import { generateDieline } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { drawerDetails, drawerMarks } from './drawerMeasurements';
const params: BoxParams = { style: 'drawer', length: 250, width: 179, depth: 44, thickness: 0.5, unit: 'mm', construction: 'folding' };
describe('drawer measurements', () => {
    it('reports the current geometry and does not invent unavailable reference features', () => {
        const details = drawerDetails(params);
        expect(details.map((d) => d.value)).toEqual([15, 41, 252, 13, 0.5, 20, 5]);
        expect(details[2].children?.map((d) => d.value)).toEqual([181, 46]);
        expect(details[0].children?.map((d) => d.value)).toEqual([20, 0.3, 0.3]);
        expect(details[1].children?.map((d) => d.value)).toEqual([1, 10, 1.3, 11, 0.5, 9, 5, 2.5, 10]);
        expect(details[1].children?.every((d) => d.reference)).toBe(true);
        expect(details[3].children?.[0].value).toBe(15);
        expect(details[4].reference).toBe(true);
    });
    it('matches the 9 mm body flap at the requested reference dimensions', () => {
        const reference = { ...params, length: 85, width: 40.6, depth: 20.6 };
        const result = generateDieline(reference);
        const details = drawerDetails(reference);
        expect(details.map((d) => d.value)).toEqual([9, 19, 87, 13, 0.5, 20, 5]);
        expect(details[2].children?.map((d) => d.value)).toEqual([42.6, 22.6]);
        const corner = drawerMarks(result, reference, 'outside', 'drawerCorner', ['drawerCorner'])[0];
        expect(Math.hypot(corner.line!.b.x - corner.line!.a.x, corner.line!.b.y - corner.line!.a.y)).toBeCloseTo(19, 0);
        const mark = drawerMarks(result, reference, 'outside', 'drawerBody', ['drawerBody'])[0];
        expect(mark.text).toBe('9');
        expect(mark.line!.b.x - mark.line!.a.x).toBeCloseTo(9);
    });
    it('draws the sleeve and gap measurements on the combined sheet', () => {
        const result = generateDieline(params);
        const body = drawerMarks(result, params, 'outside', 'drawerBody', ['drawerBody']);
        expect(body.map((m) => m.text)).toEqual(['15', '20', '0.3', '0.3']);
        expect(body.slice(1).every((m) => m.to)).toBe(true);
        const corners = drawerMarks(result, params, 'outside', 'drawerCorner', ['drawerCorner']);
        expect(corners.map((m) => m.key)).toEqual(['drawerCorner', 'drawerXR', 'drawerX2', 'drawerOF1', 'drawerD2', 'drawerR', 'drawerL1', 'drawerW1', 'drawerS', 'drawerT']);
        expect(corners.slice(1).every((m) => m.to)).toBe(true);
        const mirrored = drawerMarks(result, params, 'inside', 'drawerCorner', ['drawerCorner']);
        expect(mirrored[1].to!.x).toBeCloseTo(result.overallSize.width - corners[1].to!.x);
        const sleeve = drawerMarks(result, params, 'outside', 'drawerSleeve', ['drawerSleeve']);
        expect(sleeve.map((m) => m.text)).toEqual(['252', '181', '46']);
        const glue = drawerMarks(result, params, 'outside', 'drawerGlue', ['drawerGlue']);
        expect(glue.map((mark) => mark.text)).toEqual(['13', '15']);
        expect(glue[1].to).toBeDefined();
        const fold = drawerMarks(result, params, 'outside', 'drawerFold', [])[0];
        const wall = result.panels.find((panel) => panel.id === 'drawer-right')!;
        expect(fold.text).toBe('0.5');
        expect(fold.to!.x).toBeCloseTo(Math.max(...wall.polygon.map((point) => point.x)));
        expect(fold.to!.y).toBeCloseTo(result.panels.find((panel) => panel.id === 'drawer-base')!.polygon[0].y);
        const gap = drawerMarks(result, params, 'outside', 'drawerGap', [])[0];
        expect(gap.line!.b.x - gap.line!.a.x).toBeCloseTo(20);
    });
    it('sliding surprise 12802001 flap details: G12 GG16 L5=83 cushion20 spacing10 bleed5', () => {
        const sliding: BoxParams = { style: 'drawer', length: 240, width: 166, depth: 30, thickness: 0.5, unit: 'mm', construction: 'folding', options: { slidingSurprise: true } };
        const details = drawerDetails(sliding);
        const flat = details.flatMap((d) => [d, ...(d.children ?? [])]);
        const byLabel = Object.fromEntries(flat.map((d) => [d.label, d.value]));
        expect(byLabel).toMatchObject({ G: 12, GG: 16, L5: 83, Cushion: 20, 'Tray-to-sleeve spacing': 10, Bleed: 5 });
        // Details bleed reads 5, geometry bleed stays the DXF's 3.
        expect(generateDieline(sliding).bleed).toBe(3);
        const marks = drawerMarks(generateDieline(sliding), sliding, 'outside', 'drawerBody', ['drawerBody']);
        expect(marks.map((m) => m.text)).toEqual(['12', '12', '20', '83']);
        const gap = drawerMarks(generateDieline(sliding), sliding, 'outside', 'drawerGap', [])[0];
        expect(gap.line!.b.x - gap.line!.a.x).toBeCloseTo(10);
    });
});
