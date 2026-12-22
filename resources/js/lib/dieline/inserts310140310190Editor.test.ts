import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, DielineResult } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { isPanelJoin, panelEdgeJoins } from '../three/edgeExposure';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { hasCorrugatedCore, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { generateDieline, newBoxParams } from './index';
import references from './reference/inserts-310140-310190-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
type Reference = (typeof references)[keyof typeof references];
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

const faces = {
    310140: ['top', 'shelf', 'back', 'front', 'side-left', 'side-right', 'pocket-back', 'pocket-front',
        'pocket-left', 'pocket-right', 'leg', 'riser'],
    310190: ['tuck', 'front', 'lid', 'side-left', 'side-left-flap', 'side-right', 'side-right-flap',
        'back', 'base', 'end-left-wall', 'end-right-wall', 'end-left-top', 'end-right-top',
        'end-left-foot', 'end-left-inner', 'end-right-foot', 'end-right-inner'],
};

function compare(sheet: DielineResult, row: Reference) {
    const cuts = sampleSvg(row.cut);
    expect(cuts).toHaveLength(row.material === 'white-350g' ? 8 : 1);
    const source = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
    const result = compareDielineDxf(source, dielineToDxf(sheet), .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
        expect(size.width).toBeCloseTo(row.w, 5);
        expect(size.height).toBeCloseTo(row.h, 5);
    }
    const layers = result.layers as Record<string, Layer>;
    return Object.fromEntries(['cut', 'crease', 'bleed'].map(key => {
        const layer = layers[key];
        expect(layer.status, key + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [key, Math.ceil(max * 1e6) / 1e6];
    }));
}

// Check that each side of each E-flute crease suppresses flute texture.
// The short knife returns at the ends of the lid scores remain cut edges.
function checkJoins(root: FoldNode, row: Reference) {
    const scores = row.scores.map(([x1, y1, x2, y2]) => ({ a: { x: x1, y: y1 }, b: { x: x2, y: y2 } }));
    let joined = 0;
    const inspect = (node: FoldNode) => {
        const { polygon } = node.panel;
        const seams = panelEdgeJoins(node);
        polygon.forEach((a, index) => {
            const b = polygon[(index + 1) % polygon.length];
            const scored = isPanelJoin(a, b, scores);
            expect(isPanelJoin(a, b, seams), node.panel.id).toBe(scored);
            if (scored) joined++;
        });
        node.children.forEach(inspect);
    };
    inspect(root);
    expect(joined).toBe(2 * scores.length);
}

function checkFold(sheet: DielineResult, row: Reference) {
    const tree = buildFoldTree(sheet.panels);
    expect(tree).toHaveLength(1);
    const support = row.material === 'white-350g';
    if (!support) checkJoins(tree[0], row);
    let worst = 0;
    for (let i = 0; i <= 500; i++) {
        const matrices = panelMatrices(tree, i / 500);
        for (const p of sheet.panels) {
            if (!p.hinge || !p.parentId) continue;
            for (const tip of [p.hinge.a, p.hinge.b]) {
                const a = toWorld(tip).applyMatrix4(matrices.get(p.id)!);
                const b = toWorld(tip).applyMatrix4(matrices.get(p.parentId)!);
                worst = Math.max(worst, a.distanceTo(b));
            }
        }
    }
    expect(worst).toBeLessThan(1e-6);
    expect(summariseClashes(foldClashes(sheet.panels, .002, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
    const closed = panelMatrices(tree, 1);
    const y = (id: string, x: number, z: number) => toWorld({ x, y: z }).applyMatrix4(closed.get(id)!).y;
    if (support) {
        expect(y('shelf', 100, 50)).toBeCloseTo(-25.3, 5);
        expect(y('leg', 100, 0)).toBeCloseTo(-50.3, 5);
        expect(y('pocket-back', 120, 241.5)).toBeCloseTo(-24.8, 5);
    } else {
        expect(y('end-left-foot', 0, 500)).toBeCloseTo(1.5, 5);
        expect(y('end-right-foot', 703, 500)).toBeCloseTo(1.5, 5);
        expect(y('tuck', 350, 0)).toBeCloseTo(-1.5, 5);
    }
}

for (const id of ['310140', '310190'] as const) {
    const row = references[id];
    const { slug, material: stock, input } = row;
    const seed = earlier[slug as keyof typeof earlier] as BoxParams;
    const initial = catalogueMeasurement(seed, slug)!;
    const fresh = newBoxParams(initial.params);
    const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

    it(id + ' leaves saved, resized and unmeasured custom drawings on their original geometry', { timeout: 60_000 }, () => {
        expect(catalogueMeasurement(seed, 'another-template')).toBeUndefined();
        expect(catalogueMeasurement({ ...seed, thickness: .75 }, slug)).toBeUndefined();
        expect(catalogueMeasurement({ ...seed, length: 250 }, slug)).toBeUndefined();
        expect(drawingForMaterial(seed, stock)).toEqual(seed);
        for (const params of [
            { ...fresh, measuredPaperPreset: undefined }, { ...fresh, width: 125 },
            { ...fresh, thickness: .75 }, { ...fresh, flapSizes: { bleed: 4 } },
        ]) {
            const saved = { ...params, measuredPaperPreset: undefined };
            expect(generateDieline(drawingForMaterial(params, stock))).toEqual(generateDieline(saved));
        }
        const custom = id === '310140' ? 'white-custom' : 'corrugated-custom';
        const thickness = id === '310140' ? .473 : 1.437;
        expect(generateDieline(drawingForMaterial({ ...fresh, thickness }, custom))).toEqual(generateDieline({ ...seed, thickness }));
    });

    it(id + ' reselects the Manufacture drawing after switching to White 210', { timeout: 60_000 }, () => {
        expect(initial.material).toBe(stock);
        expect(choices).toHaveLength(id === '310140' ? 20 : 31);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, material: stock, source: { kind: 'parametric', params: fresh } });
        const select = (name: string) => {
            const choice = choices.find(item => item.value === name)!;
            const t = catalogueCaliper(fresh, name, choice.thicknessMm)!;
            store.setMaterial(name, t);
            const { source, material } = useEditorStore.getState().design;
            if (source.kind !== 'parametric') throw new Error('Expected a parametric insert');
            expect(source.params.thickness).toBe(t);
            expect(source.params.construction).toBe('folding');
            expect(material).toBe(name);
            const params = drawingForMaterial(source.params, material);
            expect(isManufactureTemplate(params, material)).toBe(true);
            return generateDieline(params);
        };
        const start = generateDieline(drawingForMaterial(fresh, stock));
        const inch = (mm: number) => Number((mm / 25.4).toFixed(4));
        const inchInput: BoxParams = {
            ...fresh, unit: 'in', length: inch(fresh.length), width: inch(fresh.width),
            depth: inch(fresh.depth), thickness: inch(fresh.thickness),
        };
        expect(generateDieline(drawingForMaterial(inchInput, stock))).toEqual(start);
        const alternate = select('white-210g');
        expect(alternate.cutPath).not.toBe(start.cutPath);
        expect(alternate.panels).not.toEqual(start.panels);
        expect(alternate.dxfBleed).toBe(true);
        const sheet = select(stock);
        expect(sheet).toEqual(start);
    });

    it(id + ' checks the original Manufacture drawing and folds', { timeout: 60_000 }, () => {
        const sheet = generateDieline(drawingForMaterial(fresh, stock));
        const [length, width, depth, thickness] = input;
        expect(sheet.sizes?.knife).toEqual({ length, width, depth });
        expect(sheet.sizes?.foldOffset).toBe(thickness);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        expect(hasCorrugatedCore(stock, fresh.construction)).toBe(id === '310190');
        expect(sheet.creasePaths).toHaveLength(row.scores.length);
        expect(sheet.panels).toHaveLength(row.faces.length);
        for (const [i, name] of faces[id].entries()) {
            const polygon = sheet.panels.find(p => p.id === name)!.polygon;
            const outline = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(outline, polygon), maxGap(polygon, outline)), name).toBeLessThan(.02);
        }
        checkFold(sheet, row);
        const maxErrorMm = compare(sheet, row);
        report[id + '/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed: row.bleedMm,
            source: 'editor-svg', test: 'inserts310140310190Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.INSERTS_REPORT) writeFileSync(process.env.INSERTS_REPORT, JSON.stringify(report, null, 2) + '\n');
});
