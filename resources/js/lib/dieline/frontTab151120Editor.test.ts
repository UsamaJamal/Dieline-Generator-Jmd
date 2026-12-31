import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { flipTopDetails, flipTopMarks } from '@/components/editor/flipTopMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { clampThickness, pickedThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldShape } from '../three/foldShape';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, area, signedArea, union, resolveFlaps } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import profiles from './reference/front-tab-151120-editor.json';
import { svgPathToPolylines } from './svgPath';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'flip-top-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const topology = [true, false, false];

it('keeps saved 151120 designs and unsupported inputs on the existing geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'another-flip-top')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, length: 100 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    expect(catalogueCaliper(seed, 'corrugated-f', .9)).toBe(.9);
    const selected = drawingForMaterial(fresh, 'white-350g');
    for (const other of [
        { ...selected, length: 101 },
        { ...selected, thickness: .51 },
        { ...selected, flapSizes: { standard: true, glue: 15 } },
        { ...selected, measuredEditorStock: 'unknown' },
        { ...selected, frontTab151120: undefined },
    ]) {
        const before = generateDieline({ ...other, frontTab151120: undefined, measuredEditorStock: undefined });
        const after = generateDieline(other);
        expect(after.cutPath).toBe(before.cutPath);
        expect(after.creasePaths).toEqual(before.creasePaths);
        expect(after.bleedPath).toEqual(before.bleedPath);
    }
});

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('covers each selectable 151120 stock exactly once', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).filter(key => !key.startsWith('corrugated-custom-')).sort());
});

it('matches the live stock menu at the default and resized manufacture dimensions', () => {
    const resized: BoxParams = { ...seed, length: 750, width: 100, depth: 25 };
    for (const params of [fresh, resized]) {
        const groups = pickerMaterialGroups(params);
        expect(groups.map(group => group.group)).toEqual(['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board']);
        expect(groups.map(group => group.items.map(item => item.value))).toEqual([
            ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom'],
            ['kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom'],
            ['art-200g', 'art-350g', 'art-custom'],
            ['n', 'f', 'custom', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa']
                .map(flute => `corrugated-${flute}`),
        ]);
        expect(groups.flatMap(group => group.items.filter(item => !item.disabled).map(item => item.value)).sort())
            .toEqual(choices.map(item => item.value).sort());
        expect(thicknessRange(params, 'corrugated-f')).toEqual({ min: 1, max: 1, fixed: true });
        for (const stock of ['corrugated-n', 'corrugated-custom']) {
            expect(thicknessRange(params, stock)).toEqual({ min: 0.8, max: 1, fixed: false });
        }
    }
    const thickness = pickedThickness(resized, 'corrugated-f', 1.2);
    expect(thickness).toBe(1);
    expect(generateDieline({ ...resized, thickness }).overallSize).toEqual({ width: 802, height: 276 });
});

it('redraws the reliefs when only the flute name changes', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const sheets = ['corrugated-n', 'corrugated-f', 'corrugated-custom'].map(stock => {
        store.setMaterial(stock, 1);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Front tab lock must stay parametric');
        return generateDieline(drawingForMaterial(source.params, material));
    });
    expect(new Set(sheets.map(sheet => sheet.cutPath)).size).toBe(3);
    const wings = sheets.map(sheet => sheet.panels.find(panel => panel.id === 'front-right')!.polygon);
    expect(new Set(wings.map(polygon => JSON.stringify(polygon))).size).toBe(3);
});

