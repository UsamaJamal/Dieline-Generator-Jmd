import { beforeEach, describe, expect, it } from 'vitest';
import { generateDieline } from '../lib/dieline';
import type { BoxParams, BoxSource, CanvasObject } from '../types/design';
import { cloneWithNewIds, useEditorStore } from './useEditorStore';

const obj = (id: string, extra: Partial<CanvasObject> = {}): CanvasObject => ({
    id,
    type: 'shape',
    side: 'outside',
    props: { shape: 'rect', left: 10, top: 20, width: 5, height: 5 },
    ...extra,
});

const ids = () => useEditorStore.getState().design.outside.map((o) => o.id);
const store = () => useEditorStore.getState();

beforeEach(() => {
    const base = store().design;
    store().loadDesign(
        { ...base, outside: [obj('a'), obj('b'), obj('c'), obj('d')], inside: [], faceColors: {} },
        { id: null, name: '', baseline: null },
    );
});

describe('editor store objects', () => {
    it('adds patterns behind the artwork, each new one above the earlier patterns', () => {
        store().addObject('outside', obj('p1', { type: 'pattern' }), 'back');
        store().addObject('outside', obj('p2', { type: 'pattern' }), 'back');
        expect(ids()).toEqual(['p1', 'p2', 'a', 'b', 'c', 'd']);
        store().addObject('outside', obj('e'));
        expect(ids()).toEqual(['p1', 'p2', 'a', 'b', 'c', 'd', 'e']);
    });

    it('sets emboss / deboss through an object patch, as one undo step', () => {
        store().updateObjects('outside', [{ id: 'b', effect: 'emboss' }]);
        expect(store().design.outside.find((o) => o.id === 'b')?.effect).toBe('emboss');
        expect(store().design.outside.find((o) => o.id === 'b')?.props.left).toBe(10);
        useEditorStore.temporal.getState().undo();
        expect(store().design.outside.find((o) => o.id === 'b')?.effect).toBeUndefined();
    });

    it('reorders the z-order', () => {
        store().moveObjects('outside', ['b'], 'forward');
        expect(ids()).toEqual(['a', 'c', 'b', 'd']);
        store().moveObjects('outside', ['b'], 'front');
        expect(ids()).toEqual(['a', 'c', 'd', 'b']);
        store().moveObjects('outside', ['d', 'b'], 'back');
        expect(ids()).toEqual(['d', 'b', 'a', 'c']);
        store().moveObjects('outside', ['a', 'c'], 'backward');
        expect(ids()).toEqual(['d', 'a', 'c', 'b']);
    });

    it('replaces objects at the top-most one (grouping) and selects the result', () => {
        const group = obj('g', { type: 'group', props: { children: [obj('b'), obj('c')] } });
        store().replaceObjects('outside', ['b', 'c'], [group]);
        expect(ids()).toEqual(['a', 'g', 'd']);
        expect(store().selectedObjectIds).toEqual(['g']);

        // ungroup puts the children back where the group was
        store().replaceObjects('outside', ['g'], [obj('b'), obj('c')]);
        expect(ids()).toEqual(['a', 'b', 'c', 'd']);
    });

    it('duplicates and pastes with fresh ids (also inside groups) and an offset', () => {
        store().replaceObjects('outside', ['c', 'd'], [obj('g', { type: 'group', props: { left: 50, top: 50, children: [obj('c'), obj('d')] } })]);
        store().duplicateObjects('outside', ['g']);
        const copy = store().design.outside.at(-1)!;
        expect(copy.id).not.toBe('g');
        expect(copy.props.left).toBe(55);
        const childIds = (copy.props.children as CanvasObject[]).map((c) => c.id);
        expect(childIds).not.toContain('c');
        expect(new Set(childIds).size).toBe(2);

        store().copyObjects('outside', ['a']);
        store().pasteObjects('outside');
        store().pasteObjects('outside');
        const pasted = store().design.outside.slice(-2);
        expect(pasted.map((o) => o.props.left)).toEqual([15, 20]);
        expect(store().selectedObjectIds).toEqual([pasted[1].id]);
    });

    it('patches props and lock state as one undo step', () => {
        const temporal = useEditorStore.temporal.getState();
        store().updateObjects('outside', [
            { id: 'a', props: { left: 99 } },
            { id: 'b', locked: true },
        ]);
        expect(store().design.outside[0].props).toMatchObject({ left: 99, top: 20 });
        expect(store().design.outside[1].locked).toBe(true);
        expect(useEditorStore.temporal.getState().pastStates).toHaveLength(1);
        useEditorStore.temporal.getState().undo();
        expect(store().design.outside[0].props.left).toBe(10);
        expect(temporal).toBeDefined();
    });

    it('does not record undo steps for UI-only changes', () => {
        store().setActiveTab('text');
        store().setSelectedObjectIds(['a']);
        store().setFoldProgress(0.3);
        expect(useEditorStore.temporal.getState().pastStates).toHaveLength(0);
    });

    it('cloneWithNewIds leaves the original alone', () => {
        const original = obj('x', { type: 'group', props: { children: [obj('y')] } });
        const copy = cloneWithNewIds(original);
        expect(original.id).toBe('x');
        expect((original.props.children as CanvasObject[])[0].id).toBe('y');
        expect(copy.id).not.toBe('x');
    });

    it('gives another kind of box a material it can be made of, and only then', () => {
        const box = (style: BoxParams['style'], construction: BoxParams['construction'], thickness: number): BoxSource => ({
            kind: 'parametric',
            params: { style, construction, thickness, length: 100, width: 100, depth: 50, unit: 'mm' },
        });
        store().setSource(box('reverse-tuck', 'folding', 0.4));
        store().setMaterial('kraft');
        store().setSource(box('rsc', 'corrugated', 3));
        expect(store().design.material).toBe('corrugated-b');
        store().setSource(box('rigid-magnetic', 'rigid', 2));
        expect(store().design.material).toBe('wrap-paper');

        // Resizing the box, or opening a saved design, never changes the material.
        store().setMaterial('white');
        store().setSource(box('rigid-magnetic', 'rigid', 3));
        expect(store().design.material).toBe('white');
        store().loadDesign({ ...store().design, material: 'corrugated-b' }, { id: 1, name: 'Old', baseline: null });
        expect(store().design.material).toBe('corrugated-b');
    });

    it('sets and clears faceColors (transparent) per panel', () => {
        store().setFaceColor('base', '#63639d');
        expect(store().design.faceColors.base).toBe('#63639d');
        store().setFaceColor('base', null);
        expect(store().design.faceColors.base).toBeUndefined();
    });
});


