import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import type { BoxParams, Pt } from '@/types/design';
import { partyDetails } from '@/components/editor/partyMeasurements';
import { buildOverallDimensionSpecs, formatDimension } from '@/components/editor/dielineAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { Vector3 } from 'three';
import { signedArea } from './geometry';
import { party112030Profile } from './styles/party112030Editor';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { generateDieline, newBoxParams, bounds, resolveFlaps } from './index';
import profiles from './reference/party-112030-editor.json';

const slug = 'party-favor-box';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const allGrades = pickerMaterialGroups(fresh).flatMap(g => g.items);
const grades = allGrades.filter(item => !item.disabled);


it('112030 covers all live stocks and preserves the original 0.4 mm catalogue seed', () => {
    // Scratch inspection 2026-12-31: custom art IS selectable (0.2-0.5);
    // the earlier greyed reading was wrong. C/BE/A greyed at 160, on at 300.
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(profiles).filter(k => !k.includes('-custom-')).sort());
    expect(allGrades.filter(g => g.disabled).map(g => g.value)).toEqual(expect.arrayContaining(['corrugated-a', 'corrugated-be', 'corrugated-c', 'kraft-120g']));
    expect(allGrades.find(g => g.value === 'art-custom')?.disabled).toBe(false);
    for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa']) {
        const item = allGrades.find(g => g.value === slug);
        if (item) expect(item.disabled, slug).toBe(true); // shown greyed, never hidden/selectable
    }
    expect(catalogueMeasurement(seed, slug)?.material).toBe('white-350g');
    expect(fresh.options).toEqual({ partyFavor: true, bottom: 'snap-lock' });
    expect(fresh.thickness).toBe(.5);
    expect(seed.thickness).toBe(.4);
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    expect(catalogueMeasurement({ ...seed, length: 161 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { glue: 26, bleed: 3 } }, slug)).toBeUndefined();
    const measured = drawingForMaterial(fresh, 'white-350g');
    expect(party112030Profile(measured)).toBeDefined();
    for (const p of [
        seed, { ...seed, thickness: .5 }, { ...measured, length: 161 },
        { ...measured, measuredEditorStock: 'invalid' }, { ...measured, measuredPaperPreset: undefined },
        { ...measured, thickness: .4 }, { ...measured, options: { ...measured.options, window: true } },
        { ...measured, flapSizes: { standard: true as const, glue: 26 } },
    ]) expect(party112030Profile(p)).toBeUndefined();
});

it('112030 changes the closure and lock for a new board and restores the previous drawing', { timeout: 30_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = (['white-350g', 'corrugated-n', 'white-350g'] as const).map(stock => {
        store.setMaterial(stock, profiles[stock].t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric drawing');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        const tree = buildFoldTree(sheet.panels);
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, pose: panelMatrices(tree, 1).get('party-heart-0-lobes')!.elements };
    });
    expect(states[0].cut).not.toBe(states[1].cut);
    expect(states[0].bleed).not.toBe(states[1].bleed);
    expect(states[0].pose).not.toEqual(states[1].pose);
    expect(states[0]).toEqual(states[2]);
});

