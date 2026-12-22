import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import { buttonholeDetails, buttonholeMarks } from '@/components/editor/buttonholeMeasurements';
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
import { convertFlaps } from './flaps';
import { generateDieline, newBoxParams, resolveFlaps, union } from './index';
import profiles from './reference/buttonhole-cream-10201103-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const slug = 'buttonhole-face-cream-box';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
const checkedMotions = new Set<string>();
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

it('10201103 covers each stock selection and retains the snap lock closure', () => {
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(profiles).filter(k => !k.startsWith('corrugated-custom-')).sort());
    expect(fresh.options).toEqual({ bottom: 'snap-lock', buttonholeFaceCream: true });
    expect(catalogueMeasurement(seed, slug)?.material).toBe('white-350g');
    expect([fresh.length, fresh.width, fresh.depth, fresh.thickness]).toEqual([75, 75, 60, .5]);
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(fresh.measuredPaperPreset).toBe(true);
    for (const grade of ['white-custom', 'kraft-custom', 'art-custom']) {
        expect(catalogueCaliper({ ...fresh, thickness: .32 }, grade)).toBe(.5);
    }
    const inches: BoxParams = {
        ...fresh, unit: 'in', length: 2.9528, width: 2.9528, depth: 2.3622, thickness: .0197,
        flapSizes: convertFlaps(fresh.flapSizes!, 'mm', 'in'),
    };
    const inchSheet = generateDieline(drawingForMaterial(inches, 'white-350g'));
    expect(inchSheet.cutPath).toBe(generateDieline(drawingForMaterial(fresh, 'white-350g')).cutPath);
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    expect(catalogueMeasurement(seed, 'snap-lock-bottom-box')).toBeUndefined();
    for (const p of [
        { ...seed, length: 75 }, { ...seed, thickness: .5 }, { ...seed, width: 60, depth: 155 },
        { ...seed, flapSizes: { ...seed.flapSizes, glue: 15 } }, { ...seed, options: { ...seed.options, window: true } },
    ]) expect(catalogueMeasurement(p, slug)).toBeUndefined();
});

it('10201103 keeps archived, resized and custom flap drawings on their existing path', () => {
    const base = drawingForMaterial(fresh, 'white-350g');
    for (const variant of [
        { ...base, length: 170 },
        { ...base, thickness: .51 },
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, length: 80 },
        { ...base, measuredPaperPreset: undefined },
        { ...base, options: { window: true } },
        { ...base, flapSizes: { ...base.flapSizes, glue: 15 } },
    ]) {
        const old = generateDieline({ ...variant, measuredEditorStock: undefined });
        const current = generateDieline(variant);
        expect(current.cutPath).toBe(old.cutPath);
        expect(current.creasePaths).toEqual(old.creasePaths);
        expect(current.bleedPath).toBe(old.bleedPath);
        expect(current.panels).toEqual(old.panels);
    }
});

it('10201103 recomputes the cut, bleed and closed tongue in one design', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = (['white-350g', 'corrugated-e', 'corrugated-b', 'white-350g'] as const).map(stock => {
        const row = profiles[stock];
        store.setMaterial(stock, row.t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        const p = drawingForMaterial(source.params, material);
        const sheet = generateDieline(p);
        const tuck = sheet.panels.find(q => q.id === 'top-tuck')!;
        const pose = foldShape(sheet.panels, 1).place(tuck.id, tuck.polygon[0]).point;
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, pose };
    });
    for (const i of [0, 1]) {
        expect(states[i].cut).not.toBe(states[i + 1].cut);
        expect(states[i].bleed).not.toBe(states[i + 1].bleed);
        expect(states[i].pose.distanceTo(states[i + 1].pose)).toBeGreaterThan(.1);
    }
    expect(states[3]).toEqual(states[0]);
});

it('10201103 points the dimensions at the measured crease, thumb cut and dust edges', () => {
    for (const [key, { t }] of Object.entries(profiles)) {
        const stock = key.startsWith('corrugated-custom-') ? 'corrugated-custom' : key;
        const params = drawingForMaterial({ ...fresh, thickness: t }, stock);
        const sheet = generateDieline(params);
        for (const side of ['outside', 'inside'] as const) {
            const marks = buttonholeMarks(sheet, params, side, null, ['rscSide', 'rscMain', 'tuck', 'dust']);
            for (const key of ['tuck', 'rscMain', 'rscSide', 'gableRY', 'dustLidTop', 'dustLidFoot', 'dustLidGap']) {
                const mark = marks.find(m => m.key === key)!;
                const { a, b } = mark.line!;
                expect(Math.hypot(a.x - b.x, a.y - b.y), stock + ' ' + key).toBeCloseTo(parseFloat(mark.text), 3);
            }
        }
    }
});

