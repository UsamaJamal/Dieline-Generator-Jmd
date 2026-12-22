import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { gableMarks } from '@/components/editor/gableMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { coincidentPanels, panelLayers } from '../three/layers';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { bounds, generateDieline, newBoxParams } from './index';
import row from './reference/gable-112290-editor.json';
import { isGable112290 } from './styles/gable112290Profile';

const slug = 'gable-box';
const seed = earlier[slug] as BoxParams;
const entry = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(entry.params);
const measured = drawingForMaterial(fresh, entry.material);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

it('112290 keeps saved and edited drawings on the original generator', () => {
    expect(entry.material).toBe('white-350g');
    expect(fresh.thickness).toBe(.5);
    expect(seed.thickness).toBe(.4);
    expect(isManufactureTemplate(fresh, entry.material)).toBe(true);
    expect(catalogueMeasurement({ ...seed, length: 310 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { bleed: 5 } }, slug)).toBeUndefined();
    expect(isGable112290(measured)).toBe(true);
    for (const p of [
        { ...seed, thickness: .5, measuredEditorStock: entry.material },
        { ...measured, depth: 181 }, { ...measured, thickness: .45 },
        { ...measured, options: { ...seed.options, window: false } },
        { ...measured, flapSizes: { glue: 37 } },
    ]) expect(isGable112290(p)).toBe(false);
    const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
    expect(grades).toHaveLength(21);
    for (const grade of grades.filter(g => g.value !== entry.material)) {
        expect(isGable112290(drawingForMaterial(seed, grade.value))).toBe(false);
    }
    const saved = generateDieline({ ...seed, thickness: .5 });
    expect(generateDieline(drawingForMaterial({ ...seed, thickness: .5 }, 'kraft-custom')).cutPath).toBe(saved.cutPath);
    expect(saved.cutPath).not.toBe(generateDieline(measured).cutPath);
});

it('112290 switches the board, handle and 3D mesh together', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = ([['white-350g', .5], ['corrugated-b', 3], ['white-350g', .5]] as const).map(([stock, t]) => {
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        expect(source.params.construction).toBe('folding');
        expect(source.params.thickness).toBe(t);
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        return { cut: sheet.cutPath, handle: sheet.panels.find(p => p.id === 'handle-back')!.polygon };
    });
    expect(states[0].cut).toBe(generateDieline(measured).cutPath);
    expect(states[1].cut).not.toBe(states[0].cut);
    expect(states[1].handle).not.toEqual(states[0].handle);
    expect(states[2]).toEqual(states[0]);
});

it('112290 closes matching grips and clears the 501-position local sweep', { timeout: 60_000 }, () => {
    const { panels } = generateDieline(measured);
    const shape = foldShape(panels, 1);
    const back = shape.place('handle-back', { x: 195, y: 0 });
    const front = shape.place('handle-front', { x: 645, y: 0 });
    expect(back.point.distanceTo(front.point)).toBeLessThan(.001);
    expect(back.normal.dot(front.normal)).toBeCloseTo(-1, 6);
    for (const [x, y] of [[145, 75], [245, 75], [157, 37], [233, 37]]) {
        const a = shape.place('handle-back', { x, y });
        const b = shape.place('handle-front', { x: 840 - x, y });
        expect(a.point.distanceTo(b.point)).toBeLessThan(.001);
    }
    const offsets = new Map(Array.from(panelLayers(panels), ([id, layer]) => [id, layer * row.t] as const));
    expect(coincidentPanels(panels, 1, offsets)).toEqual([]);
    expect(summariseClashes(foldClashes(panels, .002, { planeTol: .002, insideMargin: .01 }))).toEqual([]);
});

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('112290 White 350 matches the archived DXF and the independent 22 December editor reading', { timeout: 60_000 }, () => {
    const sheet = generateDieline(measured);
    const cut = sampleSvg(row.cut);
    const paths = sampleSvg(sheet.cutPath);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
    expect(sheet.overallSize.height).toBeCloseTo(360 + 150 / Math.sqrt(3), 6);
    expect(sheet.bleed).toBe(3);
    expect(sheet.creasePaths).toHaveLength(16);
    expect(paths).toHaveLength(6);
    for (const [i, path] of paths.entries()) {
        expect(path.closed).toBe(true);
        expect(maxGap(path.points, cut[i].points)).toBeLessThan(.02);
        expect(maxGap(cut[i].points, path.points)).toBeLessThan(.02);
    }
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    expect(bounds(panel('front').holes!)).toMatchObject({ width: 240, height: 120 });
    for (const id of ['top-gable-1', 'top-gable-2']) expect(bounds(panel(id).holes!).width).toBeCloseTo(3, 6);
    expect(panel('bottom-back').hinge!.a.x).toBeCloseTo(45.4, 6);
    expect(panel('bottom-back').hinge!.a.y - panel('side-1').hinge!.b.y).toBeCloseTo(.2, 6);
    const marks = gableMarks(sheet, measured, 'outside', 'gableHandle', ['gableHandle']);
    const width = marks.find(m => m.key === 'gableSW')!.line!;
    const height = marks.find(m => m.key === 'gableSD')!.line!;
    expect(width.b.x - width.a.x).toBeCloseTo(100, 5);
    expect(height.b.y - height.a.y).toBeCloseTo(38, 5);
    const noBleed = generateDieline({ ...measured, flapSizes: { bleed: 0 } });
    expect(noBleed.cutPath).toBe(sheet.cutPath);
    expect(noBleed.bleedPath).toBe('');
    expect(dielineToDxf(noBleed)).not.toContain('\n8\nBLEED\n');

    const archived = readFileSync('resources/js/fixtures/dielines/gable-with-window-112290-300x150x180-white-350g-0.5mm-reference.dxf', 'utf8');
    const editor = editorDxf(cut, row.scores, sampleSvg(row.bleed), row.bleedMm);
    const dxf = dielineToDxf(sheet);
    const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
    for (const reference of [archived, editor]) {
        const report = compareDielineDxf(reference, dxf, .02);
        const layers = report.layers as Record<string, Layer>;
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name).toBe('sampled match');
            const error = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            maxErrorMm[name] = Math.max(maxErrorMm[name], Math.ceil(error * 1e6) / 1e6);
        }
    }
    if (process.env.GABLE_REPORT) writeFileSync(process.env.GABLE_REPORT, JSON.stringify({
        '112290/gable-box/white-350g': {
            mode: 'Manufacture', input: [measured.length, measured.width, measured.depth, measured.thickness],
            bleed: sheet.bleed, source: 'editor-svg', test: 'gable112290Editor.test.ts', maxErrorMm,
        },
    }, null, 2) + '\n');
});
