import { writeFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import demo from '@/fixtures/dielines/open-tray-120090-demo.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { isPanelJoin, panelEdgeJoins } from '../three/edgeExposure';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { coincidentPanels, panelLayers } from '../three/layers';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, drawingForMaterial } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { bounds, generateDieline, newBoxParams } from './index';
import { withFreshManufactureProduct } from './measuredManufactureCases';
import { freshOpenTrayFactoryParams, measuredOpenTrayEditorSheet } from './openTrayEditorSheet';
import row from './reference/open-tray-120090-editor.json';

const slug = 'tray';
const seed = snapshot.products.tray as BoxParams;
const preset = newBoxParams(freshOpenTrayFactoryParams(seed, slug, slug, true)!);
const fresh = () => withFreshManufactureProduct({ kind: 'parametric', params: preset }, slug, { id: 1, slug }, true);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

function select(stock: string) {
    const choice = pickerMaterialGroups(preset).flatMap(g => g.items).find(g => g.value === stock && !g.disabled)!;
    const t = catalogueCaliper(preset, stock, choice.thicknessMm)!;
    useEditorStore.getState().setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric tray');
    expect(source.params.construction).toBe('folding');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    const ordinary = generateDieline(drawingForMaterial(source.params, material));
    return { source, ordinary, sheet: measuredOpenTrayEditorSheet(source, material, ordinary, slug, false) };
}

it('120090 keeps the measured N mesh on the fresh tray route and clears it when switching stock', () => {
    useEditorStore.getState().setSource(fresh());
    const { source, ordinary, sheet } = select(row.stock);
    expect(source.params.thickness).toBe(1);
    expect(ordinary.overallSize.width).toBeCloseTo(814.88, 4);
    expect(sheet!.overallSize).toEqual({ width: 815, height: 304 });
    expect(sheet!.panels).not.toBe(ordinary.panels);
    expect(sheet!.safePath).toBeTruthy();
    expect(measuredOpenTrayEditorSheet(source, row.stock, ordinary, slug, true)).toBeUndefined();
    expect(measuredOpenTrayEditorSheet(source, row.stock, ordinary, 'other', false)).toBeUndefined();
    expect(measuredOpenTrayEditorSheet(source, 'corrugated-custom', ordinary, slug, false)).toBeUndefined();
    expect(measuredOpenTrayEditorSheet(JSON.parse(JSON.stringify(source)), row.stock, ordinary, slug, false)).toBeUndefined();
    const other = select('corrugated-e');
    expect(other.source.params.thickness).toBe(1.5);
    expect(other.sheet!.panels).not.toBe(other.ordinary.panels);
    expect(other.sheet!.overallSize).toEqual({ width: 814, height: 304 });
    expect(other.sheet!.creasePaths).toContain('M148 251 L148 53');
    expect(other.sheet!.cutPath).not.toBe(sheet!.cutPath);
    expect(other.sheet!.bleedPath).toBeTruthy();
    expect(other.sheet!.bleedPath).not.toBe(sheet!.bleedPath);
    expect(other.sheet!.bleed).toBe(5);
    expect(other.sheet!.dxfBleed).toBe(true);
    expect(select(row.stock).sheet).toEqual(sheet);
});

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('120090 exports the N-flute sheet from the active picker with all 14 scores and 5 mm bleed', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: fresh() });
    const { source, sheet } = select(row.stock);
    const p = source.params;
    const input = [p.length, p.width, p.depth, p.thickness];
    expect(input).toEqual([306, 201, 51.5, 1]);
    expect(sheet!.creasePaths).toHaveLength(14);
    expect(sheet!.bleed).toBe(5);
    const cut = sampleSvg(row.cut);
    const local = sampleSvg(sheet!.cutPath);
    expect(local).toHaveLength(1);
    expect(local[0].closed).toBe(true);
    expect(maxGap(cut[0].points, local[0].points)).toBeLessThan(.02);
    expect(maxGap(local[0].points, cut[0].points)).toBeLessThan(.02);
    const reference = editorDxf(cut, row.scores, sampleSvg(row.bleed), row.bleedMm);
    const report = compareDielineDxf(reference, dielineToDxf(sheet!), .02);
    for (const size of [report.referenceOverallMm, report.candidateOverallMm])
        expect(size).toEqual({ width: row.w, height: row.h });
    const layers = report.layers as Record<string, Layer>;
    const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
        const layer = layers[name];
        expect(layer.status, name).toBe('sampled match');
        const error = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [name, Math.ceil(error * 1e6) / 1e6];
    }));
    if (process.env.OPEN_TRAY_REPORT) writeFileSync(process.env.OPEN_TRAY_REPORT, JSON.stringify({
        '120090/tray/corrugated-n': {
            input, mode: 'Manufacture', bleed: sheet!.bleed, source: 'editor-svg',
            test: 'openTray120090Editor.test.ts', maxErrorMm,
        },
    }, null, 2) + '\n');
});

