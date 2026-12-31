import { expect, it } from 'vitest';
import { generateDieline } from '@/lib/dieline';
import { measured0409Corrugated, measured0409Paper } from '@/lib/dieline/styles/fefco0409-profile';
import { dielineToDxf } from '@/lib/export/dxf';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design } from '@/types/design';

const base: BoxParams = {
    style: 'fefco-0409', construction: 'corrugated', unit: 'mm',
    length: 305, width: 202, depth: 62, thickness: 1.5,
};
const exportDxf = (p: BoxParams) => dielineToDxf(generateDieline(p));
function load(params: BoxParams = base, material: Design['material'] = 'corrugated-e') {
    const state = useEditorStore.getState();
    state.loadDesign({ ...state.design, source: { kind: 'parametric', params }, material });
}
function read(): BoxParams {
    const source = useEditorStore.getState().design.source;
    if (source.kind !== 'parametric') throw Error('expected parametric 0409');
    return source.params;
}
function choose(material: Design['material'], thickness?: number): BoxParams {
    useEditorStore.getState().setMaterial(material, thickness);
    return read();
}
function setThickness(thickness: number): BoxParams {
    useEditorStore.getState().setSource({ kind: 'parametric', params: { ...read(), thickness } });
    return read();
}

for (const [stock, thickness, width, height] of [
    ['white-210g', .27, 590.12, 429.81], ['white-300g', .42, 590.17, 430.26],
    ['white-400g', .55, 590.20, 430.65], ['kraft-190g', .26, 590.11, 429.78],
    ['corrugated-f', 1.2, 590.7, 432.6], ['corrugated-bc', 7, 592.5, 450],
] as const) {
    it(`selects the explicit 0409 proof and exports new geometry for ${stock}`, () => {
        load();
        const picked = choose(stock, thickness);
        expect(picked.options?.fefco0409PaperProof ?? picked.options?.fefco0409CorrugatedProof).toBe(stock);
        const dxf = exportDxf(picked);
        expect(generateDieline(picked).overallSize).toEqual({ width, height });
        expect(dxf).toContain('\n8\nBLEED\n');
        expect(dxf).not.toBe(exportDxf({ ...base, thickness }));
        const restored = choose('corrugated-e', 1.5);
        expect(restored.options?.fefco0409PaperProof).toBeUndefined();
        expect(restored.options?.fefco0409CorrugatedProof).toBeUndefined();
        expect(exportDxf(restored)).toBe(exportDxf(base));
    });
}

for (const [stock, entered, width, height] of [
    ['white-custom', .8, 590.3, 431.4], ['kraft-custom', .8, 590.3, 431.4],
    ['corrugated-custom', 5.56, 592.06, 445.68], ['corrugated-custom', 7, 592.5, 450],
] as const) {
    it(`activates ${stock} geometry only after typing the captured ${entered} mm`, () => {
        load();
        const unmeasured = choose(stock);
        expect(measured0409Paper(unmeasured)).toBeUndefined();
        expect(measured0409Corrugated(unmeasured)).toBeUndefined();
        expect(exportDxf(unmeasured)).toBe(exportDxf(base));
        const typed = setThickness(entered);
        expect(generateDieline(typed).overallSize).toEqual({ width, height });
        expect(measured0409Paper(typed)?.thickness ?? measured0409Corrugated(typed)?.thickness).toBe(entered);
        expect(exportDxf(typed)).not.toBe(exportDxf({ ...base, thickness: entered }));
        load();
        expect(exportDxf(choose(stock, entered))).toBe(exportDxf(typed));
    });
}

it('leaves saved old, resized, or flap-edited geometry unchanged', () => {
    const old = { ...base, thickness: .27 };
    load(old, 'white-210g');
    expect(read()).toEqual(old);
    const picked = choose('white-210g', .27);
    for (const variant of [{ width: 203 }, { depth: 63 }, { length: 306 }, { flapSizes: { bleed: 0 } }] as const) {
        const unrelated = { ...picked, ...variant };
        // The named-stock allowance follows the stock; paper take-up also
        // matches the generic stepped formula, so paper geometry is equal.
        expect(measured0409Paper(unrelated)?.thickness).toBe(.27);
        expect(exportDxf(unrelated)).toBe(exportDxf({ ...old, ...variant }));
    }
    load({ ...base, length: 306 });
    const larger = choose('corrugated-f', 1.2);
    expect(larger.options?.fefco0409CorrugatedProof).toBe('corrugated-f');
    expect(generateDieline(larger).overallSize).toEqual({ width: 590.7, height: 433.6 });
});

it('does not carry paper, custom corrugated or AB proof across stock switches', () => {
    load();
    const custom = choose('corrugated-custom', 7);
    expect(measured0409Corrugated(custom)?.bleedReliefDrop).toBe(8.71745);
    const ab = choose('corrugated-ab', 7);
    expect(ab.options?.fefco0409CorrugatedProof).toBeUndefined();
    expect(ab.options?.fefco0409StockProof).toBe('151010-ab7');
    expect(generateDieline(ab).overallSize.width).toBe(592);
    const paper = choose('white-210g', .27);
    expect(paper.options?.fefco0409StockProof).toBeUndefined();
    expect(paper.options?.fefco0409PaperProof).toBe('white-210g');
    const bc = choose('corrugated-bc', 7);
    expect(bc.options?.fefco0409PaperProof).toBeUndefined();
    expect(exportDxf(bc)).toBe(exportDxf(custom));
});
