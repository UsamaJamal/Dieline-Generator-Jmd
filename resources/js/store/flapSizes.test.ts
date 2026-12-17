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

    it.each([
        ['five-panel-folder', [300, 200, 50, 1.5], 'base', 'cornerFlap', 80],
        ['four-corner-tray', [305, 202, 61, 1.5], 'base', 'tab', 90],
        ['full-overlap', [434, 214, 282, 3], 'side-1', 'glue', 70],
        ['seal-end', [120, 80, 150, 0.4], 'side-1', 'roof', 70],
        ['auto-bottom', [100, 60, 140, 0.4], 'side-1', 'tuck', 25],
        ['popcorn', [64, 64, 106, 0.5], 'front', 'topFront', 90],
    ] as const)('keeps the artwork where it is on a %s', (style, [length, width, depth, thickness], wall, key, value) => {
        store().setSource({ kind: 'parametric', params: { ...params, style, length, width, depth, thickness, flapSizes: undefined } });
        store().loadDesign({ ...store().design, outside: [text('a', 150, 90)], inside: [text('b', 80, 90)] });
        // From the middle of the wall's lower edge.
        const place = (side: 'outside' | 'inside') => {
            const result = generateDieline(current());
            const b = bounds([result.panels.find((p) => p.id === wall)!.polygon]);
            const x = (b.minX + b.maxX) / 2;
            const { left, top } = store().design[side][0].props as { left: number; top: number };
            return [left - (side === 'outside' ? x : result.overallSize.width - x), top - b.maxY];
        };
        const before = { outside: place('outside'), inside: place('inside') };
        store().setFlapSize(key, value);
        expect(current().flapSizes).toEqual({ [key]: value });
        for (const side of ['outside', 'inside'] as const) place(side).forEach((v, i) => expect(v).toBeCloseTo(before[side][i], 2));
        store().resetFlapSizes();
        expect(current().flapSizes).toBeUndefined();
    });

    it.each(['lidTab', 'lidDepth', 'tab', 'partGap', 'lidCornerFlap'] as const)('keeps the artwork of a lid and of its base on their own part when %s changes', (key) => {
        store().setSource({ kind: 'parametric', params: { ...params, style: 'hex-lid-base', length: 61.6, width: 61.6, depth: 45.6, flapSizes: undefined } });
        // On the lid's top and on the base's floor.
        const art = (id: string) => [text(`${id}1`, 150, 140), text(`${id}2`, 140, 480)];
        store().loadDesign({ ...store().design, outside: art('a'), inside: art('b') });
        const places = () => {
            const result = generateDieline(current());
            return (['outside', 'inside'] as const).flatMap((side) =>
                ['lid-base', 'base'].flatMap((root, i) => {
                    const b = bounds([result.panels.find((p) => p.id === root)!.polygon]);
                    const x = (b.minX + b.maxX) / 2;
                    const { left, top } = store().design[side][i].props as { left: number; top: number };
                    return [left - (side === 'outside' ? x : result.overallSize.width - x), top - b.minY];
                }),
            );
        };
        const before = places();
        store().setFlapSize(key, { lidTab: 8, lidDepth: 30, tab: 8, partGap: 45, lidCornerFlap: 14 }[key]);
        places().forEach((v, i) => expect(v).toBeCloseTo(before[i], 2));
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
