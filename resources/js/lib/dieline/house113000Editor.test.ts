import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { buildOverallDimensionSpecs, formatDimension } from '@/components/editor/dielineAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { coincidentPanels, panelLayers } from '../three/layers';
import { house113000Profile } from './styles/house113000Profile';
import { clampThickness, hasCorrugatedCore, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { generateDieline, newBoxParams, bounds, resolveFlaps } from './carry-handle-v3';
import { withBoard } from './boxKind';
import profiles from './reference/house-113000-editor.json';

const slug = 'house-gift-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

it('113000 keeps unmeasured material selections out of the measured geometry', { timeout: 30_000 }, () => {
    // Settled editor readings from 21 and 22 December 2026.
    const captured = [
        'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
        'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
        'art-200g', 'art-350g', 'art-custom',
        'corrugated-b', 'corrugated-custom', 'corrugated-e', 'corrugated-f', 'corrugated-n',
    ];
    expect(Object.keys(profiles).filter(k => !k.includes('-custom-')).sort()).toEqual(captured.sort());
    expect(profiles['art-custom'].t).toBe(0.2);
    expect(profiles['art-custom-0.5'].t).toBe(0.5);
    expect(profiles['corrugated-custom'].t).toBe(1.5);
    expect(profiles['corrugated-custom-2'].t).toBe(2);
    expect(profiles['kraft-custom'].t).toBe(0.5);
    expect(profiles['white-custom'].t).toBe(0.5);
    expect(grades.map(g => g.value).sort()).toEqual(captured);
    expect(grades).toHaveLength(18);
    expect(grades.map(g => g.value)).not.toContain('kraft-120g');
    for (const { value } of grades) {
        // An unmeasured caliper must not borrow an outline from a
        // different grade or a different thickness of the same stock.
        const t = value.startsWith('corrugated-') ? 1.73 : .37;
        const params = drawingForMaterial({ ...fresh, thickness: t }, value);
        expect(house113000Profile(params), value).toBeUndefined();
        expect(generateDieline(params).cutPath).toBe(generateDieline({ ...seed, thickness: t }).cutPath);
    }
});

it('113000 preserves saved drawings and changed dimensions', () => {
    expect(catalogueMeasurement(seed, slug)?.material).toBe('white-350g');
    expect(fresh.style).toBe('house-gift');
    expect(fresh.thickness).toBe(.5);
    expect(resolveFlaps(seed).roof).toBe(75);
    expect(generateDieline(seed).overallSize).toEqual({ width: 546, height: 304.5 });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(catalogueMeasurement({ ...seed, length: 141 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { glue: 26, bleed: 3 } }, slug)).toBeUndefined();
    const measured = drawingForMaterial(fresh, 'white-350g');
    expect(house113000Profile(measured)).toBeDefined();
    for (const p of [
        seed, { ...seed, measuredEditorStock: 'white-350g' }, { ...measured, length: 141 },
        { ...measured, measuredEditorStock: 'invalid' }, { ...measured, measuredPaperPreset: undefined },
        { ...measured, thickness: .4 }, { ...measured, options: { ...measured.options, window: true } },
        { ...measured, flapSizes: { standard: true as const, glue: 26 } },
    ]) expect(house113000Profile(p)).toBeUndefined();
});

it('113000 changes the closure and lock for a new board and restores the previous drawing', { timeout: 30_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = (['white-350g', 'corrugated-b', 'white-350g'] as const).map(stock => {
        store.setMaterial(stock, profiles[stock].t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric drawing');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        const tree = buildFoldTree(sheet.panels);
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, pose: panelMatrices(tree, 1).get('roof-1-left')!.elements };
    });
    expect(states[0].cut).not.toBe(states[1].cut);
    expect(states[0].bleed).not.toBe(states[1].bleed);
    expect(states[0].pose).not.toEqual(states[1].pose);
    expect(states[0]).toEqual(states[2]);
});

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
    it('113000 Manufacture ' + key + ' exports the measured layers and checks the ribbon holes, wall cutouts and locking tab', { timeout: 60_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const selected = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(selected).toBe(profiles[stock as keyof typeof profiles].t);
        const t = row.t;
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, selected);
        if (extra) {
            const initial = useEditorStore.getState().design.source;
            if (initial.kind !== 'parametric') throw new Error('Expected custom parametric stock');
            expect(clampThickness(t, thicknessRange(initial.params, stock), stock)).toBe(t);
            store.updateParams(withBoard(initial.params, t));
        }
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        const params = drawingForMaterial(source.params, material);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect(params.measuredEditorStock).toBe(stock);
        expect(params.construction).toBe('folding');
        expect(hasCorrugatedCore(material, params.construction)).toBe(stock.startsWith('corrugated-'));
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([140, 125, 105, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const f = resolveFlaps(params);
        expect(f.bleed).toBe(bleed);
        expect([f.glue, f.roofGlue, f.roof]).toEqual([19, 19, 94]);
        expect([f.houseSlotLength, f.houseSlotDepth]).toEqual([row.slotWidth, row.slotDepth]);
        expect([f.houseGableTab, f.houseTabTip, f.houseTabDepth]).toEqual([row.tabBase, row.tabTip, row.tabDepth]);
        expect([f.houseLockRadius, f.houseLockRelief, f.houseLockClearance]).toEqual([row.rootRadius, row.rootSink, row.clearance]);
        expect(Math.abs(row.labelHeight - row.h)).toBeLessThan(.006);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        if (stock === 'white-400g') {
            for (const side of ['outside', 'inside'] as const) {
                const [width, height] = buildOverallDimensionSpecs(sheet, side);
                expect(width.valueMm).toBeCloseTo(548.5, 5);
                expect(height.valueMm).toBeCloseTo(324.275, 5);
                expect(height.y2 - height.y1).toBeCloseTo(324.275, 5);
                expect(formatDimension(height.labelMm ?? height.valueMm, 'mm')).toBe('324.28 mm');
            }
        } else {
            expect(sheet.editorHeight).toBeUndefined();
        }
        const cut = sampleSvg(row.cut), margins = sampleSvg(row.bleed);
        const local = sampleSvg(sheet.cutPath);
        expect(sheet.creasePaths).toHaveLength(25);
        expect(cut).toHaveLength(38);
        expect(cut[1].closed).toBe(row.punched);
        expect(local.map(q => q.closed)).toEqual(cut.map(q => q.closed));
        expect(bounds([local[1].points]).width).toBeCloseTo(bounds([cut[1].points]).width, 2);
        expect(sheet.panels).toHaveLength(22);
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        for (const [a, b, score] of [['back', 'bottom-0', 2], ['roof-0', 'roof-1-left', 14],
            ['roof-2', 'roof-1-right', 17], ['roof-2', 'roof-3-left', 18]] as const) {
            const [x, y, u, v] = row.scores[score];
            for (const id of [a, b]) {
                expect(panel(id).joinedEdges).toContainEqual({ a: { x, y }, b: { x: u, y: v } });
            }
        }
        const fields = boxFlapPlaces(sheet, params, 4, () => 5);
        expect(fields.houseGlueEnd?.()?.to?.y).toBeCloseTo(94 + row.glueEnd, 4);
        expect(fields.houseTabDepth?.()?.line?.b.y).toBeCloseTo(row.h, 4);
        const loops = sheet.panels.flatMap(p => p.holes ?? []);
        expect(loops).toHaveLength(36);
        expect(['back', 'side-1', 'front', 'side-2', 'roof-0', 'roof-2']
            .map(id => panel(id).holes?.length)).toEqual([13, 4, 13, 4, 1, 1]);
        for (const path of cut.slice(2)) {
            const found = loops.findIndex(loop => maxGap(path.points, loop) < .02 && maxGap(loop, path.points) < .02);
            expect(found).toBeGreaterThanOrEqual(0);
            loops.splice(found, 1);
        }
        for (const [i, p] of sheet.panels.entries()) {
            const ref = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(p.polygon, ref), maxGap(ref, p.polygon)), p.id).toBeLessThan(.02);
        }
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        expect(tree[0].panel.id).toBe('back');
        const layers = panelLayers(sheet.panels);
        expect(coincidentPanels(sheet.panels, 1, new Map(Array.from(layers, ([id, level]) => [id, level * t] as const)))).toEqual([]);
        for (let frame = 0; frame <= 100; frame++) {
            const position = frame / 100;
            const shape = foldShape(sheet.panels, position);
            for (const [a, b, score] of [['roof-0', 'roof-1-left', 14], ['roof-2', 'roof-1-right', 17], ['roof-2', 'roof-3-left', 18]] as const) {
                const [x] = row.scores[score];
                const corner = { x, y: 0 };
                const gap = shape.place(a, corner).point.distanceTo(shape.place(b, corner).point);
                expect(gap).toBeLessThan(.01);
            }
            if (position === 1) {
                const roof = shape.place('roof-0', { x: 89, y: 0 });
                const a = roof.point;
                const b = shape.place('roof-2', { x: 354, y: 0 }).point;
                expect(a.distanceTo(b)).toBeCloseTo(549 - row.w, 4);
                for (const [id, inset] of [['roof-glue', 0], ['roof-3-right', t]] as const) {
                    for (const vertex of panel(id).polygon) {
                        const { point, normal } = shape.place(id, vertex);
                        expect(normal.dot(roof.normal)).toBeCloseTo(-1, 5);
                        point.addScaledVector(normal, layers.get(id)! * t);
                        expect(point.sub(a).dot(roof.normal)).toBeCloseTo(inset, 5);
                    }
                }
            }
        }
        const contacts = foldClashes(sheet.panels, .002, { planeTol: .002, insideMargin: .01 });
        expect(summariseClashes(contacts)).toEqual([]);
        const maxErrorMm = layersFor(editorDxf(cut, row.scores, margins, bleed), dielineToDxf(sheet), row.w, row.h);
        if (key === 'white-350g') {
            const none = generateDieline({ ...params, flapSizes: { ...params.flapSizes, bleed: 0 } });
            expect(none.cutPath).toBe(sheet.cutPath);
            expect(none.bleedPath).toBe('');
            expect(dielineToDxf(none)).not.toContain('\n8\nBLEED\n');
        }
        if (extra) return;
        proofs['113000/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'house113000Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.HOUSE_REPORT) writeFileSync(process.env.HOUSE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
