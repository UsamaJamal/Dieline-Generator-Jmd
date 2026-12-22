import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import type { BoxParams, Pt } from '@/types/design';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { dielineToDxf } from '../export/dxf';
import { foldClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, area, bounds, resolveFlaps } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { flapFields } from './flaps';
import profiles from './reference/popcorn-112910-editor.json';
import { svgPathToPolylines } from './svgPath';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'popcorn-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('covers each enabled Popcorn stock and preserves prior inputs', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).sort());
    expect(catalogueMeasurement(seed, 'another-popcorn')).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    const selected = drawingForMaterial(fresh, 'white-350g');
    expect(selected.measuredEditorStock).toBe('white-350g');
    for (const other of [
        { ...selected, length: 65 },
        { ...selected, thickness: .51 },
        { ...selected, flapSizes: { standard: true, glue: 17 } },
        { ...selected, measuredEditorStock: 'unknown' },
        { ...selected, flapSizes: undefined },
    ]) {
        const before = generateDieline({ ...other, measuredEditorStock: undefined });
        const after = generateDieline(other);
        expect(after.cutPath).toBe(before.cutPath);
        expect(after.creasePaths).toEqual(before.creasePaths);
        expect(after.bleedPath).toEqual(before.bleedPath);
    }
});

it('changes just the margin when a fresh popcorn design sets a bleed override', () => {
    const selected = drawingForMaterial({ ...fresh, thickness: .2 }, 'art-200g');
    const before = generateDieline(selected);
    const override = generateDieline({ ...selected, flapSizes: { standard: true, bleed: 4 } });
    expect(override.bleed).toBe(4);
    expect(override.dxfBleed).toBe(true);
    expect(override.bleedPath).not.toEqual(before.bleedPath);
    expect(override.cutPath).toBe(before.cutPath);
    expect(override.creasePaths).toEqual(before.creasePaths);
});

it('rebuilds the folded tabs and margin when switching the same design between paper and a flute', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const select = (stock: keyof typeof profiles) => {
        store.setMaterial(stock, profiles[stock].t);
        const { material, source } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric popcorn carton');
        expect(source.params.style).toBe('popcorn');
        return generateDieline(drawingForMaterial(source.params, material));
    };
    const paper = select('white-350g');
    const board = select('corrugated-b');
    const restored = select('white-350g');
    expect(tabs(paper)).not.toEqual(tabs(board));
    expect(tabs(restored)).toEqual(tabs(paper));
    expect(board.creasePaths).toEqual(paper.creasePaths);
    expect(board.bleed).toBe(5);
    expect(restored.bleed).toBe(3);
    expect(restored.bleedPath).toBe(paper.bleedPath);

    function tabs(sheet: ReturnType<typeof generateDieline>) {
        return sheet.panels.filter(p => p.faceOf).map(p => p.polygon);
    }
});

for (const [stock, row] of Object.entries(profiles)) {
    it('112910 Manufacture ' + stock + ' compares the full outline, eight scores and bleed', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Popcorn must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth]).toEqual(['mm', 64, 64, 106]);
        const flaps = resolveFlaps(params);
        expect([flaps.topFront, flaps.topSide, flaps.bleed]).toEqual([77, 77, row.bleedMm]);
        expect(flapFields(params).bleed.value).toBe(row.bleedMm);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(sheet.dxfBleed).toBe(true);
        const cuts = sampleSvg(row.cut);
        const traced = svgPathToPolylines(sheet.cutPath);
        expect(cuts.map(c => c.closed)).toEqual([true]);
        expect(traced.map(c => c.closed)).toEqual([true]);
        expect(row.scores).toHaveLength(8);
        expect(sheet.creasePaths).toHaveLength(8);
        expect(sheet.panels).toHaveLength(12);
        expect(sheet.panels.flatMap(p => p.holes ?? [])).toHaveLength(0);
        expect(sheet.panels.flatMap(p => p.slits ?? [])).toHaveLength(0);
        expect(sheet.panels.filter(p => p.hingeKind === 'bend')).toHaveLength(3);
        const total = sheet.panels.reduce((sum, p) => sum + area(p.polygon), 0);
        expect(Math.abs(total - area(traced[0].pts))).toBeLessThan(.01);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(12);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        expect(foldClashes(sheet.panels, .01)).toEqual([]);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        // Pacdora's nine faces become twelve local pieces for animation.
        // Three tabs share the stock of their parent flaps, with no score.
        const groups = [
            ['glue'], ['side-left'], ['front'], ['side-right'], ['back'],
            ['bottom-left', 'bottom-left-tab'], ['bottom-front'],
            ['bottom-right', 'bottom-right-tab'], ['bottom-back', 'bottom-back-tab'],
        ];
        const origin = bounds([cuts[0].points]);
        expect(row.faces).toHaveLength(groups.length);
        // Both dimensions of the notch relief give the selected caliper.
        const [, corner, relief] = sampleSvg(row.faces[6])[0].points;
        expect(corner.x - relief.x).toBeCloseTo(row.t, 6);
        expect(relief.y - corner.y).toBeCloseTo(row.t, 6);
        for (const [i, ids] of groups.entries()) {
            const pts = sampleSvg(row.faces[i])[0].points;
            const faces = ids.map(id => panel(id).polygon);
            const actual = bounds(faces), ref = bounds([pts]);
            expect(actual.minX).toBeCloseTo(ref.minX - origin.minX, 2);
            expect(actual.minY).toBeCloseTo(ref.minY - origin.minY, 2);
            expect(actual.width).toBeCloseTo(ref.width, 2);
            expect(actual.height).toBeCloseTo(ref.height, 2);
            const sum = faces.reduce((n, face) => n + area(face), 0);
            expect(Math.abs(area(pts) - sum), ids[0]).toBeLessThan(.1);
        }
        const closed = panelMatrices(tree, 1);
        const turn = styleOrientation('popcorn', panel('front').lean);
        const world = (id: string, q: Pt) => toWorld(q).applyMatrix4(closed.get(id)!).applyQuaternion(turn);
        const vertex = (id: string, i: number) => world(id, panel(id).polygon[i]);
        expect(vertex('back', 2).distanceTo(vertex('side-left', 3))).toBeLessThan(.01);
        expect(vertex('back', 1).distanceTo(vertex('side-left', 0))).toBeLessThan(.01);
        for (const wall of ['front', 'back', 'side-left', 'side-right']) {
            expect(vertex(wall, 0).distanceTo(vertex(wall, 1))).toBeCloseTo(77, 2);
            expect(vertex(wall, 2).distanceTo(vertex(wall, 3))).toBeCloseTo(64, 2);
        }
        const floor = vertex('front', 2).y;
        for (const p of sheet.panels.filter(p => p.id.startsWith('bottom-'))) {
            expect(Math.max(...p.polygon.map(q => Math.abs(world(p.id, q).y - floor)))).toBeLessThan(.01);
        }
        expect(panel('bottom-back-tab').stackLayer!).toBeGreaterThan(panel('bottom-front').stackLayer!);
        expect(panel('bottom-front').stackLayer!).toBeGreaterThan(panel('bottom-right').stackLayer!);
        expect(panel('bottom-left').stackLayer!).toBeGreaterThan(panel('bottom-back').stackLayer!);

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
        report['112910/' + slug + '/' + stock] = {
            input: [64, 64, 106, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'popcorn112910Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.POPCORN_REPORT) writeFileSync(process.env.POPCORN_REPORT, JSON.stringify(report, null, 2) + '\n');
});
