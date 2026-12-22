import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { foldShape } from '../three/foldShape';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { checkRollEndEditor } from './foldingEditorChecks';
import profiles from './reference/flip-gift-15001103-editor.json';

const slug = 'flip-top-gift-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

// 15001103 has the front at the left edge, with a 90 degree sheet turn.
const faceOrder = [
    'lid', 'lid-dust-left', 'lid-dust-right', 'lid-front', 'lid-front-ear-left', 'lid-front-ear-right',
    'back', 'front', 'ear-front-left', 'ear-front-right', 'ear-back-left', 'ear-back-right', 'base',
    'side-left', 'side-right', 'side-left-roll', 'side-right-roll', 'side-left-inner', 'side-right-inner',
];

it('15001103 sets the fresh E-flute size mode and keeps existing drawings intact', () => {
    expect(catalogueMeasurement(seed, slug)?.material).toBe('corrugated-e');
    expect(catalogueMeasurement({ ...seed, depth: 102 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { cornerFlap: 110 } }, slug)).toBeUndefined();
    expect(isManufactureTemplate(seed, 'corrugated-e')).toBe(false);
    expect(isManufactureTemplate(fresh, 'corrugated-e')).toBe(true);
    expect(isManufactureTemplate({ ...fresh, thickness: 1.4 }, 'corrugated-e')).toBe(false);
    expect(isManufactureTemplate(fresh, 'corrugated-custom')).toBe(true);
    expect(isManufactureTemplate({ ...fresh, thickness: 1.437 }, 'corrugated-custom')).toBe(false);
    expect(generateDieline(fresh)).toEqual(generateDieline(seed));
});

it('15001103 changes the rim, net and folded pose when changing stock and restores E-flute', { timeout: 30_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = ['corrugated-e', 'white-350g', 'corrugated-b', 'corrugated-e'].map(stock => {
        const grade = grades.find(g => g.value === stock)!;
        const t = catalogueCaliper(fresh, stock, grade.thicknessMm)!;
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        expect(source.params.thickness).toBe(t);
        expect(source.params.construction).toBe('folding');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        const wall = sheet.panels.find(p => p.id === 'side-left-inner')!;
        const lock = foldShape(sheet.panels, 1).place(wall.id, wall.polygon[0]).point;
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, lock, rim: sheet.sizes?.foldOffset };
    });
    expect(states.map(state => state.rim)).toEqual([5, 0, 9, 5]);
    for (const i of [0, 1, 2]) {
        expect(states[i].cut).not.toBe(states[i + 1].cut);
        expect(states[i].bleed).not.toBe(states[i + 1].bleed);
        expect(states[i].lock.distanceTo(states[i + 1].lock)).toBeGreaterThan(.1);
    }
    expect(states[3]).toEqual(states[0]);
});

it('15001103 matches the live E-flute drawing and closes all four locks', { timeout: 60_000 }, () => {
    const stock = 'corrugated-e';
    const row = profiles[stock];
    expect(grades).toHaveLength(24);
    const grade = grades.find(g => g.value === stock)!;
    const t = catalogueCaliper(fresh, stock, grade.thicknessMm)!;
    expect(t).toBe(row.t);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    expect(material).toBe(stock);
    const params = drawingForMaterial(source.params, material);
    expect(isManufactureTemplate(params, stock)).toBe(true);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([304, 304, 101, 1.5]);
    const sheet = generateDieline(params);
    expect(resolveFlaps(params)).toMatchObject({ cornerFlap: 122, lockCount: 2, slot: 61, lockSpacing: 122, bleed: 5 });
    expect(sheet.sizes?.knife).toEqual({ length: 304, width: 304, depth: 101 });
    expect(sheet.bleed).toBe(row.bleedMm);
    const maxErrorMm = checkRollEndEditor(sheet, row, faceOrder, 101, 5);
    const proof = {
        ['15001103/' + slug + '/' + stock]: {
            input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'flipGift15001103Editor.test.ts', maxErrorMm,
        },
    };
    if (process.env.FLIPGIFT15001103_REPORT) writeFileSync(process.env.FLIPGIFT15001103_REPORT, JSON.stringify(proof, null, 2) + '\n');
});
