import { beforeEach, describe, expect, it } from 'vitest';
import { bounds, generateDieline } from '../lib/dieline';
import type { BoxParams, CanvasObject, Design } from '../types/design';
import { useEditorStore } from './useEditorStore';

const params: BoxParams = { style: 'reverse-tuck', length: 120, width: 60, depth: 160, thickness: 0.5, unit: 'mm', construction: 'folding', flapSizes: { standard: true } };
const text = (id: string, left: number, top: number): CanvasObject => ({ id, type: 'text', props: { left, top } }) as unknown as CanvasObject;
const store = () => useEditorStore.getState();
const current = () => (store().design.source as { params: BoxParams }).params;

/** Where an object lies from the front panel's corner, as drawn on that side of the sheet. */
const onFront = (side: 'outside' | 'inside') => {
    const result = generateDieline(current());
    const b = bounds([result.panels.find((p) => p.id === 'front')!.polygon]);
    const x = side === 'outside' ? b.minX : result.overallSize.width - b.maxX;
    const { left, top } = store().design[side][0].props as { left: number; top: number };
    return [left - x, top - b.minY];
};

describe('setting flap sizes', () => {
    beforeEach(() => {
        store().loadDesign({ source: { kind: 'parametric', params }, outside: [text('a', 250, 90)], inside: [text('b', 80, 90)], faceColors: {}, material: 'white' } as Design);
    });

    it.each(['glue', 'tuck', 'dust'] as const)('keeps the artwork where it is on the box when the %s flap changes', (key) => {
        const before = { outside: onFront('outside'), inside: onFront('inside') };
        store().setFlapSize(key, key === 'dust' ? 55 : 30);
        expect(current().flapSizes).toEqual({ standard: true, [key]: key === 'dust' ? 55 : 30 });
        for (const side of ['outside', 'inside'] as const) onFront(side).forEach((v, i) => expect(v).toBeCloseTo(before[side][i], 2));
    });

    it('is one undo step, and resets', () => {
        store().setFlapSize('glue', 30);
        expect(store().design.outside[0].props.left).toBeCloseTo(264, 2);
        useEditorStore.temporal.getState().undo();
        expect(current().flapSizes).toEqual({ standard: true });
        expect(store().design.outside[0].props.left).toBe(250);
        store().setFlapSize('glue', 30);
        store().setFlapSize('bleed', 5);
        store().resetFlapSizes();
        expect(current().flapSizes).toEqual({ standard: true });
        expect(store().design.outside[0].props.left).toBeCloseTo(250, 2);
    });

    it('leaves an older design without flap sizes when reset', () => {
        const older = { ...params };
        delete older.flapSizes;
        store().setSource({ kind: 'parametric', params: older });
        store().setFlapSize('tuck', 18);
        expect(current().flapSizes).toEqual({ tuck: 18 });
        store().resetFlapSizes();
        expect('flapSizes' in current()).toBe(false);
    });
});
