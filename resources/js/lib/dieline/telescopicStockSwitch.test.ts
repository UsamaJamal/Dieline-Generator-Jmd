import { expect, it } from 'vitest';
import { catalogueMeasurement, drawingForMaterial, telescopicEditorMode } from './catalogueMeasurements';
import { useEditorStore } from '@/store/useEditorStore';
import { generateDieline } from './index';
import type { BoxParams } from '@/types/design';

const product: BoxParams = { style: 'lid-base', construction: 'folding', unit: 'mm', length: 200, width: 150, depth: 80, thickness: .5 };

it('keeps the supported 161015 mode and active material in sync without changing the input dimensions', () => {
    const {params, material} = catalogueMeasurement(product, 'lid-base-box')!;
    const store = useEditorStore.getState();
    store.loadDesign({...store.design, source: {kind: 'parametric', params}, material});
    const verify = (mode: string, width: number, height: number) => {
        const design = useEditorStore.getState().design;
        if (design.source.kind !== 'parametric') throw Error('Expected a box');
        const p = design.source.params;
        expect(p).toMatchObject({length: 100, width: 100, depth: 30});
        expect(p.telescopicStock).toBeUndefined();
        expect(telescopicEditorMode(p, design.material)).toBe(mode);
        const sheet = generateDieline(drawingForMaterial(p, design.material));
        expect(sheet.overallSize).toEqual({width, height});
        expect(sheet.panels).toHaveLength(26);
    };
    verify('manufacture',435,219);
    store.setMaterial('kraft-250g', .33);
    verify('manufacture',435.68,219.34);
    store.updateParams({telescopicSizeMode:'inside'});
    verify('inside',440.72,222);
    store.updateParams({telescopicSizeMode:'outer'});
    verify('outer',419.32,217.24);
    store.setMaterial('art-350g', .32);
    verify('manufacture',435.72,219.36);
    store.setMaterial('kraft-250g', .33);
    verify('outer',419.32,217.24);
    expect(drawingForMaterial(product,'white-350g')).toBe(product);
    expect(telescopicEditorMode(params,'art-custom')).toBe('manufacture');
    expect(telescopicEditorMode({...params, thickness:.4},'art-custom')).toBeUndefined();
});
