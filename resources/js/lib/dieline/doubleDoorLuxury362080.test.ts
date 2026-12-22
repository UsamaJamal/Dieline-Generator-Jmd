import { expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBoxModels } from '@/components/boxes/useBoxModels';
import { matchProduct } from '@/components/editor/products';
import type { ProductItem } from '@/components/editor/types';
import catalogue from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams, Design } from '@/types/design';
import { useEditorStore } from '@/store/useEditorStore';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { catalogueMeasurement } from './catalogueMeasurements';
import { doubleDoorManufactureAllowance, extractPart, generateDieline, newBoxParams, withBoard } from './index';

// 5a6a935 introduced docs/double-door-luxury-reference.md and the original
// double-door-luxury-box seed together. 7440d3d supplied the second 362080 route.
const alias = 'double-door-luxury-box';
const canonical = 'double-door-open-luxury-box';
const legacy = added[alias] as BoxParams;
const original = catalogue.products[canonical] as BoxParams;

it('keeps the selected card after a board change and builds both 362080 thumbnails from their editor presets', () => {
    const product = (id: number, slug: string, params: BoxParams): ProductItem => ({
        id, slug, name: slug, style: params.style, construction: 'rigid', default_params: params, glb_url: null, thumbnail: null,
    });
    const cards = [product(1, canonical, original), product(2, alias, legacy)];
    function CheckModels() {
        const { models } = useBoxModels(cards, cards);
        const thumbnails = cards.map(card => {
            const model = models.get(card.id)!;
            const params = newBoxParams(catalogueMeasurement(card.default_params, card.slug)!.params);
            expect(model.params).toEqual(params);
            expect(model.params.doubleDoorAlias).toBe(card.slug === alias ? true : undefined);
            expect(model.look.fold).toBe(.6);
            const edited = { ...params, ...withBoard(params, 2.5) };
            expect(matchProduct(cards, edited)).toBe(card);
            expect(matchProduct(cards, JSON.parse(JSON.stringify(edited)))).toBe(card);
            return model.result;
        });
        expect(thumbnails[0].parts).toHaveLength(7);
        expect(thumbnails[0].cutPath).toEqual(thumbnails[1].cutPath);
        return null;
    }
    renderToStaticMarkup(createElement(CheckModels));
    expect(matchProduct(cards, legacy)).toBe(cards[1]);
});

it('keeps the original book and its panel IDs when reopening a saved or shared design', () => {
    const saved: Design = { ...useEditorStore.getState().design, source: { kind: 'parametric', params: legacy } };
    const before = JSON.stringify(saved);
    const selected = catalogueMeasurement(legacy, alias)!;
    expect(selected.material).toBe('wrap-paper');
    expect(selected.params.style).toBe('rigid-double-door-open');
    expect(selected.params.rigidCoreProfile).toBe(362080);
    expect(selected.params.options?.doubleDoor).toBeUndefined();
    const store = useEditorStore.getState();
    try {
        store.setSource({ kind: 'parametric', params: newBoxParams(selected.params) });
        store.setMaterial(selected.material, selected.params.thickness);
        expect(useEditorStore.getState().design.source).toMatchObject({ params: selected.params });
        for (const id of [42, null]) {
            store.loadDesign(JSON.parse(before), { id });
            const source = useEditorStore.getState().design.source;
            expect(source).toEqual(saved.source);
            if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
            const old = generateDieline(source.params);
            expect(old.panels.some(p => p.id === 'double-door-interior-floor')).toBe(true);
            expect(old.parts).toContain('sleeve-a');
        }
    } finally {
        store.loadDesign(store.design, store.designMeta);
    }
    expect(JSON.stringify(saved)).toBe(before);
});

it('does not reclassify a book, a modified product preset or a different route', () => {
    expect(catalogueMeasurement(legacy, 'rigid-book')).toBeUndefined();
    const changes: Partial<BoxParams>[] = [
        { options: undefined }, { options: { doubleDoor: true, window: true } }, { length: 124 },
        { rigid: { boardThickness: 1.5, turnIn: 16 } }, { flapSizes: { bleed: 4 } },
    ];
    for (const change of changes) expect(catalogueMeasurement({ ...legacy, ...change }, alias)).toBeUndefined();
});

it.each([1.5, 2, 2.5, 3])('both 362080 routes hold the Manufacture size and move the same two leaves at %s mm', t => {
    const setup = (seed: BoxParams, slug: string) => {
        const params = newBoxParams(catalogueMeasurement(seed, slug)!.params);
        const p = { ...params, ...withBoard(params, t, 'manufacture') };
        const dimensions = (['length', 'width', 'depth'] as const).map(axis => p[axis] + doubleDoorManufactureAllowance(p, axis));
        expect(dimensions).toEqual([123, 103, 41.5]);
        const box = generateDieline(p);
        expect(box.parts).toEqual(['base-board', 'base', 'lid-board', 'lid', 'bottom-board', 'connect-left', 'connect-right']);
        const sheets = box.parts!.map(key => extractPart(box, key).overallSize);
        expect(sheets[0]).toEqual({ width: 206, height: 186 });
        const states = [0, .5, 1].map(progress => {
            const pieces = buildAssembly(p.style, box, progress, t);
            expect(pieces.map(q => q.key)).toEqual(['base', 'lid', 'connect-left', 'connect-right']);
            const lid = pieces[1];
            const turn = (id: string) => lid.result.panels.find(q => q.id === id)!.foldAngle;
            for (const side of ['left', 'right']) {
                expect(turn('lid-strip-' + side) + turn('lid-side-' + side)).toBeCloseTo(90 * progress);
            }
            expect(!!lid.seam).toBe(progress === 1);
            return pieces.map(q => {
                const bounds = pieceWorldBounds(q);
                expect(bounds.isEmpty()).toBe(false);
                return { min: bounds.min.toArray(), max: bounds.max.toArray(), position: q.position };
            });
        });
        for (const state of states) expect(state[0]).toEqual(states[0][0]);
        return { sheets, states };
    };
    expect(setup(legacy, alias)).toEqual(setup(original, canonical));
});
