import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { Vector3 } from 'three';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import demo from '@/fixtures/dielines/demo-fold-mailer-tuck-slotted-20261221.json';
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
import { generateDieline, newBoxParams, resolveFlaps, bounds } from './index';
import profiles from './reference/gift-102610-editor.json';

const slug = 'gift-tuck-end-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

it('102610 covers each stock selection and retains both straight tuck ends', () => {
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(profiles).filter(k => !k.startsWith('corrugated-custom-')).sort());
    expect(fresh.options).toBeUndefined();
    expect(fresh.measuredPaperPreset).toBe(true);
    expect(fresh.flapSizes).toEqual({ standard: true });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    const afterF = drawingForMaterial({ ...fresh, thickness: 1.2 }, 'corrugated-f');
    for (const stock of ['white-custom', 'kraft-custom', 'art-custom', 'corrugated-custom'] as const)
        expect(catalogueCaliper(afterF, stock, null)).toBe(profiles[stock].t);
    expect(catalogueMeasurement({ ...seed, width: 65 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { ...seed.flapSizes, glue: 20 } }, slug)).toBeUndefined();
    const legacy = generateDieline(seed);
    expect(legacy.overallSize).toEqual({ width: 375.5, height: 308.5 });
    const archived = { ...seed, thickness: .5, giftTuck102610: false };
    expect(catalogueCaliper(archived, 'art-custom', null)).toBeNull();
    const stored = generateDieline(drawingForMaterial(archived, 'white-350g'));
    expect(stored.cutPath).toBe(legacy.cutPath);
    expect(stored.creasePaths).toEqual(legacy.creasePaths);
    expect(stored.bleedPath).toBe(legacy.bleedPath);
    expect(drawingForMaterial(archived, 'white-350g').measuredEditorStock).toBeUndefined();
});

it('102610 keeps archived, resized and custom flap drawings on their existing path', () => {
    const base = drawingForMaterial(fresh, 'white-350g');
    for (const variant of [
        { ...base, length: 170 },
        { ...base, thickness: .51 },
        { ...base, measuredEditorStock: 'unsupported' },
        { ...base, straightTuck102600: true as const },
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

it('102610 recomputes the cut, bleed and closed tongue in one design', () => {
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

it('102610 preserves the lock, tongue and slits when the bleed changes', () => {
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

const faceOrder = ['glue', 'back', 'side-1', 'front', 'side-2',
    'top-dust-1', 'bottom-dust-1', 'top-dust-2', 'bottom-dust-2', 'top-lid', 'top-tuck', 'bottom-lid', 'bottom-tuck'];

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
    it('102610 Manufacture ' + key + ' exports the measured layers and closes without crossings', { timeout: 60_000 }, () => {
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
        expect(input).toEqual([120.6, 60.6, 161.6, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const settings = resolveFlaps(params);
        expect(settings).toMatchObject({ glue: 16, tuck: 15, dust: 38, bleed });
        expect(settings.lockOffset).toBeCloseTo(75.6 - row.scores[8][1], 5);
        expect(settings.lockNotch).toBe(row.nick);
        expect(settings.dustRelief).toBe(row.relief);
        expect(settings.dustOffset).toBeCloseTo(row.scores[2][1] - row.scores[8][1], 5);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(row.scores).toHaveLength(12);
        expect(sheet.creasePaths).toHaveLength(12);
        expect(sheet.panels).toHaveLength(13);
        expect(cuts.map(p => p.closed)).toEqual([true, false, false, false, false]);
        expect(margin).toHaveLength(1);
        expect(row.faces).toHaveLength(faceOrder.length);
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        for (const [i, id] of faceOrder.entries()) {
            const polygon = panel(id).polygon;
            const original = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(outlineError(polygon, original), outlineError(original, polygon)), id).toBeLessThan(.02);
        }
        expect(bounds([panel('side-2').polygon]).width).toBeCloseTo(t < .8 ? 60.1 : 59.6, 4);
        for (const end of ['top', 'bottom']) {
            const lid = panel(end + '-lid'), tongue = panel(end + '-tuck');
            expect(lid.parentId).toBe('front');
            expect(tongue.parentId).toBe(lid.id);
            expect(lid.slits).toHaveLength(2);
            const slots = cuts.slice(end === 'top' ? 1 : 3, end === 'top' ? 3 : 5);
            for (const { b } of lid.slits!) {
                expect(slots.some(path => {
                    const tip = path.points.at(-1)!;
                    return Math.hypot(tip.x - b.x, tip.y - b.y) < .001;
                })).toBe(true);
            }
            const closed = foldShape(sheet.panels, 1);
            const reach = tongue.polygon.map(v => closed.place(tongue.id, v).point.y);
            expect(Math.max(...reach)).toBeLessThan(60.6);
            expect(Math.min(...reach)).toBeGreaterThan(57.5);
        }
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const progress of [0, .25, .5, .61, .75, .97, 1]) {
            const matrices = panelMatrices(tree, progress);
            expect(matrices.size).toBe(13);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
            const shape = foldShape(sheet.panels, progress, tree);
            for (const p of sheet.panels) {
                if (!p.hinge || !p.parentId) continue;
                for (const v of [p.hinge.a, p.hinge.b]) {
                    const shared = shape.place(p.parentId, v).point;
                    expect(shape.place(p.id, v).point.distanceTo(shared)).toBeLessThan(.001);
                }
            }
            // The public White 350 sheet is shorter by 1 mm. Compare
            // orientation only. The score positions use the live editor.
            if (stock === 'white-350g' && progress === 1) {
                for (const [id, face] of Object.entries(demo['102610'].faces)) {
                    const n = new Vector3(0, 1, 0).transformDirection(matrices.get(id)!);
                    expect(n.angleTo(new Vector3().fromArray(face.normal)) * 180 / Math.PI, face.mesh).toBeLessThan(.8);
                }
            }
        }
        expect(summariseClashes(foldClashes(sheet.panels, .01, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
        const maxErrorMm = layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
        if (extra) return;
        proofs['102610/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'gift102610Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.GIFT102610_REPORT) writeFileSync(process.env.GIFT102610_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
