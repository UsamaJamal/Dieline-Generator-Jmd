import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import type { BoxParams, Pt } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { area, generateDieline, newBoxParams, bounds, resolveFlaps } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { flapFields } from './flaps';
import profiles from './reference/hanging-window-100025-editor.json';
import { svgPathToPolylines } from './svgPath';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'hanging-window-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const faceIds = ['front', 'glue', 'top-tuck', 'top-lid', 'side-1', 'top-dust-1', 'bottom-dust-1', 'back',
    'hang-face', null, 'hang-tab', 'hang-lip', 'bottom-lid', 'bottom-tuck', 'side-2', 'top-dust-2', 'bottom-dust-2'];

// The supplied SVG gives the physical face outlines separately from the knife
// path. Check the faces used by the preview independently in both directions.
function maxGap(points: Pt[], polygon: Pt[]) {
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

it('keeps saved 100025 designs and unsupported inputs on the existing geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'another-template')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, options: { window: true } }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    const selected = drawingForMaterial(fresh, 'white-350g');
    for (const other of [
        { ...selected, length: 101 },
        { ...selected, thickness: .51 },
        { ...selected, flapSizes: { standard: true, glue: 15 } },
        { ...selected, measuredEditorStock: 'unknown' },
        { ...selected, options: { window: true } },
    ]) {
        const before = generateDieline({ ...other, measuredEditorStock: undefined });
        const after = generateDieline(other);
        expect(after.cutPath).toBe(before.cutPath);
        expect(after.creasePaths).toEqual(before.creasePaths);
        expect(after.bleedPath).toEqual(before.bleedPath);
    }
});

it('keeps the measured cut and hinges when only bleed is edited', () => {
    const params = drawingForMaterial(fresh, 'white-350g');
    const base = generateDieline(params);
    expect(base.bleed).toBe(3);
    for (const bleed of [0, 6]) {
        const edited = generateDieline({ ...params, flapSizes: { standard: true, bleed } });
        expect(edited.bleed).toBe(bleed);
        expect(edited.dxfBleed).toBe(bleed > 0);
        expect(edited.bleedPath).not.toBe(base.bleedPath);
        expect(Boolean(edited.bleedPath)).toBe(bleed > 0);
        expect(edited.cutPath).toBe(base.cutPath);
        expect(edited.creasePaths).toEqual(base.creasePaths);
    }
});

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('covers each selectable hanging window stock exactly once', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).filter(key => !key.startsWith('corrugated-custom-')).sort());
});

it('updates both panel placements and DXF on material changes within one design', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = (['white-350g', 'corrugated-e', 'corrugated-custom', 'white-350g'] as const).map(stock => {
        const row = profiles[stock];
        store.setMaterial(stock, row.t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
        const p = drawingForMaterial(source.params, material);
        const sheet = generateDieline(p);
        const tip = sheet.panels.find(q => q.id === 'bottom-tuck')!;
        const pose = foldShape(sheet.panels, 1).place(tip.id, tip.polygon[0]).point;
        expect(p.measuredEditorStock).toBe(stock);
        expect(sheet.bleed).toBe(row.bleedMm);
        return { cut: sheet.cutPath, pose };
    });
    expect(states[0].cut).not.toBe(states[1].cut);
    expect(states[0].pose.distanceTo(states[1].pose)).toBeGreaterThan(1);
    expect(states[1]).toEqual(states[2]);
    expect(states[3]).toEqual(states[0]);
});

for (const [key, row] of Object.entries(profiles)) {
    const extra = key.startsWith('corrugated-custom-');
    const stock = extra ? 'corrugated-custom' : key;
    it('100025 Manufacture ' + key + ' exports the measured cut, scores and margin', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = extra ? row.t : catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Hanging window must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(resolveFlaps(params)).toMatchObject({
            bleed: row.bleedMm, glue: 16, tuck: 13, lock: 8, dust: 40,
            tuckGap: row.t, lockNotch: row.t, lockOffset: 1.5 * row.t,
            hangTab: 40, hangHoleWidth: 30, hangHoleHeight: 9,
        });
        expect(flapFields(params).bleed.value).toBe(row.bleedMm);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 80, 70, 110, stock]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(sheet.panels).toHaveLength(16);
        expect(sheet.panels.filter(p => p.hinge)).toHaveLength(15);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        expect(sheet.panels.flatMap(p => p.holes ?? [])).toHaveLength(3);
        expect(bounds(panel('front').holes!)).toMatchObject({ minX: 36, minY: 117.5, width: 40, height: 55 });
        for (const id of ['hang-tab', 'hang-face']) expect(bounds(panel(id).holes!)).toMatchObject({ width: 30, height: 9 });

        const cuts = sampleSvg(row.cut);
        const traced = svgPathToPolylines(sheet.cutPath);
        expect(cuts.map(p => p.closed)).toEqual([true, false, false, false, false, true, true, true]);
        expect(traced.map(p => p.closed)).toEqual(cuts.map(p => p.closed));
        const slits = sheet.panels.flatMap(p => p.slits ?? []);
        expect(slits).toHaveLength(4);
        for (const { a, b } of slits) {
            expect(Math.abs(a.y - b.y)).toBeCloseTo(row.t, 6);
            expect(cuts.slice(1, 5).some(c => Math.hypot(c.points.at(-1)!.x - b.x, c.points.at(-1)!.y - b.y) < .001)).toBe(true);
        }
        expect(row.faces).toHaveLength(faceIds.length);
        for (const [i, id] of faceIds.entries()) {
            const source = sampleSvg(row.faces[i])[0].points;
            if (!id) {
                // FT2 is the zero-area strip that joins the two hanger plies.
                expect(area(source)).toBe(0);
                continue;
            }
            const generated = panel(id).polygon;
            expect(Math.max(maxGap(source, generated), maxGap(generated, source)), id).toBeLessThan(.02);
        }
        for (const [i, id] of ['front', 'hang-face', 'hang-tab'].entries()) {
            const h = panel(id).holes![0], source = cuts[5 + i].points;
            expect(Math.max(maxGap(source, h), maxGap(h, source)), id).toBeLessThan(.02);
        }
        expect(row.scores).toHaveLength(15);
        expect(sheet.creasePaths).toHaveLength(15);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(16);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        expect(summariseClashes(foldClashes(sheet.panels, .01))).toEqual([]);
        const folded = foldShape(sheet.panels, 1);
        for (const id of ['top-tuck', 'bottom-tuck']) {
            const y = panel(id).polygon.map(q => folded.place(id, q).point.y);
            expect(Math.min(...y)).toBeGreaterThan(0);
            expect(Math.max(...y)).toBeLessThan(params.width);
        }
        const slot = (id: string) => panel(id).holes![0].map(v => folded.place(id, v).point);
        const front = slot('hang-face'), back = slot('hang-tab');
        for (const a of front) {
            const offset = Math.min(...back.map(b => Math.hypot(a.x - b.x, a.z - b.z)));
            expect(offset).toBeLessThan(.01);
        }
        const ref = editorDxf(cuts, row.scores, sampleSvg(row.bleed), bleed);
        const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(max * 1e6) / 1e6];
        }));
        for (const size of [result.candidateOverallMm, sheet.overallSize, result.referenceOverallMm]) {
            expect(size.width).toBeCloseTo(row.w, 2);
            expect(size.height).toBeCloseTo(row.h, 2);
        }
        if (extra) return;
        report['100025/' + slug + '/' + stock] = {
            input: [80, 70, 110, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'hanging100025Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.HANG_REPORT) writeFileSync(process.env.HANG_REPORT, JSON.stringify(report, null, 2) + '\n');
});
