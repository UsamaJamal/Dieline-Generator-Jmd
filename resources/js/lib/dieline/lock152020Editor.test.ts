import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams, Pt } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { lockFlipTopDetails } from '@/components/editor/lockFlipTopMeasurements';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { clashesAt, foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { clampThickness, registerMaterials, thicknessRange, withMaterialBoard, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { generateDieline, newBoxParams } from './index';
import profiles from './reference/lock-152020-editor.json';

const slug = 'lock-flip-top-152020';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const clearance = { planeTol: .025, insideMargin: .1 };

it('152020 supports through B without changing the 151120 ceiling', () => {
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(profiles).filter(k => !k.startsWith('corrugated-custom-')).sort());
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(thicknessRange(fresh, 'corrugated-f')?.max).toBe(1.2);
    expect(thicknessRange({ ...fresh, options: undefined }, 'corrugated-custom')?.max).toBe(1);
    expect(withMaterialBoard(fresh, 'corrugated-b').thickness).toBe(3);
    expect(withMaterialBoard(fresh, 'corrugated-e').thickness).toBe(1.5);
});

it('152020 keeps legacy, resized and edited drawings on the previous generator', () => {
    const base = drawingForMaterial(fresh, 'white-350g');
    expect(catalogueMeasurement(seed, 'flip-top-box')).toBeUndefined();
    for (const variant of [
        { ...base, length: 170 },
        { ...base, thickness: .51 },
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, measuredPaperPreset: undefined },
        { ...base, flapSizes: { ...base.flapSizes, glue: 15 } },
    ]) {
        const old = generateDieline({ ...variant, measuredPaperPreset: undefined, measuredEditorStock: undefined });
        const current = generateDieline(variant);
        expect(current.cutPath).toBe(old.cutPath);
        expect(current.creasePaths).toEqual(old.creasePaths);
        expect(current.bleedPath).toBe(old.bleedPath);
        expect(current.panels).toEqual(old.panels);
    }
});

it('152020 recomputes the flat drawing and closed tuck in one design', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = (['white-350g', 'corrugated-e', 'corrugated-b', 'white-350g'] as const).map(stock => {
        const row = profiles[stock];
        store.setMaterial(stock, row.t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        const p = drawingForMaterial(source.params, material);
        const s = generateDieline(p);
        const tuck = s.panels.find(q => q.id === 'lock-flip-tuck')!;
        const pose = foldShape(s.panels, 1).place(tuck.id, tuck.polygon[0]).point;
        return { cut: s.cutPath, bleed: s.bleedPath, pose };
    });
    for (const i of [0, 1]) {
        expect(states[i].cut).not.toBe(states[i+1].cut);
        expect(states[i].bleed).not.toBe(states[i+1].bleed);
        expect(states[i].pose.distanceTo(states[i+1].pose)).toBeGreaterThan(.1);
    }
    expect(states[3]).toEqual(states[0]);
});

it('152020 White 400 clears both front returns only with enough bend radius', () => {
    const sheet = generateDieline(drawingForMaterial({ ...fresh, thickness: .55 }, 'white-400g'));
    const dust = sheet.panels.filter(q => q.id.startsWith('lock-flip-dust-front-'));
    expect(dust).toHaveLength(2);
    for (const panel of dust) expect(panel.bendSpan).toEqual([0, Math.PI / 2 * .55]);
    expect(clashesAt(sheet.panels, 1, clearance)).toEqual([]);
    // A smaller radius puts both shoulders through the tuck. Keep the
    // original score and test each side against the same contact limits.
    const narrow = sheet.panels.map(panel => dust.includes(panel)
        ? { ...panel, bendSpan: [0, Math.PI / 2 * .25] as [number, number] }
        : panel);
    const pairs = clashesAt(narrow, 1, clearance).map(hit => [hit.a, hit.b]);
    for (const panel of dust) expect(pairs).toContainEqual([panel.id, 'lock-flip-tuck']);
});

