import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { clampThickness, hasCorrugatedCore, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { generateDieline, newBoxParams } from './index';
import profiles from './reference/hanging-display-102660-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const slug = 'hanging-display-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
const checkedMotions = new Set<string>();
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

it('102660 exposes the measured grades only for the original catalogue entry', () => {
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(profiles).filter(k => !k.startsWith('corrugated-custom-')).sort());
    expect(catalogueMeasurement(seed, slug)?.material).toBe('white-350g');
    expect(fresh).toMatchObject({ length: 120, width: 40, depth: 180, thickness: .5, measuredPaperPreset: true });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(catalogueMeasurement(seed, 'unrelated')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, length: 122 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, thickness: .35 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { bleed: 6 } }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    const inches: BoxParams = {
        ...fresh, unit: 'in', length: 4.7244, width: 1.5748, depth: 7.0866, thickness: .0197,
    };
    const inchSheet = generateDieline(drawingForMaterial(inches, 'white-350g'));
    expect(inchSheet.cutPath).toBe(generateDieline(drawingForMaterial(fresh, 'white-350g')).cutPath);
});

it('102660 preserves the established fold order and layer assignments', () => {
    const legacy = generateDieline(seed);
    const measured = generateDieline(drawingForMaterial(fresh, 'white-350g'));
    const settings = (sheet: typeof measured) => sheet.panels.map(({
        id, parentId, foldAngle, foldStage, foldCurve, foldFollow, stackLayer, side,
    }) => ({ id, parentId, foldAngle, foldStage, foldCurve, foldFollow, stackLayer, side }));
    expect(settings(measured)).toEqual(settings(legacy));
    expect(measured.sizes).toEqual(legacy.sizes);
});

it('102660 keeps the original parametric drawings for saved or edited settings', () => {
    const base = drawingForMaterial(fresh, 'white-350g');
    for (const variant of [
        { ...base, length: 170 },
        { ...base, thickness: .51 },
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, measuredPaperPreset: undefined },
        { ...base, options: { window: true } },
        { ...base, flapSizes: { bleed: 6 } },
    ]) {
        const old = generateDieline({ ...variant, measuredEditorStock: undefined, measuredPaperPreset: undefined });
        expect(generateDieline(variant)).toEqual(old);
    }
});

it('102660 changes the locks, bleed and folded end depth on a stock switch', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'white-350g', source: { kind: 'parametric', params: fresh } });
    const states = (['white-350g', 'corrugated-e', 'corrugated-b', 'white-350g'] as const).map(stock => {
        store.setMaterial(stock, profiles[stock].t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        const tuck = sheet.panels.find(q => q.id === 'end-left-tuck')!;
        const depth = foldShape(sheet.panels, 1).place(tuck.id, tuck.hinge!.a).point.y;
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, depth };
    });
    for (const i of [0, 1]) {
        expect(states[i].cut).not.toBe(states[i + 1].cut);
        expect(states[i].bleed).not.toBe(states[i + 1].bleed);
        expect(states[i].depth).toBeGreaterThan(states[i + 1].depth);
    }
    expect(states[3]).toEqual(states[0]);
});

const faceOrder = ['end-right', 'end-right-tuck', 'end-left', 'end-left-tuck', 'top', 'dust-top-left',
    'dust-top-right', 'bottom', 'dust-bottom-right', 'dust-bottom-left', 'front', 'back', 'back-tuck', 'hang-tab'];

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
    const extra = key.startsWith('corrugated-custom-');
    const stock = extra ? 'corrugated-custom' : key;
    it('102660 Manufacture ' + key + ' exports the measured layers and closes without crossings', { timeout: 120_000 }, () => {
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
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect(params.measuredEditorStock).toBe(stock);
        expect(params.construction).toBe('folding');
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([120, 40, 180, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(sheet.dxfBleed).toBe(true);
        expect(sheet.sizes?.knife).toEqual({ length: 120, width: 40, depth: 180 });
        expect(sheet.sizes?.foldOffset).toBe(row.t);
        expect(formatSheetStatSize(slug, sheet.overallSize)).toBe(row.w + ' × ' + row.h);
        expect(hasCorrugatedCore(material, params.construction)).toBe(stock.startsWith('corrugated-'));
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(row.scores).toHaveLength(13);
        expect(sheet.creasePaths).toHaveLength(13);
        expect(sheet.panels).toHaveLength(14);
        expect(cuts.map(p => p.closed)).toEqual([true, false, false, false, false, true]);
        expect(margin).toHaveLength(1);
        expect(row.faces).toHaveLength(faceOrder.length);
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        for (const [i, id] of faceOrder.entries()) {
            const polygon = panel(id).polygon;
            const outline = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(polygon, outline), maxGap(outline, polygon)), id).toBeLessThan(.02);
        }
        const slot = panel('hang-tab').holes![0];
        const hole = cuts.at(-1)!.points;
        expect(Math.max(maxGap(slot, hole), maxGap(hole, slot))).toBeLessThan(.02);
        const slits = ['end-left', 'end-right'].flatMap(id => panel(id).slits!);
        expect(slits).toHaveLength(4);
        for (const path of cuts.filter(p => !p.closed)) {
            const tip = path.points.at(-1)!;
            expect(Math.min(...slits.map(({ b }) => Math.hypot(tip.x - b.x, tip.y - b.y)))).toBeLessThan(.001);
        }
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const progress of [0, .16, .32, .48, .62, .86, 1]) {
            const matrices = panelMatrices(tree, progress);
            expect(matrices.size).toBe(14);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        // Several custom materials share the exact same panels, hinges
        // and animation. Only reuse a sweep if every panel field agrees.
        const motion = JSON.stringify(sheet.panels);
        if (!checkedMotions.has(motion)) {
            expect(summariseClashes(foldClashes(sheet.panels, .005, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
            checkedMotions.add(motion);
        }
        const folded = foldShape(sheet.panels, 1);
        for (const id of ['back', 'hang-tab', 'end-left-tuck', 'end-right-tuck']) {
            const points = panel(id).polygon.map(p => folded.place(id, p).point);
            const expected = id === 'hang-tab' ? row.scores[11][1] - row.scores[3][1]
                : id.startsWith('end-') ? row.scores[10][0] - row.scores[1][0] : 40;
            if (panel(id).bendSpan) {
                expect(Math.min(...points.map(p => p.y)), id).toBeCloseTo(expected, 3);
                expect(Math.max(...points.map(p => p.y)), id).toBeCloseTo(39.5, 3);
            } else expect(Math.max(...points.map(p => Math.abs(p.y - expected))), id).toBeLessThan(.001);
        }
        const maxErrorMm = layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
        if (extra) return;
        proofs['102660/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'hanging102660Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.HANG_REPORT) writeFileSync(process.env.HANG_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