it('10201103 preserves the lock, tongue and slits when the bleed changes', () => {
    const p = drawingForMaterial(fresh, 'white-350g');
    const original = generateDieline(p);
    for (const bleed of [0, 6]) {
        const edited = generateDieline({ ...p, flapSizes: { ...p.flapSizes, bleed } });
        expect(edited.cutPath).toBe(original.cutPath);
        expect(edited.creasePaths).toEqual(original.creasePaths);
        expect(edited.panels).toEqual(original.panels);
        expect(edited.bleed).toBe(bleed);
        expect(Boolean(edited.bleedPath)).toBe(bleed > 0);
        expect(edited.bleedPath).not.toBe(original.bleedPath);
        expect(dielineToDxf(edited).includes('\n8\nBLEED\n')).toBe(bleed > 0);
    }
});

const faceOrder = ['back', 'side-1', 'front', 'side-2', 'top-lid', 'top-tuck', 'top-dust-1',
    'top-dust-2', 'glue', 'bottom-side-1', 'bottom-side-2', 'bottom-back', 'bottom-front'];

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
    it('10201103 Manufacture ' + key + ' exports the measured layers and closes without crossings', { timeout: 120_000 }, () => {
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
        expect(input).toEqual([75, 75, 60, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const settings = resolveFlaps(params);
        expect(settings).toMatchObject({ glue: 16, tuck: 13, dust: 37, bleed, ...row.tooling });
        expect(settings.lockOffset).toBeCloseTo(88 - row.scores[0][1], 5);
        const details = buttonholeDetails(params).flatMap(d => [d, ...(d.children ?? [])]);
        expect(Object.fromEntries(details.map(d => [d.key, d.value]))).toMatchObject({
            glue: 16, tuck: 13, dust: 37, rscMain: 19, rscSide: 18, bleed, ...row.tooling,
        });
        expect(hasCorrugatedCore(material, params.construction)).toBe(stock.startsWith('corrugated-'));
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(row.scores).toHaveLength(12);
        expect(sheet.creasePaths).toHaveLength(12);
        expect(sheet.panels).toHaveLength(14);
        expect(cuts.map(p => p.closed)).toEqual([true, false, false]);
        expect(margin).toHaveLength(1);
        expect(row.faces).toHaveLength(faceOrder.length);
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        for (const [i, id] of faceOrder.entries()) {
            const polygon = id === 'bottom-front'
                ? union([panel(id).polygon, panel('bottom-front-tab').polygon])[0] : panel(id).polygon;
            const original = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(polygon, original), maxGap(original, polygon)), id).toBeLessThan(.02);
        }
        const notch = panel('front').polygon.filter(p => p.x >= 194.5 && p.x <= 212.5);
        expect(Math.max(...notch.map(p => p.y)) - row.scores[4][1]).toBeCloseTo(9, 2);
        const slits = panel('top-lid').slits!;
        expect(slits).toHaveLength(2);
        for (const [i, slit] of slits.entries()) {
            const tip = cuts[i + 1].points.at(-1)!;
            expect(Math.hypot(tip.x - slit.b.x, tip.y - slit.b.y)).toBeLessThan(.001);
        }
        expect(panel('bottom-front-tab').faceOf).toBe('bottom-front');
        expect(panel('bottom-front-tab').hingeKind).toBe('bend');
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const progress of [0, .25, .5, .625, .75, .95, 1]) {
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
        for (const id of ['bottom-back', 'bottom-side-1', 'bottom-side-2', 'bottom-front', 'bottom-front-tab']) {
            const z = panel(id).polygon.map(q => folded.place(id, q).point.z);
            expect(Math.max(...z) - Math.min(...z)).toBeLessThan(.001);
            expect(z[0] - row.scores[0][1]).toBeCloseTo(params.depth, 5);
        }
        expect(panel('top-tuck').foldAngle).toBe(90);
        const lidPositions = panel('top-lid').polygon.map(q => folded.place('top-lid', q).point.z);
        expect(Math.max(...lidPositions) - Math.min(...lidPositions)).toBeLessThan(.001);
        expect(lidPositions[0]).toBeCloseTo(row.scores[0][1], 5);
        const maxErrorMm = layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
        if (extra) return;
        const otherBleeds = [];
        if (key === 'white-350g') {
            const file = 'buttonhole-face-cream-10201103-75x75x60-white-350g-0.5mm-reference.dxf';
            const native = readFileSync('resources/js/fixtures/dielines/' + file, 'utf8');
            const archived = generateDieline({ ...params, flapSizes: { ...params.flapSizes, bleed: 5 } });
            expect(archived.cutPath).toEqual(sheet.cutPath);
            expect(archived.creasePaths).toEqual(sheet.creasePaths);
            expect(archived.bleed).toBe(5);
            otherBleeds.push({ input, mode: 'Manufacture', bleed: 5, test: 'cream10201103Editor.test.ts',
                maxErrorMm: layersFor(native, dielineToDxf(archived), row.w, row.h) });
        }
        proofs['10201103/' + slug + '/' + stock] = {
            ...(otherBleeds.length ? { otherBleeds } : {}),
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'cream10201103Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.CREAM_REPORT) writeFileSync(process.env.CREAM_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
