import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import type { BoxParams, DielineResult } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { isPanelJoin, panelEdgeJoins } from '../three/edgeExposure';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { clampThickness, hasCorrugatedCore, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { generateDieline, newBoxParams, withBoard } from './index';
import reference from './reference/insert-divider-311050-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'custom-dimensions-inserts-dividers-one-piece';
const seed = earlier[slug] as BoxParams;
const initial = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(initial.params);
const faceIds = ['upper-end', 'lower-end', 'floor', 'upper-wall', 'lower-wall', 'top', 'upper-wall-2', 'lower-wall-2'];

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items);

it('opens 311050 on E-flute and keeps E disabled in the picker', () => {
    expect(initial.material).toBe('corrugated-e');
    expect(fresh.thickness).toBe(1.5);
    expect(choices.find(item => item.value === initial.material)?.disabled).toBe(true);
    const names = choices.filter(item => !item.disabled).map(item => item.value);
    expect([...names, initial.material].sort()).toEqual(Object.keys(reference.stocks).filter(k => !k.startsWith('corrugated-custom-')).sort());
    expect(thicknessRange(fresh, 'corrugated-n')).toEqual({ min: .8, max: 1, fixed: false });
    expect(thicknessRange(fresh, 'corrugated-f')).toEqual({ min: 1, max: 1, fixed: true });
    expect(thicknessRange(fresh, 'corrugated-e')).toEqual({ min: 1.5, max: 1.5, fixed: true });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 1, fixed: false });
    for (const stock of ['white-custom', 'kraft-custom']) {
        expect(catalogueCaliper(fresh, stock)).toBe(.5);
        expect(thicknessRange(fresh, stock)).toEqual({ min: .2, max: .8, fixed: false });
    }
});

it('changes caliper and inside size while keeping the same 5 mm bleed after the initial E stock', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: initial.material, source: { kind: 'parametric', params: fresh } });
    const base = generateDieline(drawingForMaterial(fresh, initial.material));
    for (const stock of ['white-210g', 'corrugated-f', 'white-210g', 'art-350g', 'art-custom'] as const) {
        const choice = choices.find(item => item.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)!;
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric insert');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        expect(source.params.thickness).toBe(reference.stocks[stock].t);
        expect(sheet.sizes?.inner.width).toBeCloseTo(32 - t, 6);
        expect(sheet.cutPath).toBe(base.cutPath);
        expect(sheet.creasePaths).toEqual(base.creasePaths);
        expect(sheet.bleedPath).toBe(base.bleedPath);
    }
});

it('leaves saved designs, resized inserts and other templates unchanged', () => {
    expect(catalogueMeasurement(seed, 'another-template')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, thickness: 1 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, length: 53 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'corrugated-e')).toEqual(seed);
    expect(pickerMaterialGroups(seed).flatMap(g => g.items).find(i => i.value === 'corrugated-e')?.disabled).toBe(false);
    for (const params of [
        { ...fresh, measuredPaperPreset: undefined },
        { ...fresh, width: 35 },
        { ...fresh, options: { window: true } },
        { ...fresh, flapSizes: { bleed: 4 } },
    ]) {
        const saved = { ...params, measuredPaperPreset: undefined };
        expect(generateDieline(drawingForMaterial(params, 'white-350g'))).toEqual(generateDieline(saved));
        expect(thicknessRange(params, 'corrugated-custom')).toEqual(thicknessRange(saved, 'corrugated-custom'));
    }
});

