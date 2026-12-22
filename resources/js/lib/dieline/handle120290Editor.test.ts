import { Vector3 } from 'three';
import demo from '@/fixtures/dielines/tray-handles-120290-demo.json';
import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly } from '../three/assembly';
import { assemblyEdgeCoverage, isPanelJoin, panelEdgeJoins } from '../three/edgeExposure';
import { buildFoldTree, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { clampThickness, hasCorrugatedCore, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { generateDieline, newBoxParams } from './index';
import profiles from './reference/tray-handles-120290-editor.json';
import { handle120290Profile } from './styles/handle120290Editor';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const slug = 'tray-boxes-handle';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
const checkedMotions = new Set<string>();
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

const measuredStocks = [
    'art-200g', 'art-350g', 'art-custom',
    'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom',
    'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
    'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
];

it('120290 keeps all 18 choices and limits measured drawings to the recorded samples', { timeout: 60_000 }, () => {
    expect(grades.map(g => g.value).sort()).toEqual([...measuredStocks].sort());
    expect(Object.keys(profiles).sort()).toEqual([...measuredStocks, 'art-custom-0.5', 'corrugated-custom-2'].sort());
    for (const stock of measuredStocks) {
        const sample = profiles[stock as keyof typeof profiles];
        const edited = drawingForMaterial({ ...fresh, thickness: sample.t + .01 }, stock);
        expect(handle120290Profile(edited)).toBeUndefined();
        expect(handle120290Profile({ ...edited, measuredPaperPreset: undefined, thickness: sample.t })).toBeUndefined();
    }
    expect(catalogueMeasurement(seed, slug)?.material).toBe('white-350g');
    expect(fresh).toMatchObject({ length: 90.6, width: 60.6, depth: 40.6, thickness: .5, measuredPaperPreset: true });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 2, fixed: false });
    expect(catalogueMeasurement(seed, 'unrelated')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, length: 122 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, thickness: .35 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { bleed: 6 } }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    const inches: BoxParams = {
        ...fresh, unit: 'in', length: 3.5669, width: 2.3858, depth: 1.5984, thickness: .0197,
    };
    const inchSheet = generateDieline(drawingForMaterial(inches, 'white-350g'));
    expect(inchSheet.cutPath).toBe(generateDieline(drawingForMaterial(fresh, 'white-350g')).cutPath);
});

it('120290 matches all 13 closed transforms in the white 350 gsm demo', { timeout: 60_000 }, () => {
    const sheet = generateDieline(drawingForMaterial(fresh, 'white-350g'));
    const matrices = panelMatrices(buildFoldTree(sheet.panels), 1);
    expect([sheet.overallSize.width, sheet.overallSize.height]).toEqual(demo.sheet);
    expect(fresh.thickness).toBe(demo.caliper);
    expect([...matrices.keys()].sort()).toEqual(Object.keys(demo.faces).sort());
    for (const [id, { normal, xAxis, yAxis, origin }] of Object.entries(demo.faces)) {
        const matrix = matrices.get(id)!;
        const actual = new Vector3(0, 1, 0).transformDirection(matrix);
        const degrees = actual.angleTo(new Vector3().fromArray(normal)) * 180 / Math.PI;
        expect(degrees, id).toBeLessThan(.001);
        // The demo extrudes each 0.5 mm face from the outer surface.
        // Compare both transforms at the midplane of the board.
        const panel = sheet.panels.find(p => p.id === id)!;
        const dx = new Vector3().fromArray(xAxis);
        const dy = new Vector3().fromArray(yAxis);
        let maxGapMm = 0;
        for (const point of [...panel.polygon, ...(panel.holes?.flat() ?? [])]) {
            const target = new Vector3().fromArray(origin)
                .addScaledVector(dx, point.x).addScaledVector(dy, point.y);
            maxGapMm = Math.max(maxGapMm, target.distanceTo(toWorld(point).applyMatrix4(matrix)));
        }
        expect(maxGapMm, id).toBeLessThan(.001);
    }
});