it('undoes a corrugated-to-paperboard material and thickness change together', () => {
    const params: BoxParams = { style: 'mailer', construction: 'corrugated', unit: 'mm', length: 220, width: 160, depth: 70, thickness: 3 };
    store().loadDesign({ ...store().design, material: 'corrugated-b', source: { kind: 'parametric', params } }, { id: null, name: '', baseline: null });
    const previous = store().design;
    store().setMaterial('white-350g', 0.5);
    expect(store().design).toMatchObject({ material: 'white-350g', source: { params: { thickness: 0.5, construction: 'corrugated' } } });
    useEditorStore.temporal.getState().undo();
    expect(store().design).toEqual(previous);
    useEditorStore.temporal.getState().redo();
    expect(store().design).toMatchObject({ material: 'white-350g', source: { params: { thickness: 0.5 } } });
});

it.each(['cake-handle', 'tuck-end-handle'] as const)('%s keeps custom flute as picked until its thickness or a size is typed, as Pacdora does', (style) => {
    const params: BoxParams = { style, construction: 'folding', unit: 'mm', length: 150, width: 60, depth: 100, thickness: 0.5 };
    const now = () => (store().design.source as Extract<BoxSource, { kind: 'parametric' }>).params;
    store().loadDesign({ ...store().design, material: 'white-350g', source: { kind: 'parametric', params } }, { id: null, name: '', baseline: null });
    store().setMaterial('corrugated-custom', 1);
    expect(now().typedThickness).toBeUndefined();
    store().updateParams({ thickness: 0.9 });
    store().updateParams({ thickness: 1 });
    expect(now()).toMatchObject({ thickness: 1, typedThickness: true });
    // Picked again, it is the drawing of a fresh pick.
    store().setMaterial('corrugated-custom', 1);
    expect(now().typedThickness).toBeUndefined();
    store().updateParams({ thickness: 0.9 });
    store().updateParams({ length: 160 });
    expect(store().design.material).toBe('corrugated-n');
    expect(now().typedThickness).toBeUndefined();
});

