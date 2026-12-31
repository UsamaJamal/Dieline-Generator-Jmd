import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams, Pt } from '@/types/design';
import { arcDetails } from '@/components/editor/arcOverlapMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { generateDieline, newBoxParams, bounds, resolveFlaps } from './index';
import profiles from './reference/arc-109020-editor.json';

const slug = 'arc-overlap-lids-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

it('109020 covers each stock selection and retains the overlapping lids', () => {
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(profiles).filter(k => !k.includes('-custom-')).sort());
    expect(fresh.options).toEqual({ arcOverlap: true });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(fresh.measuredPaperPreset).toBe(true);
    expect(catalogueMeasurement(seed, slug)?.material).toBe('corrugated-e');
    expect(catalogueCaliper(fresh, 'white-custom')).toBe(.5);
    expect(catalogueCaliper(fresh, 'kraft-custom')).toBe(.5);
    expect(catalogueCaliper(seed, 'white-custom')).toBeUndefined();
});

it('109020 keeps archived, resized and custom flap drawings on their existing path', { timeout: 30_000 }, () => {
    const base = drawingForMaterial(fresh, 'corrugated-e');
    expect(catalogueMeasurement({ ...seed, flapSizes: { glue: 10, bleed: 5 } }, slug)).toBeUndefined();
    const saved = generateDieline(seed);
    expect(saved.cutPath.match(/ A/g)).toHaveLength(30);
    expect(saved.creasePaths).toHaveLength(12);
    for (const variant of [
        // Another size or thickness follows Pacdora, see customSize.test.ts.
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, measuredPaperPreset: undefined },
        { ...base, options: { arcOverlap: true, window: true } },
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

it('109020 recomputes the cut, bleed and closed outer lid in one design', { timeout: 30_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = (['white-210g', 'corrugated-e', 'white-400g', 'white-210g'] as const).map(stock => {
        const row = profiles[stock];
        store.setMaterial(stock, row.t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        const p = drawingForMaterial(source.params, material);
        const sheet = generateDieline(p);
        const tuck = sheet.panels.find(q => q.id === 'arc-top-0')!;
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

it('109020 preserves the arc, shoulders and reliefs when the bleed changes', { timeout: 60_000 }, () => {
    const p = drawingForMaterial(fresh, 'corrugated-e');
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

const faceOrder = ['glue', 'back', 'arc-top-0', 'arc-bottom-0', 'side-1', 'arc-top-1', 'arc-bottom-1',
    'front', 'arc-top-2', 'arc-bottom-2', 'side-2', 'arc-top-3', 'arc-bottom-3'];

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
    const extra = key.includes('-custom-');
    const stock = extra ? key.split('-custom-')[0] + '-custom' : key;
    it('109020 Manufacture ' + key + ' exports the measured layers and closes without crossings', { timeout: 60_000 }, () => {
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
        expect(input).toEqual([163.5, 62, 208, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const details = arcDetails(params);
        expect(details.find(d => d.key === 'bleed')?.value).toBe(bleed);
        expect(resolveFlaps(params).bleed).toBe(bleed);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(row.scores).toHaveLength(12);
        expect(sheet.creasePaths).toHaveLength(12);
        expect(sheet.panels).toHaveLength(13);
        expect(cuts.map(p => p.closed)).toEqual([true]);
        expect(margin).toHaveLength(1);
        expect(row.faces).toHaveLength(faceOrder.length);
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        for (const [i, id] of faceOrder.entries()) {
            const polygon = panel(id).polygon;
            const original = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(outlineError(polygon, original), outlineError(original, polygon)), id).toBeLessThan(.02);
        }
        const arc = bounds([panel('arc-top-0').polygon]);
        const dust = bounds([panel('arc-top-1').polygon]);
        expect(details.find(d => d.key === 'rscMain')?.value).toBeCloseTo(arc.height, 2);
        const glue = details.find(d => d.key === 'glue')!;
        expect(glue.value).toBeCloseTo(bounds([panel('glue').polygon]).width, 2);
        expect(glue.children?.find(d => d.key === 'glueAngle')).toMatchObject({ value: 5, unit: '°' });
        const dustSettings = details.find(d => d.key === 'dust')!;
        expect(dustSettings.value).toBeCloseTo(dust.height, 2);
        expect(dustSettings.children?.find(v => v.key === 'dustOffset')?.value)
            .toBeCloseTo(row.scores[6][1] - row.scores[0][1], 2);
        expect(dustSettings.children?.find(v => v.key === 'dustRelief')?.value).toBe(row.reliefMm);
        expect(dustSettings.children?.find(v => v.key === 'dustLidGap')?.value).toBe(row.insetMm);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const progress of [0, .25, .5, .625, .75, .95, 1]) {
            const matrices = panelMatrices(tree, progress);
            expect(matrices.size).toBe(13);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        expect(summariseClashes(foldClashes(sheet.panels, .01, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
        const folded = foldShape(sheet.panels, 1);
        for (const end of ['top', 'bottom']) {
            const positions = [0, 1, 2, 3].map(i => {
                const face = panel('arc-' + end + '-' + i);
                const z = face.polygon.map(q => folded.place(face.id, q).point.z);
                expect(Math.max(...z) - Math.min(...z)).toBeLessThan(.001);
                const inset = (face.stackLayer ?? 0) * row.t;
                return z[0] * (end === 'top' ? 1 : -1) + inset;
            });
            expect(positions[0]).toBeLessThan(positions[2]);
            expect(positions[2]).toBeLessThan(positions[1]);
            expect(positions[1]).toBeCloseTo(positions[3], 3);
        }
        const maxErrorMm = layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
        if (key === 'corrugated-e') {
            const supplied = readFileSync('resources/js/fixtures/dielines/arc-overlap-109020-163.5x62x208-e-flute-1.5mm-reference.dxf', 'utf8');
            const archive = layersFor(supplied, dielineToDxf(sheet), row.w, row.h);
            if (process.env.DIELINE_LAYER_LOG) console.log('109020 E-flute DXF', archive);
        }
        if (extra) return;
        proofs['109020/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'arc109020Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.ARC_REPORT) writeFileSync(process.env.ARC_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
