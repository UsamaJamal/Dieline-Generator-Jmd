import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { carryMarks } from '@/components/editor/carryMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { coincidentPanels, panelLayers } from '../three/layers';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import row from './reference/carry-121082-editor.json';
import { carry121082Profile } from './styles/carry121082Editor';

const slug = 'carry-handle-box';
const seed = snapshot.products[slug] as BoxParams;
const entry = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(entry.params);
const measured = drawingForMaterial(fresh, entry.material);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

function select(stock: string) {
    const choice = pickerMaterialGroups(fresh).flatMap(g => g.items).find(g => g.value === stock && !g.disabled)!;
    const t = catalogueCaliper(fresh, stock, choice.thicknessMm)!;
    useEditorStore.getState().setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric tray');
    expect(source.params.construction).toBe('folding');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    return generateDieline(drawingForMaterial(source.params, material));
}

it('121082 keeps older standard designs, resized drawings and alternate options', () => {
    expect(entry.material).toBe('corrugated-e');
    expect(isManufactureTemplate(fresh, row.stock)).toBe(true);
    expect(carry121082Profile(measured)?.sample).toBe(row);
    for (const p of [
        { ...measured, measuredPaperPreset: undefined }, { ...measured, length: 204 },
        { ...measured, options: { window: true } }, { ...measured, thickness: 1.6 },
        { ...measured, flapSizes: { standard: true as const, gableHR1: 69 } },
    ]) expect(carry121082Profile(p)).toBeUndefined();
    const legacy = { ...seed, flapSizes: { standard: true as const } };
    expect(generateDieline(drawingForMaterial(legacy, row.stock))).toEqual(generateDieline(seed));
    const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
    expect(grades).toHaveLength(20);
    for (const choice of grades.filter(g => g.value !== entry.material)) {
        const stock = choice.value;
        const p = drawingForMaterial(fresh, stock);
        expect(p.carryStock).toBe(stock);
        expect(carry121082Profile(p)?.sample).not.toBe(row);
        expect(carry121082Profile(drawingForMaterial(legacy, stock))).toBeUndefined();
        if (!stock.endsWith('-custom')) {
            expect(catalogueCaliper(fresh, stock, choice.thicknessMm)).toBe(catalogueCaliper(legacy, stock, choice.thicknessMm));
        }
    }
});

it('121082 switches the picker, both roof leaves and matching handle meshes together', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const e = select(row.stock), b = select('corrugated-b');
    expect(b.overallSize.height).toBe(552);
    expect(b.cutPath).not.toBe(e.cutPath);
    expect(b.creasePaths).not.toEqual(e.creasePaths);
    for (const id of ['handle-back', 'handle-front', 'top-back', 'top-front']) {
        expect(b.panels.find(p => p.id === id)!.polygon).not.toEqual(e.panels.find(p => p.id === id)!.polygon);
    }
    expect(select(row.stock)).toEqual(e);
    const marks = carryMarks(e, fresh, 'outside', 'gableSD', ['gableSD']);
    const width = marks.find(m => m.key === 'gableSD')!.line!;
    const height = marks.find(m => m.key === 'gableHT')!.line!;
    expect(width.b.x - width.a.x).toBe(102);
    expect(height.b.y - height.a.y).toBe(33);
    const noBleed = generateDieline({ ...measured, flapSizes: { standard: true, gableBleed: 0 } });
    expect(noBleed.cutPath).toBe(e.cutPath);
    expect(noBleed.bleedPath).toBe('');
    expect(dielineToDxf(noBleed)).not.toContain('\n8\nBLEED\n');
});

it('121082 fits the side slots and grip locally at the measured E setting', { timeout: 60_000 }, () => {
    const { panels } = generateDieline(measured);
    const ids = ['base', 'back', 'front', 'top-back', 'top-front', 'handle-back', 'handle-front', 'left', 'right',
        'left-flap', 'right-flap', 'back-ear-left', 'back-ear-right', 'front-ear-left', 'front-ear-right', 'back-grip-upper'];
    expect(panels).toHaveLength(ids.length);
    for (const [i, id] of ids.entries()) {
        const p = panels.find(p => p.id === id)!;
        const ref = sampleSvg(row.faces[i])[0].points;
        expect(Math.max(maxGap(p.polygon, ref), maxGap(ref, p.polygon)), id).toBeLessThan(.006);
        if (id.endsWith('-flap')) expect(bounds(p.holes!)).toMatchObject({ width: 56.5, height: 4 });
    }
    const closed = foldShape(panels, 1);
    const front = closed.place('handle-front', { x: 192, y: 511 });
    const back = closed.place('handle-back', { x: 192, y: 42 });
    expect(front.point.distanceTo(back.point)).toBeCloseTo(1, 6);
    expect(back.normal.dot(front.normal)).toBeCloseTo(-1, 6);
    const grip = closed.place('back-grip-upper', { x: 175.5, y: 58.5 });
    expect(grip.point.z - back.point.z).toBeCloseTo(-16.5, 6);
    const offsets = new Map(Array.from(panelLayers(panels), ([id, layer]) => [id, layer * row.t] as const));
    expect(coincidentPanels(panels, 1, offsets)).toEqual([]);
    expect(summariseClashes(foldClashes(panels, .002, { planeTol: .002, insideMargin: .01 }))).toEqual([]);
});

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('121082 exports all measured E cuts, 17 scores and 5 mm bleed from the picker', { timeout: 60_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const sheet = select(row.stock);
    expect(sheet.overallSize).toEqual({ width: 453, height: 553 });
    expect(sheet.bleed).toBe(5);
    expect(sheet.creasePaths).toHaveLength(17);
    expect(sheet.safePath).toBeTruthy();
    const input = [measured.length, measured.width, measured.depth, measured.thickness];
    expect(input).toEqual([203, 150, 52, 1.5]);
    const reference = editorDxf(sampleSvg(row.cut), row.scores, sampleSvg(row.bleed), row.bleedMm);
    const report = compareDielineDxf(reference, dielineToDxf(sheet), .02);
    const layers = report.layers as Record<string, Layer>;
    const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
    for (const name of ['cut', 'crease', 'bleed'] as const) {
        const layer = layers[name];
        expect(layer.status, name).toBe('sampled match');
        maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
    }
    if (process.env.CARRY_121082_REPORT) writeFileSync(process.env.CARRY_121082_REPORT, JSON.stringify({
        '121082/carry-handle-box/corrugated-e': {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'carry121082Editor.test.ts', maxErrorMm,
        },
    }, null, 2) + '\n');
});
