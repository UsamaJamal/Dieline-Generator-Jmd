import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import readings from '@/fixtures/dielines/hex-lid-base-161080-editor.json';
import { buildOverallDimensionSpecs, formatDimension } from '@/components/editor/dielineAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, DielineResult } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly, HEX_LID_STEPS } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg, type Path } from './editorSvgReference';
import { bounds, extractPart, generateDieline, newBoxParams, resolveFlaps } from './index';

const slug = 'custom-dimensions-boxes-with-lid';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);

// Editor SVG order. Its first tray is the base even though the lid is higher on the sheet.
const tray = ['wall-5', 'inner-5', 'tab-5', 'tab-0', 'inner-0', 'corner-0-left', 'wall-0',
    'corner-0-right', 'wall-1', 'inner-1', 'tab-1', 'base', 'corner-4-left', 'wall-4', 'corner-4-right',
    'inner-4', 'tab-4', 'wall-3', 'inner-3', 'tab-3', 'corner-2-left', 'wall-2', 'corner-2-right', 'inner-2', 'tab-2'];
const names = [...tray, ...tray.map(id => 'lid-' + id)];
const load = (stock: string, t: number) => {
    const store = useEditorStore.getState();
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    return drawingForMaterial(source.params, material);
};
const open = () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
};

it('161080 uses the observed grade controls at the Manufacture preset', () => {
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(readings).filter(k => !k.includes('-custom-')).sort());
    expect(catalogueMeasurement(seed, slug)?.material).toBe('white-350g');
    expect(catalogueCaliper(fresh, 'corrugated-f')).toBe(1);
    expect(catalogueCaliper(seed, 'corrugated-f')).toBe(1.2);
    for (const stock of ['white-custom', 'kraft-custom']) {
        expect(catalogueCaliper(fresh, stock)).toBe(.5);
        expect(thicknessRange(fresh, stock)).toEqual({ min: .1, max: .8, fixed: false });
    }
    expect(thicknessRange(fresh, 'art-custom')).toEqual({ min: .1, max: .5, fixed: false });
    expect(thicknessRange(fresh, 'corrugated-f')).toEqual({ min: 1, max: 1, fixed: true });
    expect(thicknessRange(fresh, 'corrugated-n')).toEqual({ min: .8, max: 1, fixed: false });
    expect(thicknessRange(fresh, 'corrugated-custom')).toMatchObject({ min: .8, max: 1 });
});

it('161080 keeps the archived white board and unmeasured drawings on the original generator', () => {
    expect(catalogueMeasurement({ ...seed, depth: 60 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { tab: 10 } }, slug)).toBeUndefined();
    const archived = generateDieline(seed);
    expect(archived.bleed).toBe(5);
    expect(archived.dxfBleed).toBeFalsy();
    const n = { ...drawingForMaterial(fresh, 'corrugated-n'), thickness: 1 };
    for (const variant of [
        { ...n, depth: 60 }, { ...n, length: 65, width: 65 }, { ...n, thickness: .88 },
        { ...n, measuredEditorStock: 'unlisted' }, { ...n, measuredPaperPreset: undefined },
        { ...n, flapSizes: { standard: true, tab: 11 } },
    ]) {
        expect(generateDieline(variant)).toEqual(generateDieline({ ...variant, measuredEditorStock: undefined }));
    }
});

it('161080 updates the inner walls and bleed in the same design, including a return to white board', () => {
    open();
    const states = (['white-350g', 'corrugated-n', 'white-350g'] as const).map(stock => {
        const t = readings[stock].t;
        const sheet = generateDieline(load(stock, t));
        const scene = buildAssembly('hex-lid-base', sheet, .66, t);
        const base = scene.find(piece => piece.key === 'base')!;
        const matrix = panelMatrices(buildFoldTree(base.result.panels), base.fold).get('inner-3')!;
        return { cuts: sheet.cutPath, bleed: sheet.bleedPath, pose: matrix.elements };
    });
    expect(states[0].cuts).not.toBe(states[1].cuts);
    expect(states[0].bleed).not.toBe(states[1].bleed);
    expect(states[0].pose).not.toEqual(states[1].pose);
    expect(states[0]).toEqual(states[2]);
});

