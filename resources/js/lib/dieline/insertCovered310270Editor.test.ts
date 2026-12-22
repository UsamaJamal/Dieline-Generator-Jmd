import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { isPanelJoin, panelEdgeJoins } from '../three/edgeExposure';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { hasCorrugatedCore, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { generateDieline, newBoxParams } from './index';
import rows from './reference/insert-covered-310270-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const row = rows['310270'];
const slug = 'custom-dimensions-inserts-dividers-full-covered';
const seed = earlier[slug] as BoxParams;
const initial = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(initial.params);
const stock = 'corrugated-e';
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);
const sheet = generateDieline(drawingForMaterial(fresh, stock));
const tree = buildFoldTree(sheet.panels);
const cuts = sampleSvg(row.cut);
const faceIds = [
    'base', 'end-left-band', 'end-left-strip', 'end-left-wall', 'end-right-band', 'end-right-strip',
    'end-right-wall', 'wall-1', 'wall-2', ...[1, 2].flatMap(n => ['cover-' + n,
        ...['left', 'right'].flatMap(side => ['band', 'top', 'inner', 'foot'].map(q => ['cover', n, side, q].join('-')))]),
];

it('310270 only selects the captured E-flute profile on the fresh 302 × 202 × 62 mm preset', { timeout: 60_000 }, () => {
    expect(row.slug).toBe(slug);
    expect(row.input).toEqual([fresh.length, fresh.width, fresh.depth, fresh.thickness]);
    expect(row.material).toBe(stock);
    expect(initial.material).toBe(stock);
    expect(choices).toHaveLength(21);
    expect(catalogueMeasurement(seed, 'unrelated')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, depth: 60 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, stock)).toEqual(seed);
    for (const variant of [seed, { ...fresh, length: 300 }, { ...fresh, thickness: 1.6 }, { ...fresh, flapSizes: { bleed: 6 } }]) {
        const saved = { ...variant, measuredPaperPreset: undefined };
        expect(generateDieline(drawingForMaterial(variant, stock))).toEqual(generateDieline(saved));
    }
    const custom = { ...fresh, thickness: 1.4 };
    expect(generateDieline(drawingForMaterial(custom, 'corrugated-custom'))).toEqual(generateDieline({ ...seed, thickness: 1.4 }));
    const inch: BoxParams = { ...fresh, unit: 'in', length: 11.8898, width: 7.9528, depth: 2.4409, thickness: .0591 };
    expect(generateDieline(drawingForMaterial(inch, stock))).toEqual(sheet);
});

it('310270 switches to White 350 and restores the E-flute slots, caliper and fold sequence', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: stock, source: { kind: 'parametric', params: fresh } });
    for (const name of ['white-350g', stock]) {
        const choice = choices.find(item => item.value === name)!;
        store.setMaterial(name, catalogueCaliper(fresh, name, choice.thicknessMm)!);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric insert');
        expect(material).toBe(name);
        expect(source.params.construction).toBe('folding');
        expect(source.params.thickness).toBe(name === stock ? 1.5 : .5);
        expect(isManufactureTemplate(source.params, material)).toBe(true);
        expect(hasCorrugatedCore(material, source.params.construction)).toBe(name === stock);
        const result = generateDieline(drawingForMaterial(source.params, material));
        if (name === stock) expect(result).toEqual(sheet);
        else {
            expect(result.cutPath).not.toBe(sheet.cutPath);
            expect(result.panels).not.toEqual(sheet.panels);
            expect(result.dxfBleed).toBe(true);
        }
    }
});

