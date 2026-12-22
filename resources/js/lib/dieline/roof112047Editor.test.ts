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
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { bounds, union } from './geometry';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { flapFields } from './flaps';
import profiles from './reference/roofing-cord-112047-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'roofing-cord-buckle-bottom-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const faceIds = ['glue', 'back', 'side-1', 'front', 'side-2', 'bottom-back', 'bottom-side-1',
    'bottom-front', 'bottom-side-2', 'back-roof', 'side-1-gable', 'front-roof', 'side-2-gable',
    'side-1-wing-a', 'side-1-wing-b', 'side-2-wing-a', 'side-2-wing-b', 'back-band', 'front-band'];

it('keeps saved 112047 designs and unsupported inputs on the existing geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'another-template')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, options: { window: true } }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    const selected = drawingForMaterial(fresh, 'white-350g');
    for (const other of [
        { ...selected, measuredPaperPreset: undefined },
        { ...selected, length: 102 },
        { ...selected, thickness: .51 },
        { ...selected, flapSizes: { standard: true, roof: 44 } },
        { ...selected, measuredEditorStock: 'unknown' },
        { ...selected, options: { window: true } },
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

it('covers each selectable cord gable stock exactly once', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).filter(k => k !== 'corrugated-custom-1').sort());
});

it('restores the drawing and folded cord band when switching back from B flute', { timeout: 60_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const [paper, board, restored] = (['white-350g', 'corrugated-b', 'white-350g'] as const).map(stock => {
        store.setMaterial(stock, profiles[stock].t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        const band = sheet.panels.find(p => p.id === 'front-band')!;
        const position = foldShape(sheet.panels, 1).place(band.id, band.polygon[0]).point;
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
    it('112047 Manufacture ' + stock + ' exports the measured cut, scores and margin', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Cord gable must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(resolveFlaps(params)).toMatchObject({
            bleed: row.bleedMm, roof: 40, ridge: 13.5, cordSpacing: 28, cordRadius: 2,
            gableHeight: 53.5 - row.scores[13][3], lockGap: row.t === 3 ? 2 : row.t === 1.5 ? 1 : .5,
        });
        expect(flapFields(params).bleed.value).toBe(row.bleedMm);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 70, 50, 60, stock]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const count = row.t === 3 ? 20 : 22;
        expect(sheet.panels).toHaveLength(count);
        expect(sheet.panels.filter(p => p.hinge)).toHaveLength(count - 1);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        const cuts = sampleSvg(row.cut);
        expect(cuts.filter(p => p.closed)).toHaveLength(5);
        expect(cuts.filter(p => !p.closed)).toHaveLength(3);
        expect(row.faces).toHaveLength(19);
        for (const [i, face] of row.faces.entries()) {
            const id = faceIds[i];
            const source = sampleSvg(face)[0].points;
            const polygon = panel(id).polygon;
            const tab = panel(id + '-tab');
            const generated = tab ? union([polygon, tab.polygon])[0] : polygon;
            expect(Math.max(maxGap(source, generated), maxGap(generated, source)), id).toBeLessThan(.02);
        }
        const holes = sheet.panels.flatMap(p => p.holes ?? []).map(h => bounds([h])).sort((a, b) => a.minX - b.minX);
        expect(holes.map(h => [h.minX + 2, h.minY + 2, h.width, h.height])).toEqual(
            [34, 62, 154, 182].map(x => [x, 6.75, 4, 4]));
        const places = boxFlapPlaces(sheet, params, 4, () => 3);
        for (const key of ['sideTab', 'sideTabRadius', 'tabAngle', 'tongueRadius', 'roofGlue', 'bleed'] as const) {
            const label = places[key]!()!;
            expect(Number.isFinite(label.at.x) && Number.isFinite(label.at.y), key).toBe(true);
        }
        if (row.t === 3) {
            expect(resolveFlaps(params).tabAngle).toBe(0);
            const side = places.sideTab!()!.line!;
            expect([side.a.y, side.b.y]).toEqual([137.5, 147.5]);
            expect(places.tabAngle!()!.to).toEqual({ x: 226, y: 142.5 });
        }
        expect(row.scores).toHaveLength(18);
        expect(sheet.creasePaths).toHaveLength(18);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(count);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
            for (const p of sheet.panels) {
                if (!p.parentId || !p.hinge) continue;
                expect(Math.hypot(p.hinge.b.x - p.hinge.a.x, p.hinge.b.y - p.hinge.a.y)).toBeGreaterThan(0);
                for (const endpoint of [p.hinge.a, p.hinge.b]) {
                    const onFace = toWorld(endpoint).applyMatrix4(matrices.get(p.id)!);
                    const onParent = toWorld(endpoint).applyMatrix4(matrices.get(p.parentId)!);
                    expect(onFace.distanceTo(onParent), p.id).toBeLessThan(1e-6);
                }
            }
        }
        expect(summariseClashes(foldClashes(sheet.panels, .01))).toEqual([]);
        expect(summariseClashes(clashesAt(sheet.panels, 1))).toEqual([]);
        const closed = foldShape(sheet.panels, 1);
        const centres = (id: string) => panel(id).holes!.map(h => {
            const b = bounds([h]);
            return closed.place(id, { x: b.minX + 2, y: b.minY + 2 }).point;
        }).sort((a, b) => a.x - b.x);
        const front = centres('front-band'), back = centres('back-band');
        for (const [i, p] of front.entries()) {
            expect(p.x).toBeCloseTo(back[i].x, 4);
            expect(p.z).toBeCloseTo(back[i].z, 4);
            expect(p.distanceTo(back[i])).toBeCloseTo(2 * row.t, 4);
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
        report['112047/' + slug + '/' + stock] = {
            input: [70, 50, 60, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'roof112047Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.ROOF_REPORT) writeFileSync(process.env.ROOF_REPORT, JSON.stringify(report, null, 2) + '\n');
});
