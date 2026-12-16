import { describe, expect, it } from 'vitest';
import { flapMarks } from '../../components/editor/flapAnnotations';
import type { BoxParams, CanvasObject, Design } from '../../types/design';
import { useEditorStore } from '../../store/useEditorStore';
import { bounds, convertFlaps, flapFields, flapGroups, generateDieline } from './index';

const reference: BoxParams = { style: 'mailer', length: 300, width: 200, depth: 60, thickness: 1.5, unit: 'mm', construction: 'corrugated' };
const panelBounds = (p: BoxParams, id: string) => bounds([generateDieline(p).panels.find((panel) => panel.id === id)!.polygon]);

describe('mailer flap details', () => {
    it('shows the supplied reference values at 300 × 200 × 60 mm', () => {
        const f = flapFields(reference);
        expect([f.mailerCorner.value, f.mailerLockCount.value, f.mailerInner.value, f.mailerLidSide.value, f.mailerFront.value, f.bleed.value]).toEqual([81, 2, 63.5, 60.5, 52, 5]);
        expect([f.mailerSlotLength.value, f.mailerSlotPitch.value, f.mailerLidAngle.value, f.mailerLidRadius.value, f.mailerFrontRadius.value]).toEqual([40, 80, 20, 15, 13]);
        expect([f.mailerCornerSetback.value, f.mailerInnerSetback.value, f.mailerLidRelief.value, f.mailerSlotOffset.value, f.mailerFrontChamfer.value, f.mailerInnerBody.value]).toEqual([3, 1.5, 1.5, 2.5, 2.5, 59.75]);
        expect(generateDieline(reference).bleed).toBe(5);
        const marks = flapMarks(generateDieline(reference), reference, 'outside', null);
        expect(marks.map((m) => m.text)).toEqual(expect.arrayContaining(['81 mm', '63.5 mm', '59.75 mm', '60.5 mm', '52 mm', '40 mm', '80 mm', '20°', '15 mm', '13 mm', '1.5 mm', '3 mm']));
        expect(marks.every((m) => !m.reference)).toBe(true);
        expect(marks.filter((m) => m.key === 'mailerLidAngle').map((m) => m.text)).toEqual(['20°', '20°']);
        const fields = flapGroups(reference).flatMap((group) => group.more.map((field) => field.key));
        expect(fields).toEqual(expect.arrayContaining(['mailerCornerSetback', 'mailerCornerRadius', 'mailerSlotWidth', 'mailerSlotOffset', 'mailerTabDepth', 'mailerTabClearance', 'mailerInnerBody', 'mailerInnerSetback', 'mailerLidRelief', 'mailerFrontChamfer']));
    });

    it('connects the small detail controls to the cut and fold geometry', () => {
        const baseline = generateDieline(reference);
        const changed: BoxParams = { ...reference, flapSizes: { mailerCornerSetback: 4, mailerCornerRadius: 1.5, mailerInnerSetback: 2, mailerSlotWidth: 4, mailerTabDepth: 3, mailerTabClearance: 2, mailerLidRelief: 2, mailerLidAngle: 25, mailerFrontChamfer: 3 } };
        const result = generateDieline(changed);
        expect(result.cutPath).not.toBe(baseline.cutPath);
        expect(bounds([result.panels.find((p) => p.id === 'base')!.holes![0]]).width).toBeCloseTo(4, 2);
        const f = flapFields(changed);
        expect(f.mailerSlotOffset.value).toBe(2);
        expect(f.mailerInnerBody.value).toBeCloseTo(f.mailerInner.value - 3, 2);
        expect(flapMarks(result, changed, 'outside', null).filter((m) => m.key === 'mailerLidAngle').map((m) => m.text)).toEqual(['25°', '25°']);
        expect(result.panels.every((p) => p.polygon.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)))).toBe(true);
    });

    it('places the reference leaders at the features they measure and mirrors them on the inside', () => {
        const result = generateDieline(reference);
        const panel = (id: string) => result.panels.find((p) => p.id === id)!;
        const outside = flapMarks(result, reference, 'outside', null);
        const inside = flapMarks(result, reference, 'inside', null);
        const radiusIndex = outside.findIndex((mark) => mark.key === 'mailerFrontRadius');
        const radius = outside[radiusIndex];
        const frontEar = bounds([panel('lid-front-ear-left').polygon]);
        expect(radius.at.x).toBeLessThan(frontEar.minX);
        expect(radius.via).toBeDefined();
        expect(inside[radiusIndex].via!.x).toBeCloseTo(result.overallSize.width - radius.via!.x, 3);
        const base = bounds([panel('base').polygon]);
        const offset = outside.find((mark) => mark.key === 'mailerSlotOffset')!;
        expect(offset.to!.y).toBeCloseTo(base.minY, 3);
        const slot = bounds([panel('base').holes![0]]);
        const lengthMark = outside.find((mark) => mark.key === 'mailerSlotLength')!;
        const pitchMark = outside.find((mark) => mark.key === 'mailerSlotPitch')!;
        expect(lengthMark.at.x).toBeLessThan(slot.minX);
        expect(lengthMark.line!.a.x).toBeLessThan(slot.minX);
        expect(pitchMark.line!.a.x).toBeGreaterThan(slot.maxX);
    });

    it.each([
        ['mailerCornerSetback', 4], ['mailerCornerRadius', 1.5], ['mailerInnerSetback', 2],
        ['mailerSlotWidth', 4], ['mailerTabDepth', 3], ['mailerTabClearance', 2],
        ['mailerLidRelief', 2], ['mailerLidAngle', 25], ['mailerFrontChamfer', 3],
    ] as const)('updates the dieline when %s changes', (key, value) => {
        const original = generateDieline(reference);
        const changed = generateDieline({ ...reference, flapSizes: { [key]: value } });
        expect(changed.cutPath).not.toEqual(original.cutPath);
    });

    it('applies edits to the actual panels, holes, crease and bleed', () => {
        const edited: BoxParams = { ...reference, flapSizes: { mailerCorner: 70, mailerLockCount: 3, mailerSlotLength: 30, mailerSlotPitch: 50, mailerInner: 55, mailerLidSide: 45, mailerFront: 40, bleed: 7 } };
        const result = generateDieline(edited);
        expect(result.panels.find((p) => p.id === 'base')!.holes).toHaveLength(6);
        expect(panelBounds(edited, 'ear-front-left').width).toBeCloseTo(70, 1);
        expect(panelBounds(edited, 'side-left-inner').width).toBeCloseTo(55, 1);
        expect(panelBounds(edited, 'lid-dust-left').width).toBeCloseTo(45, 1);
        expect(panelBounds(edited, 'lid-front-ear-right').width).toBeCloseTo(40, 1);
        expect(result.bleed).toBe(7);
        const outside = flapMarks(result, edited, 'outside', null);
        const inside = flapMarks(result, edited, 'inside', null);
        expect(outside.map((m) => m.text)).toEqual(expect.arrayContaining(['70 mm', '55 mm', '45 mm', '40 mm', '30 mm', '50 mm']));
        expect(inside).toHaveLength(outside.length);
        outside.forEach((mark, i) => expect(inside[i].at.x).toBeCloseTo(result.overallSize.width - mark.at.x, 3));
        expect(flapMarks(result, edited, 'outside', 'bleed')[0].text).toBe('7 mm');
    });

    it('keeps tab counts and angles unchanged when converting units', () => {
        const mm = { mailerLockCount: 3, mailerLidAngle: 20, mailerCorner: 50.8 };
        expect(convertFlaps(mm, 'mm', 'in')).toEqual({ mailerLockCount: 3, mailerLidAngle: 20, mailerCorner: 2 });
    });

    it('keeps artwork fixed to the base while a flap changes the sheet origin', () => {
        const obj = { id: 'art', type: 'text', props: { left: 200, top: 250 } } as unknown as CanvasObject;
        const store = useEditorStore.getState();
        store.loadDesign({ source: { kind: 'parametric', params: reference }, outside: [obj], inside: [obj], faceColors: {}, material: 'white' } as Design);
        const before = panelBounds(reference, 'base');
        store.setFlapSize('mailerInner', 50);
        const state = useEditorStore.getState();
        const afterParams = state.design.source.kind === 'parametric' ? state.design.source.params : reference;
        const after = panelBounds(afterParams, 'base');
        expect(Number(state.design.outside[0].props.left) - 200).toBeCloseTo(after.minX - before.minX, 3);
        expect(Number(state.design.outside[0].props.top) - 250).toBeCloseTo(after.minY - before.minY, 3);
    });
});