it('310270 reproduces 27 faces, four open slots and both joined sides of each score', () => {
    expect(sheet.panels).toHaveLength(27);
    expect(cuts.map(c => c.closed)).toEqual([true, true, true, true, true]);
    expect(sheet.creasePaths).toHaveLength(30);
    expect(tree).toHaveLength(1);
    for (const [i, id] of faceIds.entries()) {
        const panel = sheet.panels.find(p => p.id === id)!;
        const outline = sampleSvg(row.faces[i])[0].points;
        expect(Math.max(maxGap(outline, panel.polygon), maxGap(panel.polygon, outline)), id).toBeLessThan(.001);
        expect(panel.holes).toBeUndefined();
    }
    const scores = row.scores.map(([x, y, u, v]) => ({ a: { x, y }, b: { x: u, y: v } }));
    let joined = 0;
    const inspect = (node: FoldNode) => {
        const polygon = node.panel.polygon;
        const seams = panelEdgeJoins(node);
        polygon.forEach((a, i) => {
            const b = polygon[(i + 1) % polygon.length];
            const scored = isPanelJoin(a, b, scores);
            expect(isPanelJoin(a, b, seams), node.panel.id).toBe(scored);
            if (scored) joined++;
        });
        node.children.forEach(inspect);
    };
    inspect(tree[0]);
    expect(joined).toBe(60);
});

it('310270 guides all four tabs through separate slots without crossing the covers', { timeout: 60_000 }, () => {
    expect(summariseClashes(foldClashes(sheet.panels, .001, { planeTol: .01, insideMargin: .025 }))).toEqual([]);
    const entered = new Set<string>();
    let gap = 0;
    for (let i = 0; i <= 1000; i++) {
        const matrices = panelMatrices(tree, i / 1000);
        for (const p of sheet.panels) {
            if (!p.parentId || !p.hinge) continue;
            for (const edge of [p.hinge, ...(p.creases ?? [])]) {
                for (const tip of [edge.a, edge.b]) {
                    const a = toWorld(tip).applyMatrix4(matrices.get(p.id)!);
                    const b = toWorld(tip).applyMatrix4(matrices.get(p.parentId)!);
                    gap = Math.max(gap, a.distanceTo(b));
                }
            }
        }
        if (i < 800) continue;
        for (const [index, path] of cuts.slice(1).entries()) {
            const side = index % 2 ? 'right' : 'left';
            const n = index < 2 ? 2 : 1;
            const key = 'cover-' + n + '-' + side + '-top';
            const slot = matrices.get(key)!.clone().invert();
            const wall = sheet.panels.find(p => p.id === 'end-' + side + '-wall')!;
            const xs = path.points.map(p => p.x), ys = path.points.map(p => p.y);
            // Project the two corners of each tab tip onto the matching
            // slot's plane. The slot remains clear until the tab enters it.
            for (const tip of wall.polygon.slice(n === 1 ? 3 : 7, n === 1 ? 5 : 9)) {
                const point = toWorld(tip).applyMatrix4(matrices.get(wall.id)!);
                const local = point.applyMatrix4(slot);
                if (i === 1000) expect(local.y).toBeCloseTo(1.5, 6);
                if (local.y < 0) continue;
                expect(-local.x).toBeGreaterThan(Math.min(...xs));
                expect(-local.x).toBeLessThan(Math.max(...xs));
                expect(local.z).toBeGreaterThan(Math.min(...ys));
                expect(local.z).toBeLessThan(Math.max(...ys));
                entered.add(key);
            }
        }
    }
    expect(gap).toBeLessThan(1e-6);
    expect(entered.size).toBe(4);
});

it('310270 E-flute DXF matches measured cuts, interrupted scores and the 5 mm bleed', () => {
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.bleed).toBe(row.bleedMm);
    const source = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
    const result = compareDielineDxf(source, dielineToDxf(sheet), .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
        expect(size.width).toBeCloseTo(row.w, 5);
        expect(size.height).toBeCloseTo(row.h, 5);
    }
    const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(key => {
        const layer = result.layers[key];
        expect(layer.status, key + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [key, Math.ceil(max * 1e6) / 1e6];
    }));
    const report = { ['310270/' + slug + '/' + stock]: {
        input: row.input, mode: 'Manufacture', bleed: row.bleedMm,
        source: 'editor-svg', test: 'insertCovered310270Editor.test.ts', maxErrorMm,
    } };
    if (process.env.FULL_COVERED_REPORT) writeFileSync(process.env.FULL_COVERED_REPORT, JSON.stringify(report, null, 2) + '\n');
});
