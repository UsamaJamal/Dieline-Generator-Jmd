import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { foldShape } from '../three/foldShape';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { checkRollEndEditor } from './foldingEditorChecks';
import profiles from './reference/square-15001001-editor.json';

const slug = 'open-square-mailer-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

it('15001001 covers the material picker and preserves the original E-flute mailer', () => {
    expect(grades).toHaveLength(18);
    expect(catalogueMeasurement(seed, slug)?.material).toBe('corrugated-e');
    expect(Object.keys(profiles)).toEqual(['corrugated-e']);
    expect(fresh.options).toBeUndefined();
    expect(fresh.measuredPaperPreset).toBe(true);
    expect(thicknessRange(fresh, 'corrugated-e')).toEqual({ min: 1.1, max: 2, fixed: false });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(catalogueMeasurement({ ...seed, width: 165 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { cornerFlap: 57 } }, slug)).toBeUndefined();
    const legacy = generateDieline(seed);
    expect(legacy.overallSize).toEqual({ width: 363, height: 450 });
    expect(drawingForMaterial(seed, 'corrugated-e').measuredEditorStock).toBeUndefined();
    expect(generateDieline(drawingForMaterial(seed, 'corrugated-e'))).toEqual(legacy);
});

it('15001001 keeps archived, resized and custom flap drawings on their existing path', () => {
    const base = drawingForMaterial(fresh, 'corrugated-e');
    for (const variant of [
        { ...base, length: 170 },
        { ...base, thickness: 1.45 },
        { ...base, measuredEditorStock: 'corrugated-custom', thickness: 1.4 },
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, measuredPaperPreset: undefined },
        { ...base, options: { window: true } },
        { ...base, flapSizes: { cornerFlap: 52 } },
    ]) {
        const old = generateDieline({ ...variant, measuredEditorStock: undefined });
        const current = generateDieline(variant);
        expect(current.cutPath).toBe(old.cutPath);
        expect(current.creasePaths).toEqual(old.creasePaths);
        expect(current.bleedPath).toBe(old.bleedPath);
        expect(current.panels).toEqual(old.panels);
    }
});

it('15001001 recomputes the cut, bleed and closed side lock in one design', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = (['corrugated-e', 'white-350g', 'corrugated-b', 'corrugated-e'] as const).map(stock => {
        const grade = grades.find(g => g.value === stock)!;
        const t = catalogueCaliper(fresh, stock, grade.thicknessMm)!;
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        const p = drawingForMaterial(source.params, material);
        expect(p.thickness).toBe(t);
        expect(p.construction).toBe('folding');
        const sheet = generateDieline(p);
        expect(sheet.dxfBleed).toBe(true);
        const inner = sheet.panels.find(q => q.id === 'side-left-inner')!;
        const pose = foldShape(sheet.panels, 1).place(inner.id, inner.polygon[0]).point;
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, pose };
    });
    for (const i of [0, 1, 2]) {
        expect(states[i].cut).not.toBe(states[i + 1].cut);
        expect(states[i].bleed).not.toBe(states[i + 1].bleed);
        expect(states[i].pose.distanceTo(states[i + 1].pose)).toBeGreaterThan(.1);
    }
    expect(states[3]).toEqual(states[0]);
});

it('15001001 preserves the locks and slots when the bleed changes', () => {
    const p = drawingForMaterial(fresh, 'corrugated-e');
    const original = generateDieline(p);
    for (const bleed of [0, 6]) {
        const edited = generateDieline({ ...p, flapSizes: { bleed } });
        expect(edited.cutPath).toBe(original.cutPath);
        expect(edited.creasePaths).toEqual(original.creasePaths);
        expect(edited.panels).toEqual(original.panels);
        expect(edited.bleed).toBe(bleed);
        expect(Boolean(edited.bleedPath)).toBe(bleed > 0);
        expect(edited.bleedPath).not.toBe(original.bleedPath);
        expect(dielineToDxf(edited).includes('\n8\nBLEED\n')).toBe(bleed > 0);
    }
});

// Face order in the reference SVG. IDs follow the generator's orientation
// before turning the drawing through 180 degrees on the sheet.
const faceOrder = [
    'lid', 'lid-dust-left', 'lid-dust-right', 'lid-front', 'lid-front-ear-left', 'lid-front-ear-right',
    'back', 'ear-back-left', 'ear-back-right', 'front', 'ear-front-left', 'ear-front-right',
    'side-left-inner', 'side-right-inner', 'side-left-roll', 'side-right-roll', 'side-left', 'side-right', 'base',
];

it('15001001 E-flute exports the measured layers and closes without crossings', { timeout: 60_000 }, () => {
    const stock = 'corrugated-e';
    const row = profiles[stock];
    const choice = grades.find(g => g.value === stock)!;
    const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
        ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
    expect(t).toBe(row.t);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    const params = drawingForMaterial(source.params, material);
    expect(isManufactureTemplate(params, stock)).toBe(true);
    expect(params.measuredEditorStock).toBe(stock);
    expect(params.construction).toBe('folding');
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([150, 150, 50, t]);
    const sheet = generateDieline(params);
    const bleed = row.bleedMm;
    expect(sheet.bleed).toBe(bleed);
    const settings = resolveFlaps(params);
    expect(settings).toMatchObject({ cornerFlap: 60, lockCount: 2, slot: 30, lockSpacing: 60, bleed });
    expect(sheet.sizes?.knife).toEqual({ length: 150, width: 150, depth: 50 });
    // Each slot appears twice in the reference SVG, once in our drawing.
    const maxErrorMm = checkRollEndEditor(sheet, row, faceOrder, 50, 9);
    proofs['15001001/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'square15001001Editor.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    if (process.env.SQUARE15001001_REPORT) writeFileSync(process.env.SQUARE15001001_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