const ids = ['glue', 'back', 'side-1', 'front', 'side-2', 'bottom-back', 'bottom-side-1', 'bottom-front', 'bottom-side-2',
    ...[0, 1, 2, 3].map(i => 'party-heart-' + i), ...[0, 1, 2, 3].map(i => 'party-heart-' + i + '-lobes')];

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
    it('112030 Manufacture ' + key + ' exports the measured layers and checks both interlocking slots', { timeout: 60_000 }, () => {
        const choice = allGrades.find(g => g.value === stock)!;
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
        expect(input).toEqual([160, 160, 160, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(resolveFlaps(params).bleed).toBe(bleed);
        const details = partyDetails(params);
        expect(details.find(d => d.key === 'bleed')?.value).toBe(bleed);
        expect(details.find(d => d.key === 'rscSide')?.value).toBeCloseTo(Math.max(2, 2 * t + .5), 3);
        expect(details.find(d => d.key === 'rscMain')?.children?.find(d => d.key === 'gableBR')?.value).toBe(row.rootRadius);
        expect(Math.abs(row.labelHeight - row.h)).toBeLessThan(.006);
        expect(row.apexY).toBeCloseTo(-t / 4, 6);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h - row.apexY, 5);
        for (const side of ['inside', 'outside'] as const) {
            const [, height] = buildOverallDimensionSpecs(sheet, side);
            expect(height.y1).toBeCloseTo(-row.apexY, 6);
            expect(height.y2).toBeCloseTo(sheet.overallSize.height, 6);
            expect(height.valueMm).toBe(row.h);
            expect(height.labelMm).toBe(row.labelHeight);
            expect(formatDimension(height.labelMm!, 'mm')).toBe(`${row.labelHeight} mm`);
        }
        const cut = sampleSvg(row.cut), margins = sampleSvg(row.bleed);
        expect(sheet.creasePaths).toHaveLength(18);
        expect(cut.map(path => path.closed)).toEqual([true, true, true]);
        const local = sampleSvg(sheet.cutPath);
        expect(local.map(path => path.closed)).toEqual([true, true, true]);
        const slot = (path: typeof local[number]) => bounds([path.points]);
        const holes = local.map(slot).sort((a, b) => a.minX - b.minX).slice(1);
        for (let i = 0; i < 2; i++) {
            expect(holes[i].width).toBeCloseTo(slot(cut[i + 1]).width, 3);
            expect(holes[i].height).toBeCloseTo(slot(cut[i + 1]).height, 3);
        }
        expect(row.faces).toHaveLength(17);
        expect(sheet.panels).toHaveLength(20); // tongue and two unscored crown bends
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        for (const [i, id] of ids.entries()) {
            let polygon: Pt[] = panel(id).polygon;
            if (id === 'bottom-front') polygon = [polygon[0], ...panel('bottom-front-tab').polygon, polygon[3]];
            if (i === 13 || i === 15) {
                const crown = panel(id + '-cap');
                expect(crown.hingeKind).toBe('bend');
                expect(crown.polygon[0]).toEqual(polygon[1]);
                expect(crown.polygon.at(-1)).toEqual(polygon[2]);
                const area = signedArea(polygon) + signedArea(crown.polygon);
                polygon = [polygon[0], ...crown.polygon.slice(1, -1), ...polygon.slice(3)];
                expect(signedArea(polygon)).toBeCloseTo(area, 6);
            }
            const ref = sampleSvg(row.faces[i])[0].points.map(q => ({ x: q.x, y: q.y - row.apexY }));
            if ([14, 16].includes(i) && ref.at(-1)!.x < ref[0].x) {
                const area = signedArea(ref);
                expect(ref.at(-1)!.y).toBe(ref[0].y);
                ref.pop();
                expect(signedArea(ref)).toBeCloseTo(area, 6);
            }
            expect(Math.max(maxGap(polygon, ref), maxGap(ref, polygon)), id).toBeLessThan(.02);
        }
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const position of [0, .25, .5, .75, .875, 1]) {
            const matrices = panelMatrices(tree, position);
            expect(matrices.size).toBe(20);
            for (const matrix of matrices.values()) expect(matrix.elements.every(Number.isFinite)).toBe(true);
            for (const id of ['party-heart-0-lobes', 'party-heart-2-lobes']) {
                const crown = matrices.get(id + '-cap')!.elements;
                const difference = Math.max(...matrices.get(id)!.elements.map((value, i) => Math.abs(value - crown[i])));
                if (position === 0 || position === 1) expect(difference).toBeLessThan(1e-8);
                if (position === .875) expect(difference).toBeGreaterThan(.1);
            }
            if (position !== 1) continue;
            const normal = (id: string) => new Vector3(0, 1, 0).transformDirection(matrices.get(id)!);
            for (let i = 0; i < 4; i++) {
                const id = 'party-heart-' + i;
                expect(Math.abs(normal(id).dot(normal(id + '-lobes')))).toBeLessThan(t === 3 ? .013 : .001);
                expect(Math.abs(normal(id + '-lobes').dot(normal('party-heart-' + ((i + 1) % 4) + '-lobes')))).toBeLessThan(.001);
            }
        }
        const contacts = foldClashes(sheet.panels, .002, { planeTol: .002, insideMargin: .01 });
        expect(summariseClashes(contacts)).toEqual([]);
        const maxErrorMm = layersFor(editorDxf(cut, row.scores, margins, bleed), dielineToDxf(sheet), row.w, row.h - row.apexY);
        const otherBleeds = [];
        if (key === 'white-350g') {
            const reference = readFileSync('resources/js/fixtures/dielines/party-favor-112030-160x160x160-white-350g-0.5mm-reference.dxf', 'utf8');
            const archive = generateDieline({ ...params, flapSizes: { ...params.flapSizes, bleed: 5 } });
            expect(archive.cutPath).toBe(sheet.cutPath);
            expect(archive.creasePaths).toEqual(sheet.creasePaths);
            const errors = layersFor(reference, dielineToDxf(archive), row.w, row.h - row.apexY);
            otherBleeds.push({ input, mode: 'Manufacture', bleed: 5, test: 'party112030Editor.test.ts', maxErrorMm: errors });
            const none = generateDieline({ ...params, flapSizes: { ...params.flapSizes, bleed: 0 } });
            expect(none.cutPath).toBe(sheet.cutPath);
            expect(none.bleedPath).toBe('');
            expect(dielineToDxf(none)).not.toContain('\n8\nBLEED\n');
        }
        if (extra) return;
        proofs['112030/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'party112030Editor.test.ts', maxErrorMm,
            ...(otherBleeds.length && { otherBleeds }),
        };
    });
}

afterAll(() => {
    if (process.env.PARTY_REPORT) writeFileSync(process.env.PARTY_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
