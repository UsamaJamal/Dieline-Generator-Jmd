import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { flapMarks } from '@/components/editor/flapAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { coincidentPanels, panelLayers } from '../three/layers';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { bounds, flapGroups, generateDieline, newBoxParams } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import row from './reference/cake-11229001-editor.json';
import { isCake11229001 } from './styles/cake11229001Profile';

const slug = 'cake-box-with-window';
const seed = added[slug] as BoxParams;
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
    if (source.kind !== 'parametric') throw new Error('Expected a parametric cake box');
    expect(source.params.construction).toBe('folding');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    return generateDieline(drawingForMaterial(source.params, material));
}

it('11229001 preserves saved designs, unmeasured custom stock and edited settings', () => {
    expect(entry.material).toBe('white-350g');
    expect(isManufactureTemplate(fresh, row.stock)).toBe(true);
    expect(isCake11229001(measured)).toBe(true);
    expect(catalogueMeasurement({ ...seed, length: 221 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { bleed: 0 } }, slug)).toBeUndefined();
    for (const p of [
        { ...measured, measuredPaperPreset: undefined }, { ...measured, width: 111 },
        { ...measured, options: { window: true } }, { ...measured, thickness: .6 },
        { ...measured, flapSizes: { glue: 28 } },
    ]) expect(isCake11229001(p)).toBe(false);
    expect(generateDieline(drawingForMaterial(seed, row.stock))).toEqual(generateDieline(seed));
    const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
    expect(grades).toHaveLength(21);
    for (const { value } of grades) {
        const stock = drawingForMaterial({ ...fresh, thickness: .473 }, value);
        expect(isCake11229001(stock)).toBe(false);
        if (value === 'white-custom') expect(generateDieline(stock)).toEqual(generateDieline({ ...seed, thickness: .473 }));
    }
});

it('11229001 switches the picker, roof and handle geometry, preserving the dimensions controls', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const white = select(row.stock), b = select('corrugated-b');
    expect(b.cutPath).not.toBe(white.cutPath);
    expect(b.creasePaths).not.toEqual(white.creasePaths);
    for (const id of ['back-handle', 'front-handle', 'back-roof', 'front-roof']) {
        expect(b.panels.find(p => p.id === id)!.polygon).not.toEqual(white.panels.find(p => p.id === id)!.polygon);
    }
    expect(select(row.stock)).toEqual(white);
    for (const side of ['inside', 'outside'] as const) {
        const marks = flapGroups(fresh).flatMap(g => flapMarks(white, fresh, side, g.key));
        const width = marks.find(m => m.key === 'handleWidth')!.line!;
        const height = marks.find(m => m.key === 'handleHeight')!.line!;
        expect(Math.abs(width.b.x - width.a.x)).toBeCloseTo(73, 6);
        expect(Math.abs(height.b.y - height.a.y)).toBeCloseTo(28, 6);
    }
    const noBleed = generateDieline({ ...measured, flapSizes: { bleed: 0 } });
    expect(noBleed.cutPath).toBe(white.cutPath);
    expect(noBleed.bleedPath).toBe('');
    expect(dielineToDxf(noBleed)).not.toContain('\n8\nBLEED\n');
});

it('11229001 uses the measured masks for the seven-stage local fold', { timeout: 60_000 }, () => {
    const { panels } = generateDieline(measured);
    const ids = ['glue', 'back', 'side-1', 'front', 'side-2', 'back-roof', 'back-handle', 'front-roof', 'front-handle',
        'end-1', 'end-2', 'bottom-side-1', 'bottom-side-2', 'bottom-back', 'bottom-front'];
    expect(panels).toHaveLength(ids.length);
    for (const [i, id] of ids.entries()) {
        const p = panels.find(p => p.id === id)!;
        const ref = sampleSvg(row.faces[i])[0].points.map(({ x, y }) => ({ x, y: y - row.originY }));
        expect(Math.max(maxGap(p.polygon, ref), maxGap(ref, p.polygon)), id).toBeLessThan(.003);
        if (id.startsWith('end-')) expect(bounds(p.holes!).width).toBeCloseTo(3, 6);
        if (id === 'front') {
            expect(bounds(p.holes!).width).toBeCloseTo(176, 6);
            expect(bounds(p.holes!).height).toBeCloseTo(80, 6);
        }
    }
    const closed = foldShape(panels, 1);
    const front = closed.place('front-handle', { x: 465, y: 0 });
    const back = closed.place('back-handle', { x: 135, y: 0 });
    expect(front.point.distanceTo(back.point)).toBeCloseTo(1, 6);
    expect(back.normal.dot(front.normal)).toBeCloseTo(-1, 6);
    const offsets = new Map(Array.from(panelLayers(panels), ([id, layer]) => [id, layer * row.t] as const));
    expect(coincidentPanels(panels, 1, offsets)).toEqual([]);
    expect(summariseClashes(foldClashes(panels, .002, { planeTol: .002, insideMargin: .01 }))).toEqual([]);
});

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('11229001 exports the full White 350 knife span, 16 scores and 3 mm bleed from the picker', { timeout: 60_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const sheet = select(row.stock);
    expect(sheet.overallSize.width).toBe(684.5);
    expect(sheet.overallSize.height).toBeCloseTo(315.545317829, 7);
    expect(sheet.overallSize.height + row.originY).toBeCloseTo(row.h, 2);
    expect(bounds(sheet.panels.map(p => p.polygon)).minY).toBe(0);
    const cuts = sampleSvg(row.cut);
    const paths = sampleSvg(sheet.cutPath);
    expect(paths).toHaveLength(6);
    for (const [i, path] of paths.entries()) {
        expect(path.closed).toBe(true);
        const ref = cuts[i].points.map(({ x, y }) => ({ x, y: y - row.originY }));
        expect(Math.max(maxGap(path.points, ref), maxGap(ref, path.points)), i + ' cut').toBeLessThan(.004);
    }
    expect(sheet.bleed).toBe(3);
    expect(sheet.creasePaths).toHaveLength(16);
    expect(sheet.safePath).toBeTruthy();
    const input = [measured.length, measured.width, measured.depth, measured.thickness];
    expect(input).toEqual([220, 110, 120, .5]);
    const reference = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
    const report = compareDielineDxf(reference, dielineToDxf(sheet), .02);
    const layers = report.layers as Record<string, Layer>;
    const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
    for (const name of ['cut', 'crease', 'bleed'] as const) {
        const layer = layers[name];
        expect(layer.status, name).toBe('sampled match');
        maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
    }
    if (process.env.CAKE_11229001_REPORT) writeFileSync(process.env.CAKE_11229001_REPORT, JSON.stringify({
        '11229001/cake-box-with-window/white-350g': {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'cake11229001Editor.test.ts', maxErrorMm,
        },
    }, null, 2) + '\n');
});
