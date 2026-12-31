import { readdirSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { foldShape } from '../three/foldShape';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { checkFoldingEditor, layersFor } from './foldingEditorChecks';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import profiles from './reference/fefco-151010-editor.json';

const slug = 'fefco-0409-gift';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const measured = drawingForMaterial(fresh, 'corrugated-e');
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

const faceOrder = [
    'base', 'left', 'right', 'cover', 'end',
    'base-top-flap', 'base-bottom-flap', 'cover-top-flap', 'cover-bottom-flap',
    'left-top-flap', 'left-bottom-flap', 'right-top-flap', 'right-bottom-flap',
    'end-top-flap', 'end-bottom-flap',
];

it('151010 preserves saved designs, custom E calipers and other materials', { timeout: 30_000 }, () => {
    expect(catalogueMeasurement(seed, slug)?.material).toBe('corrugated-e');
    expect(catalogueMeasurement({ ...seed, depth: 65 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { cornerFlap: 68 } }, slug)).toBeUndefined();
    expect(isManufactureTemplate(measured, 'corrugated-e')).toBe(true);
    expect(isManufactureTemplate(fresh, 'corrugated-custom')).toBe(false);
    expect(dielineToDxf(generateDieline(measured))).toEqual(dielineToDxf(generateDieline(seed)));
    for (const other of [
        drawingForMaterial(seed, 'corrugated-e'), drawingForMaterial(fresh, 'corrugated-custom'),
        { ...measured, thickness: 1.4 }, { ...measured, depth: 63 }, { ...measured, flapSizes: { cornerFlap: 68 } },
    ]) {
        const legacy = { ...other, measuredPaperPreset: undefined, measuredEditorStock: undefined };
        expect(generateDieline(other)).toEqual(generateDieline(legacy));
    }
    const original = generateDieline(measured);
    const noMargin = generateDieline({ ...measured, flapSizes: { bleed: 0 } });
    expect(noMargin.panels).toEqual(original.panels);
    expect(noMargin.bleedPath).toBe('');
    expect(dielineToDxf(noMargin)).not.toContain('\n8\nBLEED\n');
});

it('151010 recomputes the closing wrap and print layers when switching stock', { timeout: 30_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = ['corrugated-e', 'white-350g', 'corrugated-b', 'corrugated-e'].map(stock => {
        const grade = grades.find(g => g.value === stock)!;
        const t = catalogueCaliper(fresh, stock, grade.thicknessMm)!;
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        expect(source.params.thickness).toBe(t);
        expect(source.params.construction).toBe('corrugated');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        const wall = sheet.panels.find(p => p.id === 'end')!;
        const wrap = foldShape(sheet.panels, .65).place(wall.id, wall.polygon[1]).point;
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, wrap, size: sheet.overallSize };
    });
    expect(states.map(q => q.size.width)).toEqual([590.5, 590.2, 591, 590.5]);
    for (const i of [0, 1, 2]) {
        expect(states[i].cut).not.toBe(states[i + 1].cut);
        expect(states[i].bleed).not.toBe(states[i + 1].bleed);
        expect(states[i].wrap.distanceTo(states[i + 1].wrap)).toBeGreaterThan(.1);
    }
    expect(states[3]).toEqual(states[0]);
});

