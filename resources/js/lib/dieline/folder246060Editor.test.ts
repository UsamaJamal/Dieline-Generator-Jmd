import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { foldShape } from '../three/foldShape';
import { panelLayers, stackLift } from '../three/layers';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { folderDetails } from './constructionFlaps';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { area, generateDieline, hasDepth, newBoxParams, signedArea, union } from './index';
import source from './reference/folder-246060-editor.json';
import { svgPathToPolylines } from './svgPath';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'presentation-folder';
const seed = snapshot.products[slug] as BoxParams;
const preset = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(preset.params);

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('checks every 246060 picker choice and keeps the 102 mm pocket independent of height', () => {
    expect(preset.material).toBe('white-300g');
    expect(hasDepth(fresh)).toBe(false);
    expect(source.slug).toBe(slug);
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(source.stocks).filter(k => !k.startsWith('corrugated-custom-')).sort());
});

it('keeps unmarked designs, manual pockets, edited glue and custom margins', () => {
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    const p = drawingForMaterial(fresh, 'white-300g');
    // Another size or thickness follows Pacdora, see customSize.test.ts.
    const archived = { ...p, measuredPaperPreset: undefined, measuredEditorStock: undefined };
    for (const changes of [{ flapSizes: undefined }]) {
        expect(generateDieline({ ...p, ...changes })).toEqual(generateDieline({ ...archived, ...changes }));
    }
    const original = generateDieline(p);
    const edit = generateDieline({ ...p, flapSizes: { standard: true, pocketDepth: 108, glueRight: 32 } });
    expect(edit.overallSize.width).toBeCloseTo(original.overallSize.width + 2);
    expect(edit.overallSize.height).toBeCloseTo(original.overallSize.height + 6);
    const custom = generateDieline({ ...p, flapSizes: { standard: true, bleed: 4 } });
    expect(custom.cutPath).toBe(original.cutPath);
    expect(custom.bleedPath).not.toBe(original.bleedPath);
    const none = generateDieline({ ...p, flapSizes: { standard: true, bleed: 0 } });
    expect(none.bleedPath).toBe('');
    expect(dielineToDxf(none)).not.toContain('\n8\nBLEED\n');
});

for (const [key, index] of Object.entries(source.stocks)) {
    const extra = key.startsWith('corrugated-custom-');
    const stock = extra ? 'corrugated-custom' : key;
    const row = source.paths[index];
    it('246060 Manufacture ' + key + ' matches both pocket cuts, the five creases and the print margin', { timeout: 30_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = extra ? row.t : catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source: design, material } = useEditorStore.getState().design;
        if (design.kind !== 'parametric') throw new Error('Folder must stay parametric');
        const p = drawingForMaterial(design.params, material);
        expect(isManufactureTemplate(p, stock)).toBe(true);
        expect([p.unit, p.length, p.width, p.depth, p.thickness, p.measuredEditorStock]).toEqual(['mm', ...source.input, source.pocket, row.t, stock]);
        const details = folderDetails(p);
        expect([details.pocketDepth.value, details.pocketDepthRight.value]).toEqual([source.pocket, source.pocket]);
        expect(details.spineGap.value).toBe(row.t);
        const bleed = row.bleedMm;
        const sheet = generateDieline(p);
        expect(details.bleed.value).toBe(bleed);
        expect(sheet.bleed).toBe(bleed);
        const cuts = sampleSvg(row.cut);
        expect(cuts.map(c => c.closed)).toEqual([true]);
        expect(svgPathToPolylines(sheet.cutPath).map(c => c.closed)).toEqual([true]);
        expect(row.scores).toHaveLength(5);
        expect(sheet.creasePaths).toHaveLength(5);
        expect(sheet.panels).toHaveLength(6);

        // The editor splits each cover and pocket in two. Internal
        // construction boundaries do not introduce extra score lines.
        const faces = sheet.panels.map(panel => panel.polygon);
        const sum = faces.reduce((a, poly) => a + area(poly), 0);
        const net = union(faces).reduce((a, poly) => a + signedArea(poly), 0);
        expect(Math.abs(sum - Math.abs(net))).toBeLessThan(.01);
        const paths = row.faces.map(path => sampleSvg(path)[0].points);
        expect(paths).toHaveLength(10);
        const groups = {
            'glue-left': [0], 'front-cover': [1, 2], 'back-cover': [3, 4],
            'glue-right': [5], 'pocket-left': [6, 8], 'pocket-right': [7, 9],
        };
        for (const [id, indices] of Object.entries(groups)) {
            const polygon = sheet.panels.find(panel => panel.id === id)!.polygon;
            const vertices = indices.flatMap(i => paths[i]);
            for (const q of polygon) {
                expect(vertices.some(v => Math.hypot(v.x - q.x, v.y - q.y) < .00071), id).toBe(true);
            }
        }
        const referenceArea = paths.reduce((a, poly) => a + area(poly), 0);
        expect(Math.abs(referenceArea - area(cuts[0].points))).toBeLessThan(.01);
        expect(Math.abs(sum - referenceArea)).toBeLessThan(.5);

        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .3, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(6);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        const extent = (fraction: number, id: string, axis: 'x' | 'z', end: 'min' | 'max') => {
            const shape = foldShape(sheet.panels, fraction);
            const points = sheet.panels.find(panel => panel.id === id)!.polygon;
            return Math[end](...points.map(q => shape.place(id, q).point[axis]));
        };
        expect(extent(0, 'glue-left', 'x', 'max')).toBeCloseTo(0);
        expect(extent(.3, 'glue-left', 'x', 'min')).toBeCloseTo(-60);
        expect(extent(.3, 'pocket-left', 'z', 'max')).toBeCloseTo(406.8);
        expect(extent(.5, 'pocket-right', 'z', 'min')).toBeCloseTo(202.8);
        expect(extent(1, 'back-cover', 'x', 'min')).toBeCloseTo(-258.6);
        expect(extent(1, 'pocket-right', 'x', 'min')).toBeCloseTo(-258.6 + row.t, 3);

        // At a glued edge the six sheets should touch, in this order,
        // with no interpenetration or daylight between their faces.
        const stackLevels = panelLayers(sheet.panels);
        const closed = foldShape(sheet.panels, 1);
        const stack = ['front-cover', 'glue-left', 'pocket-left', 'pocket-right', 'glue-right', 'back-cover'];
        stack.forEach((id, level) => {
            const panel = sheet.panels.find(item => item.id === id)!;
            const { normal, point } = closed.place(id, panel.polygon[0]);
            const lift = stackLift(panel, stackLevels.get(id) ?? 0, 1);
            const centre = point.y + normal.y * (lift - .5) * row.t;
            expect(centre).toBeCloseTo((level - .5) * row.t, 5);
        });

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
            expect(size.width).toBeCloseTo(source.sheet[0], 2);
            expect(size.height).toBeCloseTo(source.sheet[1], 2);
        }
        if (!extra) report[source.id + '/' + slug + '/' + stock] = {
            input: [...source.input, source.pocket, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'folder246060Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.FOLDER_REPORT) writeFileSync(process.env.FOLDER_REPORT, JSON.stringify(report, null, 2) + '\n');
});