it('Drawer 128020 distinguishes resizing Custom White from selecting it after a resize', () => {
    const params: BoxParams = {
        style: 'drawer', construction: 'folding', unit: 'mm', length: 341.6, width: 241.6,
        depth: 61, thickness: 0.7, drawer128020: true, measuredEditorStock: 'white-custom',
    };
    store().loadDesign({ ...store().design, material: 'white-custom', source: { kind: 'parametric', params } }, { id: null, name: '', baseline: null });
    store().updateParams({ depth: 62 });
    expect(store().design).toMatchObject({ material: 'art-200g', source: { params: { depth: 62, thickness: 0.2, measuredEditorStock: 'art-200g' } } });
    store().setMaterial('white-custom', 0.5);
    store().updateParams({ thickness: 0.6 });
    store().updateParams({ thickness: 0.7 });
    expect(store().design).toMatchObject({ material: 'white-custom', source: { params: { depth: 62, thickness: 0.7 } } });
    store().updateParams({ depth: 61 });
    expect(store().design.material).toBe('art-200g');
});

it('Drawer 128020 retains the measured bleed on paper after flute changes', () => {
    const params: BoxParams = {
        style: 'drawer', construction: 'folding', unit: 'mm', length: 341.6,
        width: 241.6, depth: 61, thickness: 0.27, drawer128020: true,
    };
    const current = () => {
        const source = store().design.source;
        if (source.kind !== 'parametric') throw new Error('parametric expected');
        return generateDieline(source.params);
    };
    store().loadDesign({ ...store().design, material: 'white-210g', source: { kind: 'parametric', params } }, { id: null, name: '', baseline: null });
    expect(current().bleed).toBe(3);
    store().setMaterial('corrugated-b', 3);
    store().setMaterial('white-210g', 0.27);
    expect(current().bleed).toBe(5);
    store().setMaterial('corrugated-n', 0.8);
    store().setMaterial('art-custom', 0.2);
    expect(current().bleed).toBe(5);
    store().setMaterial('white-210g', 0.27);
    expect(current().bleed).toBe(5);
    expect(current().overallSize).toMatchObject({ width: 1001.17, height: 767.2 });
});

it('Drawer 128020: a 0.8 mm corrugated pick carries its stock slug so bleed stays 5 mm', () => {
    const params: BoxParams = {
        style: 'drawer', construction: 'folding', unit: 'mm',
        length: 341.6, width: 241.6, depth: 61, thickness: 0.27, drawer128020: true,
    };
    store().loadDesign({ ...store().design, material: 'white-210g', source: { kind: 'parametric', params } }, { id: null, name: '', baseline: null });
    // Paper and corrugated overlap at 0.8 mm: without the slug in the
    // params the generator cannot tell N-flute from custom kraft and
    // drew/exported the 3 mm paper bleed for this pick.
    store().setMaterial('corrugated-n', 0.8);
    expect(store().design).toMatchObject({
        material: 'corrugated-n',
        source: { params: { thickness: 0.8, measuredEditorStock: 'corrugated-n' } },
    });
    const picked = store().design.source;
    if (picked.kind !== 'parametric') throw new Error('parametric expected');
    expect(generateDieline(picked.params).bleed).toBe(5);
    // A custom colour keeps the stock it was picked from.
    store().setMaterial('#aabbcc');
    expect(store().design).toMatchObject({
        material: '#aabbcc',
        source: { params: { thickness: 0.8, measuredEditorStock: 'corrugated-n' } },
    });
    // Custom kraft at the same 0.8 mm is paper: 3 mm bleed.
    store().setMaterial('kraft-custom', 0.8);
    const kraft = store().design.source;
    if (kraft.kind !== 'parametric') throw new Error('parametric expected');
    expect(kraft.params.measuredEditorStock).toBe('kraft-custom');
    expect(generateDieline(kraft.params).bleed).toBe(3);
    // A saved design from before the slug travelled in the params is
    // repaired on load from its material.
    store().loadDesign({ ...store().design, material: 'corrugated-custom', source: { kind: 'parametric', params: { ...params, thickness: 0.8 } } }, { id: null, name: '', baseline: null });
    expect(store().design).toMatchObject({ source: { params: { measuredEditorStock: 'corrugated-custom' } } });
});
