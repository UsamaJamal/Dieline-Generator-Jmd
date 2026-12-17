import { describe, expect, it } from 'vitest';
import { generateDieline } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { pizzaDetails, pizzaMarks } from './pizzaMeasurements';

const params: BoxParams = { style: 'hinged-lid-tray', length: 291, width: 267, depth: 47, thickness: 1.5, unit: 'mm', construction: 'folding' };
describe('pizza flap details', () => {
    it('uses the reference sizes and tracks changes in the box dimensions', () => {
        const d = pizzaDetails(params);
        expect(d.map((x) => x.value)).toEqual([107, 2, 48.5, 45.5, 7.5, 9, 48.5, 0.75, 1.5, 5]);
        expect(d.slice(0, 6).map((x) => x.children?.map((c) => c.value))).toEqual([[5], [53, 106, 2, 52], [44.75, 1.5], [20, 15], [7.5, 10], [97]]);
        expect(pizzaDetails({ ...params, width: 200 })[1].children?.[0].value).toBe(40);
    });
    it('shows a measurement for every dropdown value on both printed sides', () => {
        const result = generateDieline(params);
        const slotMark = pizzaMarks(result, params, 'outside', 'pizzaSlot', ['pizzaSlot']).find((mark) => mark.key === 'pizzaSW2')!;
        const sideHinge = result.panels.find((panel) => panel.id === 'left')!.hinge!;
        expect(slotMark.line!.a.x).toBeCloseTo(sideHinge.a.x);
        expect(slotMark.line!.b.x).toBeCloseTo(sideHinge.a.x);
        const innerMarks = pizzaMarks(result, params, 'outside', 'pizzaInner', ['pizzaInner']);
        const inner = innerMarks.find((mark) => mark.key === 'pizzaInner')!;
        const d2 = innerMarks.find((mark) => mark.key === 'pizzaD2')!;
        expect(inner.line!.a.x).toBeLessThan(d2.line!.a.x);
        expect(inner.at.x).toBeLessThan(d2.at.x);
        for (const [key, expected] of [['pizzaInner', 48.5], ['pizzaD2', 44.75]] as const) {
            const line = innerMarks.find((mark) => mark.key === key)!.line!;
            expect(Math.abs(line.b.y - line.a.y)).toBeCloseTo(expected);
        }
        for (const detail of pizzaDetails(params).filter((d) => d.children)) {
            for (const side of ['outside', 'inside'] as const) {
                const marks = pizzaMarks(result, params, side, detail.key, [detail.key]);
                const count = detail.children!.length + (detail.key === 'pizzaLocks' ? 0 : 1);
                expect(marks, detail.label).toHaveLength(count);
                expect(marks.every((m) => m.line || m.to)).toBe(true);
            }
        }
    });
});