it('151010 matches the E-flute editor drawing and wraps the end outside the first wall', { timeout: 60_000 }, () => {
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
    expect(isManufactureTemplate(params, material)).toBe(true);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([305, 202, 62, 1.5]);
    expect(resolveFlaps(params)).toMatchObject({
        cornerFlap: 62.5, fefcoCornerAngle: 3, fefcoCornerRadius: 1.5, fefcoThumbDepth: 8, fefcoThumbRadius: 8,
        fefcoThumbOffset: 151, lidDepth: 62, foldOffset: 1.5, fefcoSecondLayerOffset: 3.75, bleed: 5,
    });
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(row.scores).toHaveLength(14);
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    expect(panel('cover').hinge!.a.x - panel('right').hinge!.a.x).toBe(62);
    expect(panel('end').foldStage![0]).toBeGreaterThanOrEqual(panel('cover').foldStage![1]);
    const closed = foldShape(sheet.panels, 1);
    const left = closed.place('left', panel('left').polygon[0]).point.x;
    for (const v of panel('end').polygon) expect(closed.place('end', v).point.x - left).toBeCloseTo(t, 5);
    for (const v of panel('cover').polygon) expect(closed.place('cover', v).point.y).toBeCloseTo(62, 5);
    const maxErrorMm = checkFoldingEditor(sheet, row, faceOrder, 1);
    const proof = {
        ['151010/' + slug + '/' + stock]: {
            input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'fefco151010Editor.test.ts', maxErrorMm,
        },
    };
    if (process.env.FEFCO151010_REPORT) writeFileSync(process.env.FEFCO151010_REPORT, JSON.stringify(proof, null, 2) + '\n');
});

const editorProofs: Record<string, unknown> = {};
const drawings = Object.entries(profiles).filter(([stock]) => stock !== 'corrugated-e');

it('151010 checks the new editor and native references cover each enabled material once', () => {
    const native = readdirSync('resources/js/fixtures/dielines')
        .map(file => /^fefco-151010-305x202x62-(.+)-reference\.dxf$/.exec(file)?.[1])
        .filter(stock => stock && stock !== 'corrugated-custom');
    // The custom native DXF is supplemental at 5.56 mm. The live editor
    // records that stock's actual default independently at 1.5 mm.
    expect(native).toHaveLength(11);
    expect(drawings).toHaveLength(12);
    expect([...native, ...Object.keys(profiles)].sort()).toEqual(grades.map(item => item.value).sort());
});

it.each(drawings)('151010 checks the new %s picker drawing, scores and print margin', { timeout: 60_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const t = catalogueCaliper(fresh, stock, grade.thicknessMm)
        ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    expect(isManufactureTemplate(source.params, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([305, 202, 62, row.t]);
    const sheet = generateDieline(params);
    const original = { ...params, measuredEditorStock: undefined, measuredPaperPreset: undefined };
    const legacy = generateDieline(original);
    expect(dielineToDxf(sheet)).toEqual(dielineToDxf(legacy));
    for (const patch of [{ depth: 64 }, { thickness: t + .07 }, { flapSizes: { cornerFlap: 57 } }]) {
        const actual = dielineToDxf(generateDieline({ ...params, ...patch }));
        const legacyPatch = dielineToDxf(generateDieline({ ...original, ...patch }));
        // F/BC captures are stock allowances and survive resizing; a
        // thickness edit leaves the captured caliper, so they drop there.
        if ((stock === 'corrugated-f' || stock === 'corrugated-bc') && !('thickness' in patch)) {
            expect(actual).not.toEqual(legacyPatch);
        } else {
            expect(actual).toEqual(legacyPatch);
        }
    }
    expect(isManufactureTemplate(original, material)).toBe(false);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(row.scores).toHaveLength(14);
    expect(sheet.creasePaths).toHaveLength(14);
    expect(sheet.panels).toHaveLength(15);
    expect(row.faces).toHaveLength(15);
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    expect(panel('cover').hinge!.a.x - panel('right').hinge!.a.x).toBeCloseTo(62, 5);
    for (const [i, id] of faceOrder.entries()) {
        const outline = sampleSvg(row.faces[i])[0].points;
        const polygon = panel(id).polygon;
        expect(Math.max(maxGap(outline, polygon), maxGap(polygon, outline)), id).toBeLessThan(.02);
    }
    const cut = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(cut).toHaveLength(1);
    expect(cut[0].closed).toBe(true);
    expect(bleed).toHaveLength(1);
    const ref = editorDxf(cut, row.scores, bleed, row.bleedMm);
    const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected restored drawing');
    expect(dielineToDxf(generateDieline(drawingForMaterial(restored.source.params, restored.material))))
        .toEqual(dielineToDxf(generateDieline(measured)));
    editorProofs['151010/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'fefco151010Editor.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.FEFCO151010_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(editorProofs, null, 2) + '\n');
});
