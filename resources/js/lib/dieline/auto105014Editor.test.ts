import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clashesAt, foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { union } from './geometry';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { flapFields } from './flaps';
import profiles from './reference/auto-lock-105014-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'auto-lock-bottom-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const faceIds = ['back', 'glue', 'top-tuck', 'top-lid', 'bottom-back', 'bottom-back-glue-tab', 'side-1',
    'top-dust-1', 'bottom-side-1', 'front-lock-tab', 'front-lock-base', 'front', 'bottom-front', 'bottom-front-glue-tab',
    'side-2', 'top-dust-2', 'bottom-side-2'];

it('keeps saved 105014 designs and unsupported inputs on the existing geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'another-template')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, options: { window: true } }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    const selected = drawingForMaterial(fresh, 'white-350g');
    for (const other of [
        { ...selected, measuredPaperPreset: undefined },
        { ...selected, length: 102 },
        { ...selected, thickness: .51 },
        { ...selected, flapSizes: { standard: true, tuck: 14 } },
        { ...selected, measuredEditorStock: 'unknown' },
        { ...selected, options: { bottom: 'auto-lock', window: true } },
    ] satisfies BoxParams[]) {
        const before = generateDieline({ ...other, measuredEditorStock: undefined });
        const after = generateDieline(other);
        expect(after.cutPath).toBe(before.cutPath);
        expect(after.creasePaths).toEqual(before.creasePaths);
        expect(after.bleedPath).toEqual(before.bleedPath);
    }
});

it('keeps the measured cut and hinges when only bleed is edited', { timeout: 60_000 }, () => {
    const params = drawingForMaterial(fresh, 'white-350g');
    const base = generateDieline(params);
    expect(base.bleed).toBe(3);
    for (const bleed of [0, 4]) {
        const edited = generateDieline({ ...params, flapSizes: { standard: true, bleed } });
        expect(edited.bleed).toBe(bleed);
        expect(edited.dxfBleed).toBe(bleed > 0);
        expect(edited.bleedPath).not.toBe(base.bleedPath);
        expect(Boolean(edited.bleedPath)).toBe(bleed > 0);
        expect(edited.cutPath).toBe(base.cutPath);
        expect(edited.creasePaths).toEqual(base.creasePaths);
    }
});

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('covers each selectable auto lock stock exactly once', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).filter(k => k !== 'corrugated-custom-1').sort());
});

it('restores the drawing and folded lock when switching back from B flute', { timeout: 60_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const [paper, board, restored] = (['white-350g', 'corrugated-b', 'white-350g'] as const).map(stock => {
        store.setMaterial(stock, profiles[stock].t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        const tab = sheet.panels.find(p => p.id === 'front-lock-tab')!;
        const position = foldShape(sheet.panels, 1).place(tab.id, tab.polygon[0]).point;
        return { cut: sheet.cutPath, position, bleed: sheet.bleed };
    });
    expect(paper.cut).not.toBe(board.cut);
    expect(paper.position.distanceTo(board.position)).toBeGreaterThan(.5);
    expect([paper.bleed, board.bleed]).toEqual([3, 5]);
    expect(restored).toEqual(paper);
});

it('compares 1 mm custom corrugated separately with N-flute', () => {
    expect(profiles['corrugated-custom-1']).toEqual(profiles['corrugated-n']);
    const at = (stock: string) => generateDieline(drawingForMaterial({ ...fresh, thickness: 1 }, stock));
    expect(at('corrugated-custom')).toEqual(at('corrugated-n'));
});

for (const [stock, row] of Object.entries(profiles)) {
    if (stock === 'corrugated-custom-1') continue;
    it('105014 Manufacture ' + stock + ' exports the measured cut, scores and margin', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Auto lock must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(resolveFlaps(params)).toMatchObject({
            bleed: row.bleedMm, tuckGap: row.t, lockRadius: row.t, lockOffset: Number((75.6 - row.scores[16][1]).toFixed(4)),
        });
        expect(flapFields(params).bleed.value).toBe(row.bleedMm);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 120.6, 60.6, 161.6, stock]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const count = 19;
        expect(sheet.panels).toHaveLength(count);
        expect(sheet.panels.filter(p => p.hinge)).toHaveLength(count - 1);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        const cuts = sampleSvg(row.cut);
        expect(cuts.map(p => p.closed)).toEqual([true, false, false, false, false, true, true]);
        expect(row.faces).toHaveLength(17);
        for (const [i, face] of row.faces.entries()) {
            const id = faceIds[i];
            const source = sampleSvg(face)[0].points;
            const polygon = panel(id).polygon;
            const generated = id === 'bottom-back' || id === 'bottom-front'
                ? union([polygon, panel(id + '-hook').polygon])[0] : polygon;
            expect(Math.max(maxGap(source, generated), maxGap(generated, source)), id).toBeLessThan(.02);
        }
        const window = panel('front').holes![0];
        expect(Math.max(maxGap(cuts[5].points, window), maxGap(window, cuts[5].points))).toBeLessThan(.02);
        expect(row.scores).toHaveLength(17);
        expect(sheet.creasePaths).toHaveLength(17);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(count);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        expect(summariseClashes(foldClashes(sheet.panels, .01))).toEqual([]);
        expect(summariseClashes(clashesAt(sheet.panels, 1))).toEqual([]);
        const closed = foldShape(sheet.panels, 1);
        const tip = panel('front-lock-tab');
        const heights = tip.polygon.map(q => closed.place(tip.id, q).point.z);
        expect(Math.min(...heights)).toBeCloseTo(row.scores[9][1], 4);
        expect(Math.max(...heights)).toBeCloseTo(row.scores[9][1], 4);
        expect(panel('bottom-front-glue-tab').foldLink?.closedBiasDeg)
            .toBe(stock === 'white-350g' ? -1.8 : undefined);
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
        report['105014/' + slug + '/' + stock] = {
            input: [120.6, 60.6, 161.6, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'auto105014Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.AUTO_REPORT) writeFileSync(process.env.AUTO_REPORT, JSON.stringify(report, null, 2) + '\n');
});