it('120290 keeps the original parametric drawings for saved or edited settings', { timeout: 60_000 }, () => {
    const base = drawingForMaterial(fresh, 'white-350g');
    expect(handle120290Profile(base)).toBe(profiles['white-350g']);
    for (const variant of [
        seed,
        { ...base, length: 170 },
        { ...base, thickness: .51 },
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, measuredPaperPreset: undefined },
        { ...base, options: { window: true } },
        { ...base, flapSizes: { bleed: 6 } },
    ]) {
        expect(handle120290Profile(variant)).toBeUndefined();
    }
    const edited = { ...base, length: 170 };
    const old = generateDieline({ ...edited, measuredEditorStock: undefined, measuredPaperPreset: undefined });
    expect(generateDieline(edited)).toEqual(old);
});

it.each([
    ['white-400g', 'white-custom', .5],
    ['kraft-350g', 'kraft-custom', .5],
    ['art-350g', 'art-custom', .2],
] as const)('120290 starts custom stock at the captured caliper after %s and preserves manual edits', (from, stock, expected) => {
    const previous = { ...fresh, thickness: profiles[from].t };
    expect(catalogueCaliper(previous, stock)).toBe(expected);
    expect(catalogueCaliper(seed, stock)).toBeUndefined();
    const manual = drawingForMaterial(previous, stock);
    expect(manual.thickness).toBe(profiles[from].t);
    expect(handle120290Profile(manual)).toBeUndefined();
});

it('120290 changes from slits to rounded slots on manual 0.5 mm Art paper', () => {
    const art = (thickness: number) => handle120290Profile(drawingForMaterial({ ...fresh, thickness }, 'art-custom'));
    expect(art(.2)).toMatchObject({ w: 298.2, slit: true });
    expect(art(.5)).toMatchObject({ w: 297.8, slit: false });
    expect(art(.499)).toBeUndefined();
    expect(art(.32)).toBeUndefined();
});

it('120290 changes tab cuts, hinge positions and bleed on a stock switch', { timeout: 60_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'white-350g', source: { kind: 'parametric', params: fresh } });
    const states = (['white-350g', 'white-210g', 'kraft-120g', 'white-350g'] as const).map(stock => {
        store.setMaterial(stock, profiles[stock].t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        expect(material).toBe(stock);
        expect(source.params.thickness).toBe(profiles[stock].t);
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        const tab = sheet.panels.find(q => q.id === 'left-tab')!;
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, hinge: tab.hinge };
    });
    for (const i of [0, 1]) {
        expect(states[i].cut).not.toBe(states[i + 1].cut);
        expect(states[i].bleed).not.toBe(states[i + 1].bleed);
        expect(states[i].hinge).not.toEqual(states[i + 1].hinge);
    }
    expect(states[3]).toEqual(states[0]);
});

const faceOrder = ['base', 'left', 'right', 'left-tab', 'right-tab', 'upper-cover', 'upper-right-gusset',
    'upper-left-gusset', 'upper-handle', 'lower-cover', 'lower-handle', 'lower-left-gusset', 'lower-right-gusset'];

function layersFor(ref: string, dxf: string, w: number, h: number) {
    const result = compareDielineDxf(ref, dxf, .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
        expect(size.width).toBeCloseTo(w, 2);
        expect(size.height).toBeCloseTo(h, 2);
    }
    const layers = result.layers as Record<string, Layer>;
    return Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
        const layer = layers[name];
        expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [name, Math.ceil(max * 1e6) / 1e6];
    }));
}