for (const [key, row] of Object.entries(profiles)) {
    const extra = key.startsWith('corrugated-custom-');
    const stock = extra ? 'corrugated-custom' : key;
    it('151120 Manufacture ' + key + ' exports the outline, two open slits, 26 scores and margin', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = extra ? row.t : catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Front tab lock must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(resolveFlaps(params).bleed).toBe(row.bleedMm);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 380, 290, 57, stock]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const details = flipTopDetails(params);
        expect(details.find(item => item.key === 'gableBleed')?.value).toBe(bleed);
        expect(details[0].children?.find(item => item.label === 'NY')?.value).toBeCloseTo(5 * row.t, 2);
        const marks = flipTopMarks(sheet, source.params, 'outside', 'gableMating', ['gableMating']);
        const stem = marks.find(mark => mark.key === 'gableHX')!.line!;
        expect(stem.a.x).toBeCloseTo(row.w / 2, 3);
        expect(stem.b.x).toBeCloseTo(stem.a.x, 3);
        expect(sheet.panels).toHaveLength(21);
        expect(sheet.panels.flatMap(p => p.slits ?? [])).toHaveLength(4);
        const cuts = sampleSvg(row.cut);
        const traced = svgPathToPolylines(sheet.cutPath);
        expect(cuts.map(p => p.closed)).toEqual(topology);
        expect(traced.map(p => p.closed)).toEqual(topology);
        expect(row.scores).toHaveLength(26);
        expect(sheet.creasePaths).toHaveLength(26);

        // Every gusset occupies one face, without overlapping the side wall.
        const faces = sheet.panels.map(p => p.polygon);
        const total = faces.reduce((sum, polygon) => sum + area(polygon), 0);
        const net = union(faces).reduce((sum, polygon) => sum + signedArea(polygon), 0);
        expect(Math.abs(total - Math.abs(net))).toBeLessThan(.01);
        expect(Math.abs(total - area(traced[0].pts))).toBeLessThan(.01);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(21);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        const flat = foldShape(sheet.panels, 0);
        for (const panel of sheet.panels) {
            expect(flat.place(panel.id, panel.polygon[0]).point.y).toBeCloseTo(0, 3);
        }
        const halfway = foldShape(sheet.panels, .5);
        const halfLid = sheet.panels.find(p => p.id === 'lid')!.polygon.map(v => halfway.place('lid', v).point);
        expect(Math.max(...halfLid.map(v => v.y))).toBeCloseTo(347 + row.t, 3);
        expect(halfLid.every(v => Math.abs(v.z - 347) < .001)).toBe(true);
        const folded = foldShape(sheet.panels, 1);
        const point = (id: string) => folded.place(id, sheet.panels.find(p => p.id === id)!.polygon[0]).point;
        expect(point('lid').y).toBeCloseTo(57, 3);
        expect(point('front').z - point('lid-front-tab').z).toBeCloseTo(row.t, 3);
        for (const side of ['left', 'right']) {
            const inset = Math.abs(point('base-' + side).x - point('lid-' + side).x);
            expect(inset).toBeCloseTo(row.t, 3);
        }

        const ref = editorDxf(cuts, row.scores, sampleSvg(row.bleed), bleed);
        const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(max * 1e6) / 1e6];
        }));
        for (const size of [result.candidateOverallMm, sheet.overallSize, result.referenceOverallMm]) {
            expect(size.width).toBeCloseTo(row.w, 2);
            expect(size.height).toBeCloseTo(row.h, 2);
        }
        if (extra) return;
        report['151120/' + slug + '/' + stock] = {
            input: [380, 290, 57, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'frontTab151120Editor.test.ts', maxErrorMm,
        };
    });
}
it('matches the independent 0.8 mm custom corrugated DXF and respects bleed off', { timeout: 60_000 }, () => {
    const p = drawingForMaterial({ ...fresh, thickness: .8 }, 'corrugated-custom');
    const path = 'resources/js/fixtures/dielines/flip-top-front-tab-lock-151120-380x290x57-custom-corrugated-0.8mm-reference.dxf';
    const result = compareDielineDxf(readFileSync(path, 'utf8'), dielineToDxf(generateDieline(p)), .02);
    if (process.env.DIELINE_LAYER_LOG) console.log(path, JSON.stringify(result));
    expect(result.layers).toMatchObject({
        cut: { status: 'sampled match' },
        crease: { status: 'sampled match' },
        bleed: { status: 'sampled match' },
    });
    const disabled = generateDieline({ ...p, flapSizes: { bleed: 0 } });
    expect(disabled.bleedPath).toBe('');
    expect(dielineToDxf(disabled)).not.toContain('\n8\nBLEED\n');
});

afterAll(() => {
    if (process.env.FRONT_REPORT) writeFileSync(process.env.FRONT_REPORT, JSON.stringify(report, null, 2) + '\n');
});