function compare(sheet: DielineResult, source: string) {
    const result = compareDielineDxf(source, dielineToDxf(sheet), .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
        expect(size.width).toBeCloseTo(reference.w, 5);
        expect(size.height).toBeCloseTo(reference.h, 5);
    }
    const layers = result.layers as Record<string, Layer>;
    return Object.fromEntries(['cut', 'crease', 'bleed'].map(key => {
        const layer = layers[key];
        expect(layer.status, key + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [key, Math.ceil(max * 1e6) / 1e6];
    }));
}

// The eighth score is the closing edge of the loop, outside the hinge tree.
// Both endpoints must stay joined during the animation as well as at rest.
function checkRing(sheet: DielineResult) {
    expect(sheet.panels).toHaveLength(8);
    const tree = buildFoldTree(sheet.panels);
    expect(tree).toHaveLength(1);
    // Both edges of each score are finished faces. The other edges belong
    // to the outside or the centre cutout and may show a corrugated core.
    const scores = reference.scores.map(([x1, y1, x2, y2]) => ({ a: { x: x1, y: y1 }, b: { x: x2, y: y2 } }));
    let joined = 0, cuts = 0;
    const inspect = (node: FoldNode) => {
        const { polygon } = node.panel;
        const seams = panelEdgeJoins(node);
        polygon.forEach((a, index) => {
            const b = polygon[(index + 1) % polygon.length];
            const scored = isPanelJoin(a, b, scores);
            expect(isPanelJoin(a, b, seams), node.panel.id).toBe(scored);
            if (scored) joined++;
            else cuts++;
        });
        node.children.forEach(inspect);
    };
    inspect(tree[0]);
    expect([joined, cuts]).toEqual([16, 16]);
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    for (const [i, id] of faceIds.entries()) {
        const polygon = panel(id).polygon;
        const outline = sampleSvg(reference.faces[i])[0].points;
        expect(Math.max(maxGap(outline, polygon), maxGap(polygon, outline)), id).toBeLessThan(.02);
    }
    const joints = sheet.panels.flatMap(p => p.hinge ? [{ id: p.id, parent: p.parentId!, line: p.hinge }] : []);
    joints.push({ id: 'top', parent: 'upper-wall-2', line: panel('top').creases![0] });
    expect(joints).toHaveLength(8);
    let worst = 0;
    for (let i = 0; i <= 200; i++) {
        const matrices = panelMatrices(tree, i / 200);
        for (const { id, parent, line } of joints) {
            for (const tip of [line.a, line.b]) {
                const one = toWorld(tip).applyMatrix4(matrices.get(id)!);
                const two = toWorld(tip).applyMatrix4(matrices.get(parent)!);
                worst = Math.max(worst, one.distanceTo(two));
            }
        }
    }
    expect(worst).toBeLessThan(1e-6);
    const closed = panelMatrices(tree, 1);
    expect(toWorld({ x: 0, y: 0 }).applyMatrix4(closed.get('upper-wall')!).y).toBeCloseTo(41, 5);
    expect(toWorld({ x: 0, y: 114 }).applyMatrix4(closed.get('lower-wall')!).y).toBeCloseTo(-41, 5);
    expect(summariseClashes(foldClashes(sheet.panels, .005))).toEqual([]);
}

for (const [key, row] of Object.entries(reference.stocks)) {
    it('311050 Manufacture ' + key + ' matches cuts, scores, bleed and face outlines', { timeout: 60_000 }, () => {
        const extra = key.startsWith('corrugated-custom-');
        const stock = extra ? 'corrugated-custom' : key;
        const choice = choices.find(item => item.value === stock)!;
        const thickness = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        if (!extra) expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, material: initial.material, source: { kind: 'parametric', params: fresh } });
        if (stock !== initial.material) store.setMaterial(stock, thickness);
        if (extra) store.updateParams(withBoard(fresh, clampThickness(row.t, thicknessRange(fresh, stock), stock)));
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric insert');
        const params = drawingForMaterial(source.params, material);
        expect([params.length, params.width, params.depth, params.thickness, params.measuredEditorStock])
            .toEqual([52, 32, 41, row.t, stock]);
        expect(isManufactureTemplate(params, material)).toBe(true);
        expect(hasCorrugatedCore(material, params.construction)).toBe(stock.startsWith('corrugated-'));
        const sheet = generateDieline(params);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.sizes?.knife).toEqual({ length: 52, width: 32, depth: 41 });
        expect(sheet.sizes?.foldOffset).toBe(row.t);
        expect(sheet.creasePaths).toHaveLength(8);
        expect(sheet.dxfBleed).toBe(true);
        checkRing(sheet);
        const margin = reference.bleeds[String(row.bleedMm) as keyof typeof reference.bleeds];
        const ref = editorDxf(sampleSvg(reference.cut), reference.scores, sampleSvg(margin), row.bleedMm);
        const maxErrorMm = compare(sheet, ref);
        if (extra) {
            if (row.t === .9) {
                const file = 'insert-divider-311050-52x32x41-custom-corrugated-0.9mm-reference.dxf';
                compare(sheet, readFileSync('resources/js/fixtures/dielines/' + file, 'utf8'));
            }
            return;
        }
        report['311050/' + slug + '/' + stock] = {
            input: [52, 32, 41, row.t], mode: 'Manufacture', bleed: row.bleedMm,
            source: 'editor-svg', test: 'insert311050Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.INSERT_REPORT) writeFileSync(process.env.INSERT_REPORT, JSON.stringify(report, null, 2) + '\n');
});