// The editor's face outlines are independent of the aggregate cutting
// path. In particular, neither a missing dust pivot nor an oversized glue
// flap should pass just because the overall width and height agree.
const faceOrder = ['tuck', 'lid', 'back', 'dust-rear-left', 'dust-rear-right',
    'base', 'glue-left', 'left', 'glue-right', 'right', 'front', 'dust-front-left', 'dust-front-right'];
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
    it('152020 Manufacture ' + key + ' exports the measured layers and closes without crossings', { timeout: 60_000 }, () => {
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
        expect(input).toEqual([151.6, 100.6, 60.6, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(lockFlipTopDetails(params).find(d => d.key === 'bleed')?.value).toBe(bleed);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(row.scores).toHaveLength(12);
        expect(sheet.creasePaths).toHaveLength(12);
        expect(sheet.panels).toHaveLength(13);
        expect(cuts.map(p => p.closed)).toEqual([true, false, false]);
        expect(margin).toHaveLength(1);
        expect(row.faces).toHaveLength(faceOrder.length);
        const panel = (id: string) => sheet.panels.find(q => q.id === 'lock-flip-' + id)!;
        for (const [i, id] of faceOrder.entries()) {
            const polygon = panel(id).polygon;
            const original = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(outlineError(polygon, original), outlineError(original, polygon)), id).toBeLessThan(.02);
        }
        const slits = panel('lid').slits!;
        expect(slits).toHaveLength(2);
        for (const slit of slits) {
            expect(cuts.slice(1).some(c => Math.hypot(c.points.at(-1)!.x - slit.b.x, c.points.at(-1)!.y - slit.b.y) < .001)).toBe(true);
        }
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const progress of [0, .5, 1]) {
            const matrices = panelMatrices(tree, progress);
            expect(matrices.size).toBe(13);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        expect(summariseClashes(foldClashes(sheet.panels, .01, clearance))).toEqual([]);
        const folded = foldShape(sheet.panels, 1);
        const heights = (id: string) => panel(id).polygon.map(q => folded.place(panel(id).id, q).point.y);
        expect(Math.min(...heights('lid'))).toBeCloseTo(60.6, 5);
        expect(Math.max(...heights('lid'))).toBeCloseTo(60.6, 5);
        expect(Math.min(...heights('tuck'))).toBeCloseTo(35.6, 5);
        expect(Math.max(...heights('tuck'))).toBeCloseTo(60.6, 5);

        const maxErrorMm = layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
        const otherBleeds = [];
        if (stock === 'white-350g') {
            const adjusted = (bleed: number) => generateDieline({ ...params, flapSizes: { standard: true, bleed } });
            const alt = adjusted(5);
            const ref = readFileSync('resources/js/fixtures/dielines/lock-flip-top-152020-151.6x100.6x60.6-white-350g-0.5mm-reference.dxf', 'utf8');
            otherBleeds.push({ mode: 'Manufacture', input, bleed: 5, test: 'flipTopDxfLayers.test.ts',
                maxErrorMm: layersFor(ref, dielineToDxf(alt), row.w, row.h) });
            expect(alt.creasePaths).toEqual(sheet.creasePaths);
            for (const b of [0, 6]) {
                const edited = adjusted(b);
                expect(edited.bleedPath).not.toBe(sheet.bleedPath);
                expect(Boolean(edited.bleedPath)).toBe(b > 0);
                expect(edited.cutPath).toBe(sheet.cutPath);
                expect(edited.creasePaths).toEqual(sheet.creasePaths);
            }
        }
        if (extra) return;
        proofs['152020/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'lock152020Editor.test.ts', maxErrorMm,
            ...(otherBleeds.length && { otherBleeds }),
        };
    });
}

afterAll(() => {
    if (process.env.LOCK_REPORT) writeFileSync(process.env.LOCK_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
