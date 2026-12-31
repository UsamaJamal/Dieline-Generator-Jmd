import { beforeEach, describe, expect, it } from 'vitest';
import { bounds, generateDieline } from '../lib/dieline';
import { drawingForMaterial } from '../lib/dieline/catalogueMeasurements';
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

/** Pacdora's own order of steps, each with the bleed it drew (30 December 2026). A number is typed in Details, a name is a stock picked. */
describe('the bleed after another stock is picked, as Pacdora draws it', () => {
    const box = (style: string, length: number, width: number, depth: number, thickness: number) => ({ style, length, width, depth, thickness, unit: 'mm', construction: 'folding' }) as BoxParams;
    it.each([
        ['181230', box('gusseted-polygon-tube', 60, 60, 200, 0.5), 'white-350g', 3,
            [[2, 3], ['corrugated-n', 5], ['white-350g', 5], [4, 4], ['corrugated-n', 5], [2, 5], ['white-350g', 5], [2, 3]]],
        ['181230, nothing typed', box('gusseted-polygon-tube', 60, 60, 200, 0.5), 'white-350g', 3, [['corrugated-n', 5], ['white-custom', 5], ['art-200g', 5]]],
        ['10201801', box('ampoule-lock-top', 100, 31, 60, 0.5), 'white-350g', 3, [['corrugated-n', 5], ['white-350g', 5], [2, 3], [7, 7], ['corrugated-b', 7]]],
        ['150440', box('flip-top-fixed', 333, 101, 41, 1.5), 'corrugated-e', 5, [['white-350g', 5], [3, 3], ['corrugated-e', 5], ['white-350g', 5], [2, 3]]],
        ['128024', box('gift-sleeve-128024', 200.6, 110.6, 50.6, 0.5), 'white-350g', 3, [['corrugated-n', 5], ['white-350g', 5], [2, 3]]],
        ['203010', box('lock-end', 322, 204, 102, 0.5), 'white-350g', 5, [[3, 3], ['corrugated-e', 5], ['white-350g', 5], [3, 3], ['corrugated-bc', 5]]],
        ['184130', box('rotating-gift', 100.6, 60.6, 21.1, 0.5), 'white-350g', 3, [['corrugated-n', 5], ['corrugated-e', 5], ['corrugated-b', 5], ['white-350g', 5]]],
    ] as [string, BoxParams, Design['material'], number, [number | string, number][]][])('%s', (_name, params, material, first, steps) => {
        store().loadDesign({ source: { kind: 'parametric', params }, outside: [], inside: [], faceColors: {}, material } as unknown as Design);
        const drawn = () => generateDieline(drawingForMaterial(current(), store().design.material)).bleed, board: Record<string, number> = { 'corrugated-n': 1, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-bc': 7, 'white-350g': 0.5, 'art-200g': 0.2 };
        expect(drawn()).toBe(first);
        for (const [step, bleed] of steps) {
            if (typeof step === 'number') store().setFlapSize('bleed', step); else store().setMaterial(step as Design['material'], board[step]);
            expect(drawn(), `${step}`).toBe(bleed);
        }
        // The last step of the ten: another length changes nothing.
        store().updateParams({ length: 61, width: 61 });
        expect(drawn()).toBe(steps.at(-1)![1]);
    });

    it('keeps it where a size edit changes the stock (10201801: 100 x 31 to 29 x 60, B-flute to 350g white)', () => {
        for (const [typed, bleed] of [[7, 7], [undefined, 5]] as const) {
            store().loadDesign({ source: { kind: 'parametric', params: box('ampoule-lock-top', 100, 31, 60, 3) }, outside: [], inside: [], faceColors: {}, material: 'corrugated-b' } as unknown as Design);
            if (typed) store().setFlapSize('bleed', typed);
            store().updateParams({ width: 29 });
            expect(store().design.material).toBe('white-350g');
            expect(generateDieline(drawingForMaterial(current(), 'white-350g')).bleed).toBe(bleed);
        }
    });

    it('keeps it where a size edit changes the stock (150440: 333 x 50 to 333 x 49, B-flute to 350g white)', () => {
        store().loadDesign({ source: { kind: 'parametric', params: box('flip-top-fixed', 333, 50, 41, 3) }, outside: [], inside: [], faceColors: {}, material: 'corrugated-b' } as unknown as Design);
        store().updateParams({ width: 49 });
        expect(store().design.material).toBe('white-350g');
        const drawn = generateDieline(drawingForMaterial(current(), 'white-350g'));
        expect([drawn.bleed, drawn.overallSize.width, drawn.overallSize.height]).toEqual([5, 827, 220.5]);
    });

    it('keeps a typed 8 where a size edit changes the stock (203010, B-flute to E-flute at 121 x 101 x 33)', () => {
        store().loadDesign({ source: { kind: 'parametric', params: box('lock-end', 322, 204, 102, 3) }, outside: [], inside: [], faceColors: {}, material: 'corrugated-b' } as unknown as Design);
        store().setFlapSize('bleed', 8);
        const drawn = () => generateDieline(drawingForMaterial(current(), store().design.material)).bleed;
        for (const next of [{ length: 121 }, { width: 101 }, { depth: 33 }]) {
            store().updateParams(next);
            expect(drawn(), JSON.stringify(next)).toBe(8);
        }
        expect(store().design.material).toBe('corrugated-e');
    });

    it('156000: the page\'s steps, typed in inches: 5 to 10 on E-flute, 3 to 10 on white (31 December 2026)', () => {
        const mailer = { ...box('fefco-0471', 6.4961, 4.0157, 3.2874, 0.0591), unit: 'in' } as BoxParams;
        store().loadDesign({ source: { kind: 'parametric', params: mailer }, outside: [], inside: [], faceColors: {}, material: 'corrugated-e' } as unknown as Design);
        const drawn = () => generateDieline(drawingForMaterial(current(), store().design.material)).bleed;
        expect(drawn()).toBeCloseTo(5, 6);
        const steps: [number | string, number][] = [[0.04, 5], [1, 10], [0, 5], ['white-350g', 5], [0.04, 3], [1, 10], [0, 3], ['corrugated-e', 5]];
        for (const [step, bleed] of steps) {
            if (typeof step === 'number') store().setFlapSize('bleed', step); else store().setMaterial(step as Design['material'], step === 'white-350g' ? 0.5 : 1.5);
            expect(drawn(), `${step}`).toBeCloseTo(bleed, 6);
        }
    });

    it('156260: the page\'s steps, typed in mm: 5 to 10 on E-flute, 3 to 10 on white (31 December 2026)', () => {
        store().loadDesign({ source: { kind: 'parametric', params: box('flip-top-folio', 211, 302, 62, 1.5) }, outside: [], inside: [], faceColors: {}, material: 'corrugated-e' } as unknown as Design);
        const drawn = () => generateDieline(drawingForMaterial(current(), store().design.material)).bleed;
        const steps: [number | string, number][] = [[1, 5], [20, 10], [0, 5], [8, 8], [9, 9], [6.5, 6.5], [7, 7], ['white-350g', 7], [1, 3], [20, 10], [0, 3], [4, 4]];
        expect(drawn()).toBe(5);
        for (const [step, bleed] of steps) {
            if (typeof step === 'number') store().setFlapSize('bleed', step); else store().setMaterial(step as Design['material'], 0.5);
            expect(drawn(), `${step}`).toBeCloseTo(bleed, 6);
        }
    });

    it('156000: a design saved with less opens as it was saved, and stays so until a bleed is typed', () => {
        const params = { ...box('fefco-0471', 165, 102, 83.5, 1.5), flapSizes: { bleed: 1 } } as BoxParams;
        store().loadDesign({ source: { kind: 'parametric', params }, outside: [], inside: [], faceColors: {}, material: 'corrugated-e' } as unknown as Design);
        const drawn = () => generateDieline(drawingForMaterial(current(), store().design.material)).bleed;
        expect(drawn()).toBe(1);
        store().updateParams({ length: 200 });
        expect(drawn()).toBe(1);
        store().setFlapSize('bleed', 2);
        expect(drawn()).toBe(5);
    });

    it('leaves a box alone on which it was not read', () => {
        const mailer = box('six-grid', 304, 204, 130, 0.5);
        store().loadDesign({ source: { kind: 'parametric', params: mailer }, outside: [], inside: [], faceColors: {}, material: 'white-350g' } as unknown as Design);
        for (const [stock, mm] of [['corrugated-e', 1.5], ['white-350g', 0.5]] as const) store().setMaterial(stock, mm);
        expect(current().flapSizes).toEqual(mailer.flapSizes);
    });
});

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
