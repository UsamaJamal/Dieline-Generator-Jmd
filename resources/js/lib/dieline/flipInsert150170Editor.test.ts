import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { foldShape } from '../three/foldShape';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { checkFoldingEditor, checkRollEndLocks } from './foldingEditorChecks';
import profiles from './reference/flip-insert-150170-editor.json';

const slug = 'custom-dimensions-flip-top-boxes-rectangular-inserts';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const stock = 'corrugated-e';
const measured = drawingForMaterial(fresh, stock);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

const faceOrder = [
    'lid', 'lid-dust-left', 'lid-dust-right', 'lid-front', 'lid-front-ear-left', 'lid-front-ear-right',
    'back', 'ear-back-left', 'ear-back-right', 'front', 'ear-front-left', 'ear-front-right',
    'insert', 'insert-left', 'insert-right', 'insert-back',
    'strip-left-top', 'ledge-left', 'strip-left-foot', 'door-left',
    'strip-right-top', 'ledge-right', 'strip-right-foot', 'door-right',
    'side-left-inner', 'side-right-inner', 'side-left-roll', 'side-right-roll', 'side-left', 'side-right', 'base',
];

it('150170 preserves the original drawing and limits its E-flute curves to the measured settings', () => {
    expect(catalogueMeasurement(seed, slug)?.material).toBe(stock);
    expect(catalogueMeasurement({ ...seed, depth: 65 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { linerRadius: 9 } }, slug)).toBeUndefined();
    expect(isManufactureTemplate(measured, stock)).toBe(true);
    expect(isManufactureTemplate({ ...fresh, thickness: 1.4 }, 'corrugated-custom')).toBe(false);
    const sheet = generateDieline(measured);
    expect(generateDieline(fresh)).toEqual(generateDieline(seed));
    expect(sheet.cutPath).not.toEqual(generateDieline(seed).cutPath);
    for (const other of [
        drawingForMaterial(seed, stock), drawingForMaterial({ ...fresh, thickness: 1.4 }, 'corrugated-custom'),
        { ...measured, thickness: 1.4 }, { ...measured, depth: 63 }, { ...measured, flapSizes: { linerRadius: 9 } },
    ]) {
        const legacy = { ...other, measuredPaperPreset: undefined, measuredEditorStock: undefined };
        expect(generateDieline(other)).toEqual(generateDieline(legacy));
    }
    const noMargin = generateDieline({ ...measured, flapSizes: { bleed: 0 } });
    expect(noMargin.panels).toEqual(sheet.panels);
    expect(noMargin.bleedPath).toBe('');
    expect(dielineToDxf(noMargin)).not.toContain('\n8\nBLEED\n');
    const custom = generateDieline({ ...measured, flapSizes: { bleed: 4 } });
    expect(custom.cutPath).toEqual(sheet.cutPath);
    expect(custom.bleedPath).not.toBe(sheet.bleedPath);
    expect(dielineToDxf(custom)).toContain('\n8\nBLEED\n');
});

function select(material: string) {
    const grade = grades.find(g => g.value === material)!;
    const t = catalogueCaliper(fresh, material, grade.thicknessMm)!;
    useEditorStore.getState().setMaterial(material, t);
    const { design } = useEditorStore.getState();
    expect(design.material).toBe(material);
    if (design.source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    expect(design.source.params.thickness).toBe(t);
    expect(design.source.params.construction).toBe('folding');
    return drawingForMaterial(design.source.params, material);
}

it('150170 updates the rolled walls and insert on stock changes and returns to the same E-flute drawing', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = [stock, 'white-350g', 'corrugated-b', stock].map(material => {
        const params = select(material);
        const sheet = generateDieline(params);
        expect(!!sheet.dxfBleed).toBe(isManufactureTemplate(params, material));
        const wall = sheet.panels.find(q => q.id === 'ledge-left')!;
        const ledge = foldShape(sheet.panels, 1).place(wall.id, wall.polygon[0]).point;
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, ledge, rim: sheet.sizes?.foldOffset };
    });
    for (const i of [0, 1, 2]) {
        expect(states[i].cut).not.toBe(states[i + 1].cut);
        expect(states[i].bleed).not.toBe(states[i + 1].bleed);
        expect(states[i].ledge.distanceTo(states[i + 1].ledge)).toBeGreaterThan(.1);
        expect(states[i].rim).not.toBe(states[i + 1].rim);
    }
    expect(states[3]).toEqual(states[0]);
});

it('150170 matches the E-flute editor sheet and closes its four locks and two insert doors', { timeout: 60_000 }, () => {
    const row = profiles[stock];
    expect(grades).toHaveLength(21);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const params = select(stock);
    expect(isManufactureTemplate(params, stock)).toBe(true);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([313, 202, 62, 1.5]);
    expect(resolveFlaps(params)).toMatchObject({
        cornerFlap: 81, slot: 40, lockTab: 39, lockSpacing: 80, linerAngle: 15, linerEndAngle: 15, linerRadius: 12,
        linerThumb: 10, linerThumbDepth: 10, linerHeight: 120, linerLength: 236, linerStrip: 15, linerWall: 58, bleed: 5,
    });
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect([params.length, params.depth, params.width, sheet.overallSize.height, sheet.overallSize.width]).toEqual(row.labels);
    expect(row.scores).toHaveLength(38);
    checkRollEndLocks(sheet, 62);
    const closed = foldShape(sheet.panels, 1);
    for (const [id, height] of [['insert', 60.5], ['ledge-left', 2.5], ['ledge-right', 2.5]] as const) {
        const face = sheet.panels.find(q => q.id === id)!;
        for (const v of face.polygon) expect(closed.place(id, v).point.y, id).toBeCloseTo(height, 4);
    }
    // Seven closed contours (outline, four slots and two thumb holes)
    // plus eight horizontal strip cuts and the central slit between doors.
    const maxErrorMm = checkFoldingEditor(sheet, { ...row, openCuts: 9 }, faceOrder, 16);
    const proof = {
        ['150170/' + slug + '/' + stock]: {
            input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'flipInsert150170Editor.test.ts', maxErrorMm,
        },
    };
    if (process.env.FLIPINSERT150170_REPORT) writeFileSync(process.env.FLIPINSERT150170_REPORT, JSON.stringify(proof, null, 2) + '\n');
});