it('161080 keeps the knife and scores when editing or removing the bleed', () => {
    const p = drawingForMaterial(fresh, 'white-350g');
    const sheet = generateDieline(p);
    for (const bleed of [0, 4]) {
        const edited = generateDieline({ ...p, flapSizes: { standard: true, bleed } });
        expect(edited.panels).toEqual(sheet.panels);
        expect(edited.cutPath).toBe(sheet.cutPath);
        expect(edited.creasePaths).toEqual(sheet.creasePaths);
        expect(edited.bleed).toBe(bleed);
        for (const part of ['lid', 'base']) {
            const print = extractPart(edited, part);
            expect(print.bleed).toBe(bleed);
            expect(Boolean(print.bleedPath)).toBe(bleed > 0);
            expect(print.cutPath).toBe(extractPart(sheet, part).cutPath);
        }
        expect(edited.bleedPath).not.toBe(sheet.bleedPath);
        expect(dielineToDxf(edited).includes('\n8\nBLEED\n')).toBe(bleed > 0);
    }
});

// A repeated knife segment can pass a distance-only comparison.
function pathLength(lines: Path[]) {
    let sum = 0;
    for (const { points, closed } of lines) {
        for (let i = closed ? 0 : 1; i < points.length; i++) {
            const a = points.at(i - 1)!, b = points[i];
            sum += Math.hypot(a.x - b.x, a.y - b.y);
        }
    }
    return sum;
}