it('120090 folds the 15 measured masks, leaving flute visible on cut edges only', { timeout: 30_000 }, () => {
    useEditorStore.getState().setSource(fresh());
    const { panels } = select(row.stock).sheet!;
    const panel = (id: string) => panels.find(p => p.id === id)!;
    const roots = buildFoldTree(panels);
    const matrices = panelMatrices(roots, 1);
    expect(roots).toHaveLength(1);
    expect(roots[0].panel.id).toBe('base');
    expect(panels).toHaveLength(15);
    for (const [i, [id, pose]] of Object.entries(demo.faces).entries()) {
        const face = panel(id);
        const ref = sampleSvg(row.faces[i])[0].points;
        expect(maxGap(face.polygon, ref), id).toBeLessThan(.002);
        expect(maxGap(ref, face.polygon), id).toBeLessThan(.002);
        const direction = new Vector3(0, 1, 0).transformDirection(matrices.get(id)!);
        // The public demo has a 2.5 mm rim, the editor a 3 mm rim.
        // Compare directions only, never substitute its panel geometry.
        expect(direction.angleTo(new Vector3().fromArray(pose.normal)) * 180 / Math.PI, id).toBeLessThan(.6);
    }
    expect(bounds([panel('left-rim').polygon]).width).toBe(3);
    expect(bounds([panel('left-tuck').polygon]).width).toBe(150);
    const visit = (node: FoldNode) => {
        for (const child of node.children) {
            const { a, b } = child.panel.hinge!;
            expect(isPanelJoin(a, b, panelEdgeJoins(node))).toBe(true);
            expect(isPanelJoin(a, b, panelEdgeJoins(child))).toBe(true);
            visit(child);
        }
    };
    visit(roots[0]);
    const back = roots[0].children.find(n => n.panel.id === 'back')!;
    expect(isPanelJoin({ x: 255, y: 0 }, { x: 560, y: 0 }, panelEdgeJoins(back))).toBe(false);
    const layers = panelLayers(panels);
    expect(coincidentPanels(panels, 1, layers)).toEqual([]);
    const left = toWorld({ x: 0, y: 152 }).applyMatrix4(matrices.get('left-tuck')!);
    const right = toWorld({ x: 815, y: 152 }).applyMatrix4(matrices.get('right-tuck')!);
    expect(left.distanceTo(right)).toBeLessThan(.001);
    for (const side of ['left', 'right']) {
        const wall = matrices.get(side)!;
        for (const edge of ['back', 'front']) {
            const id = 'corner-' + edge + '-' + side;
            const vertex = panel(id).polygon[0];
            const placed = toWorld(vertex).applyMatrix4(matrices.get(id)!).applyMatrix4(wall.clone().invert());
            expect(placed.y + layers.get(id)!).toBeCloseTo(row.t, 6);
        }
    }
    expect(summariseClashes(foldClashes(panels, .002, { planeTol: .002, insideMargin: .01 }))).toEqual([]);
});
