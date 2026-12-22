import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams, Pt } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { generateDieline, newBoxParams, resolveFlaps, union } from './index';
import profiles from './reference/snap-102010-editor.json';

const slug = 'snap-lock-bottom-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

it('102010 covers each stock selection and retains the snap lock closure', () => {
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(profiles).filter(k => !k.startsWith('corrugated-custom-')).sort());
    expect(fresh.options).toEqual({ bottom: 'snap-lock' });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(fresh.snapLock102010).toBe(true);
});

it('102010 keeps archived, resized and custom flap drawings on their existing path', () => {
    const base = drawingForMaterial(fresh, 'white-350g');
    for (const variant of [
        { ...base, length: 170 },
        { ...base, thickness: .51 },
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, snapLock102010: undefined },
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

it('102010 recomputes the cut, bleed and closed tongue in one design', () => {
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

it('102010 preserves the lock, tongue and slits when the bleed changes', () => {
    const p = drawingForMaterial(fresh, 'white-350g');
    const original = generateDieline(p);
    for (const bleed of [0, 6]) {
        const edited = generateDieline({ ...p, flapSizes: { standard: true, bleed } });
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

function outlineError(points: Pt[], polygon: Pt[]) {
    let max = 0;
    for (const p of points) {
        let min = Infinity, a = polygon.at(-1)!;
        for (const b of polygon) {
            const dx = b.x - a.x, dy = b.y - a.y;
            const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            min = Math.min(min, (p.x - a.x - dx * t) ** 2 + (p.y - a.y - dy * t) ** 2);
            a = b;
        }
        max = Math.max(max, min);
    }
    return Math.sqrt(max);
}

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
    it('102010 Manufacture ' + key + ' exports the measured layers and closes without crossings', { timeout: 60_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        // The December 21 Art custom fixture was manually set to 0.5 mm.
        const t = extra || stock === 'art-custom' ? row.t : catalogueCaliper(fresh, stock, choice.thicknessMm)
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
        expect(input).toEqual([120.6, 60.6, 161.1, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const settings = resolveFlaps(params);
        expect(settings).toMatchObject({ glue: 16, tuck: 15, dust: 38, bleed });
        expect(settings.lockOffset).toBeCloseTo(75.6 - row.scores[0][1], 5);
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
            expect(Math.max(outlineError(polygon, original), outlineError(original, polygon)), id).toBeLessThan(.02);
        }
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
        expect(summariseClashes(foldClashes(sheet.panels, .01, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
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
        proofs['102010/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'snap102010Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.SNAP_REPORT) writeFileSync(process.env.SNAP_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