function checkAssembly(sheet: DielineResult, t: number) {
    for (const part of ['lid', 'base']) {
        const faces = sheet.panels.filter(p => p.part === part);
        expect(faces).toHaveLength(25);
        expect(buildFoldTree(faces)).toHaveLength(1);
        // Include all six inner walls and the fold-in tabs, even during the last stage.
        expect(summariseClashes(foldClashes(faces, .005, { planeTol: .025, insideMargin: .1 })), part).toEqual([]);
    }
    for (let i = 0; i <= 100; i++) {
        const progress = i / 100;
        const pieces = buildAssembly('hex-lid-base', sheet, progress, t);
        const base = pieces.find(p => p.key === 'base')!;
        const lid = pieces.find(p => p.key === 'lid')!;
        if (base.fold > 0) expect(lid.fold).toBe(1);
        if (progress > HEX_LID_STEPS.over[0]) expect(base.fold).toBe(1);
        const b = pieceWorldBounds(base), l = pieceWorldBounds(lid);
        if (progress >= HEX_LID_STEPS.stand[0] && progress <= HEX_LID_STEPS.over[1]) {
            expect(l.clone().expandByScalar(-.5).intersectsBox(b)).toBe(false);
        }
        if (progress === 1) {
            expect(l.max.y).toBeGreaterThan(b.max.y);
            expect(l.min.y - b.min.y).toBeCloseTo(5.05, 2);
            expect((l.max.z - l.min.z - (b.max.z - b.min.z)) / 2).toBeCloseTo(2.5, 2);
            expect((l.min.x + l.max.x) / 2).toBeCloseTo((b.min.x + b.max.x) / 2, 2);
        }
    }
}

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
for (const [key, row] of Object.entries(readings)) {
    const extra = key.includes('-custom-');
    const stock = extra ? key.split('-custom-')[0] + '-custom' : key;
    it('161080 Manufacture ' + key + ' checks both trays against editor paths and folds without crossings', { timeout: 60_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const t = extra ? row.t : catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        open();
        const params = load(stock, t);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect(params.measuredEditorStock).toBe(stock);
        expect(params.construction).toBe('folding');
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([61.6, 61.6, 45.6, t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        const flaps = resolveFlaps(params);
        expect(sheet.combinedSheet).toBe(true);
        expect(sheet.bleed).toBe(bleed);
        expect(flaps.bleed).toBe(bleed);
        expect(sheet.panels).toHaveLength(50);
        expect(sheet.creasePaths).toHaveLength(48);
        expect(row.scores).toHaveLength(49);
        expect(row.scores[48]).toEqual(row.scores[8]); // editor repeats the back-wall crease
        const cut = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(cut.filter(p => p.closed)).toHaveLength(2);
        expect(cut.filter(p => !p.closed)).toHaveLength(12);
        expect(margin.filter(p => p.closed)).toHaveLength(2);
        const frame = bounds(cut.map(p => p.points));
        const [baseLabel, lidLabel, widthLabel, lidWidth] = row.labels;
        for (const side of ['outside', 'inside'] as const) {
            const arrows = buildOverallDimensionSpecs(sheet, side);
            expect(arrows.map(a => formatDimension(a.valueMm, 'mm'))).toEqual(
                [lidWidth, lidLabel, widthLabel, baseLabel].map(n => n + ' mm'),
            );
            expect(arrows[0].y1).toBeLessThan(0);
            expect(arrows[2].y1).toBeGreaterThan(sheet.overallSize.height);
            expect(arrows[3].y1 - arrows[1].y2).toBeCloseTo(flaps.partGap, 4);
            expect(arrows[1].x1).toBeGreaterThan(sheet.overallSize.width);
            expect(arrows[3].x1).toEqual(arrows[1].x1);
        }
        expect(Math.abs(frame.height - baseLabel - lidLabel - flaps.partGap)).toBeLessThan(.011);
        expect(frame.width - widthLabel).toBeCloseTo(t, 2);
        expect(Math.abs(pathLength(sampleSvg(sheet.cutPath)) - pathLength(cut))).toBeLessThan(.02);
        expect(flaps.foldOffset).toBeCloseTo(t, 4);
        expect(flaps.innerRelief).toBeCloseTo(4 * t, 4);
        expect(frame.minX).toBeCloseTo(-t / 2, 5);
        expect(row.faces).toHaveLength(50);
        const faces = new Map(sheet.panels.map(p => [p.id, p]));
        for (const [i, id] of names.entries()) {
            const polygon = faces.get(id)!.polygon;
            const points = sampleSvg(row.faces[i])[0].points.map(({ x, y }) => ({ x: x - frame.minX, y: y - frame.minY }));
            expect(Math.max(maxGap(points, polygon), maxGap(polygon, points)), id).toBeLessThan(.002);
        }
        const result = compareDielineDxf(editorDxf(cut, row.scores, margin, bleed), dielineToDxf(sheet), .02);
        for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
            expect(size.width).toBeCloseTo(row.w, 2);
            expect(size.height).toBeCloseTo(row.h, 2);
        }
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(max * 1e6) / 1e6];
        }));
        // Print export extracts two local drawings from the combined sheet.
        const split = lidLabel + flaps.partGap / 2;
        for (const part of ['lid', 'base']) {
            const contains = (y: number) => part === 'lid' ? y < split : y > split;
            const ref = editorDxf(cut.filter(c => contains(c.points[0].y)), row.scores.filter(s => contains(s[1])),
                margin.filter(c => contains(c.points[0].y - bleed)), bleed);
            const print = extractPart(sheet, part);
            const check = compareDielineDxf(ref, dielineToDxf(print), .02);
            const partLayers = check.layers as Record<string, Layer>;
            for (const layer of ['cut', 'crease', 'bleed']) {
                expect(partLayers[layer].status, part + ' ' + layer).toBe('sampled match');
            }
        }
        checkAssembly(sheet, t);
        if (extra) return;
        proofs['161080/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'hexLid161080Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.LID_REPORT) writeFileSync(process.env.LID_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