for (const [key, row] of Object.entries(profiles)) {
    const extra = key.includes('-custom-');
    const stock = extra ? key.slice(0, key.lastIndexOf('-')) : key;
    it('120290 Manufacture ' + key + ' exports the measured layers and closes without crossings', { timeout: 120_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const t = extra ? row.t : catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        const params = drawingForMaterial(source.params, material);
        expect(handle120290Profile(params)).toBe(row);
        if (extra) expect(handle120290Profile({ ...params, measuredEditorStock: key })).toBeUndefined();
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect(params.measuredEditorStock).toBe(stock);
        expect(params.construction).toBe('folding');
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([90.6, 60.6, 40.6, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(sheet.dxfBleed).toBe(true);
        expect(formatSheetStatSize(slug, sheet.overallSize)).toBe(row.w + ' × ' + row.h);
        expect(hasCorrugatedCore(material, params.construction)).toBe(stock.startsWith('corrugated-'));
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(row.scores).toHaveLength(16);
        expect(sheet.creasePaths).toHaveLength(16);
        expect(sheet.panels).toHaveLength(13);
        expect(cuts.map(p => p.closed)).toEqual([true, true, true]);
        expect(margin).toHaveLength(1);
        expect(row.faces).toHaveLength(faceOrder.length);
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        if (stock.startsWith('corrugated-')) {
            const flat = buildAssembly(params.style, sheet, 0, t);
            expect(flat[0].plainEdges).toBeFalsy();
            const covered = assemblyEdgeCoverage(flat, t).get(flat[0].key)!;
            for (const id of ['upper-handle', 'lower-handle']) {
                const hole = panel(id).holes![0];
                const cx = row.w / 2, cy = id === 'upper-handle' ? 36 : row.h - 36;
                for (let j = 0; j < hole.length; j += 32) {
                    const a = hole[j], b = hole[j + 1];
                    // The exposed cut looks inward at the hole. Sheet x
                    // is reversed in the scene.
                    expect(covered(id, a, b, (a.x - cx) / 25, (cy - a.y) / 25)).toBe(false);
                }
            }
        }
        for (const [i, id] of faceOrder.entries()) {
            const { polygon, slits } = panel(id);
            const outline = sampleSvg(row.faces[i])[0].points;
            // A slit has two coincident sides in the source outline. The
            // local flat knife draws it once and the face has no hole.
            const path = [...polygon];
            for (const { a, b } of slits ?? []) {
                const at = path.findIndex(q => Math.hypot(q.x - a.x, q.y - a.y) < .001);
                expect(at).toBeGreaterThanOrEqual(0);
                path.splice(at + 1, 0, b, a);
            }
            expect(Math.max(maxGap(path, outline), maxGap(outline, path)), id).toBeLessThan(.02);
        }
        for (const [i, id] of ['upper-handle', 'lower-handle'].entries()) {
            const hole = panel(id).holes![0];
            const target = cuts[i + 1].points;
            expect(Math.max(maxGap(hole, target), maxGap(target, hole)), id).toBeLessThan(.02);
        }
        expect(sheet.panels.flatMap(p => p.slits ?? [])).toHaveLength(row.slit ? 2 : 0);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        // Both sides of the four extra wall-to-gusset joints must be
        // treated as scored even though they are outside the fold tree.
        const scores = row.scores.map(([x, y, u, v]) => ({ a: { x, y }, b: { x: u, y: v } }));
        let joined = 0;
        const inspect = (node: FoldNode) => {
            const joins = panelEdgeJoins(node);
            const polygon = node.panel.polygon;
            for (let j = 0; j < polygon.length; j++) {
                const a = polygon[j], b = polygon[(j + 1) % polygon.length];
                if (Math.hypot(a.x - b.x, a.y - b.y) < .05) continue;
                const scored = isPanelJoin(a, b, scores);
                if (isPanelJoin(a, b, joins) !== scored) throw new Error('Incorrect edge on ' + node.panel.id);
                if (scored) joined++;
            }
            node.children.forEach(inspect);
        };
        inspect(tree[0]);
        expect(joined).toBe(32);
        let gap = 0;
        for (let i = 0; i <= 200; i++) {
            const matrices = panelMatrices(tree, i / 200);
            expect(matrices.size).toBe(13);
            for (const gusset of sheet.panels.filter(p => p.id.endsWith('gusset'))) {
                const wall = gusset.id.includes('left') ? 'left' : 'right';
                const line = gusset.creases![0];
                for (const tip of [line.a, line.b]) {
                    const a = toWorld(tip).applyMatrix4(matrices.get(gusset.id)!);
                    const b = toWorld(tip).applyMatrix4(matrices.get(wall)!);
                    gap = Math.max(gap, a.distanceTo(b));
                }
            }
        }
        expect(gap).toBeLessThan(.2);
        // Several custom materials share the exact same panels, hinges
        // and animation. Only reuse a sweep if every panel field agrees.
        const motion = JSON.stringify(sheet.panels);
        if (!checkedMotions.has(motion)) {
            expect(summariseClashes(foldClashes(sheet.panels, .005, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
            checkedMotions.add(motion);
        }
        const maxErrorMm = layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
        if (extra) return;
        proofs['120290/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'handle120290Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.HANDLE_REPORT) writeFileSync(process.env.HANDLE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
