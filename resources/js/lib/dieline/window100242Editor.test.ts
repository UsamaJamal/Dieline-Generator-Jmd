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
import { bounds, generateDieline, newBoxParams, resolveFlaps } from './index';
import { svgPathToPolylines } from './svgPath';
import profiles from './reference/window-100242-editor.json';

const slug = 'window-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

it('100242 covers each stock selection and retains the double tray closure', () => {
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(profiles).filter(k => !k.startsWith('corrugated-custom-')).sort());
    expect(fresh.options).toEqual({ window: true, doubleTray: true });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(catalogueMeasurement(seed, 'hanging-window-box')).toBeUndefined();
});

it('100242 keeps archived, resized and custom flap drawings on their existing path', () => {
    const base = drawingForMaterial(fresh, 'white-350g');
    for (const variant of [
        // Another size or thickness follows Pacdora, see customSize.test.ts.
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, measuredPaperPreset: undefined },
        { ...base, options: { window: true } },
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

it('100242 recomputes the cut, bleed and closed tongue in one design', () => {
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

it('100242 preserves the opening and slot when the bleed changes', () => {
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

const faceOrder = ['glue', 'back', 'top-lid', 'top-tuck', 'top-pin-left', 'top-pin-right',
    'bottom-back', 'bottom-back-hook', 'side-1', 'top-dust-1', 'bottom-side-1', 'front',
    'front-bottom', 'top-dust-front', 'bottom-front', 'bottom-front-hook', 'side-2', 'top-dust-2', 'bottom-side-2'];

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
    it('100242 Manufacture ' + key + ' exports the measured layers and closes without crossings', { timeout: 60_000 }, () => {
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
        expect(input).toEqual([120.6, 120.6, 301.1, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const flaps = resolveFlaps(params);
        expect(flaps).toMatchObject({ glue: 16, tuck: 20, tuckRadius: t === 3 ? 7 : 9, dust: 36, dustAngle: 45, bleed });
        expect(flaps.dustOffset).toBeCloseTo(t < .35 ? 0 : Math.min(2, t), 4);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(row.scores).toHaveLength(20);
        expect(sheet.panels).toHaveLength(19);
        // Adjacent collinear scores may merge in the DXF. Compare the
        // actual fold spans too, including both halves across each hole.
        const spans = sheet.panels.flatMap(p => [...(p.hinge ? [p.hinge] : []), ...(p.creases ?? [])]);
        expect(spans).toHaveLength(20);
        for (const [x1, y1, x2, y2] of row.scores) {
            expect(spans.some(({ a, b }) => Math.max(
                Math.abs(a.x - x1), Math.abs(a.y - y1), Math.abs(b.x - x2), Math.abs(b.y - y2),
            ) <= .000501)).toBe(true);
        }
        expect(cuts).toHaveLength(3);
        const contours = svgPathToPolylines(sheet.cutPath);
        expect(contours.map(c => c.closed)).toEqual([true, true, true]);
        const [slot, window] = contours.map(c => bounds([c.pts])).sort((a, b) => a.width - b.width);
        expect(window.minX).toBeCloseTo(196.9, 3);
        expect(window.maxX).toBeCloseTo(438.1, 3);
        expect(window.height).toBeCloseTo(201, 3);
        expect(slot.height).toBeCloseTo(t === 3 ? 5 : 3, 3);
        // The pins span 80.6 mm. Leave at least .75 mm on either side.
        expect(slot.width).toBeCloseTo(80.6 + 2 * Math.max(.75, t), 3);
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        expect(bounds([panel('front').polygon]).maxY).toBeCloseTo(window.minY, 3);
        expect(bounds([panel('front-bottom').polygon]).minY).toBeCloseTo(window.maxY, 3);
        expect(row.faces).toHaveLength(faceOrder.length);
        for (const [i, id] of faceOrder.entries()) {
            const polygon = panel(id).polygon;
            const original = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(outlineError(polygon, original), outlineError(original, polygon)), id).toBeLessThan(.02);
        }
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        const seam = panel('front-bottom').creases![0];
        for (const progress of [0, .2, .5, .65, .9, 1]) {
            const matrices = panelMatrices(tree, progress);
            expect(matrices.size).toBe(19);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
            const shape = foldShape(sheet.panels, progress);
            for (const pt of [seam.a, seam.b]) {
                const edge = shape.place('side-2', pt).point;
                expect(shape.place('front-bottom', pt).point.distanceTo(edge)).toBeLessThan(.001);
            }
        }
        expect(summariseClashes(foldClashes(sheet.panels, .01, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
        const folded = foldShape(sheet.panels, 1);
        const y = panel('top-tuck').polygon.map(q => folded.place('top-tuck', q).point.y);
        expect(Math.min(...y)).toBeGreaterThan(117);
        expect(Math.max(...y)).toBeLessThan(120.6);
        const maxErrorMm = layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
        if (extra) return;
        proofs['100242/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'window100242Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.WINDOW_REPORT) writeFileSync(process.env.WINDOW_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
