import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams, Pt } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { Vector3 } from 'three';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { bounds, dimensionLimits, generateDieline, newBoxParams, validateParams } from './index';
import { convertStoredDimension, roundSize } from './geometry';
import { svgPathToPolylines } from './svgPath';
import { polygonDetails } from './constructionFlaps';
import { polygonProfile } from './styles/polygonEditor';
import { boxMaxThickness, boxStock } from '../three/boxStock';
import hexagon from './reference/polygon-112700-editor.json';
import octagon from './reference/polygon-113010-editor.json';

const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

const hexagonSeed = snapshot.products['hexagon-box'] as BoxParams;
const hexagonPreset = newBoxParams(catalogueMeasurement(hexagonSeed, 'hexagon-box')!.params);

it.each([
    ['white-300g', .42],
    ['white-350g', .5],
    ['corrugated-e', 1.5],
    ['corrugated-b', 3],
    ['corrugated-custom', 1],
    ['corrugated-custom', 1.5],
] as const)('112700 preserves the measured knife, scores, bleed and flap sizes in inches on %s (%s mm)', { timeout: 30_000 }, (stock, thickness) => {
    const mm = drawingForMaterial({ ...hexagonPreset, thickness }, stock);
    const inch = (value: number) => convertStoredDimension(value, 'mm', 'in');
    const exact: BoxParams = {
        ...mm, unit: 'in', length: inch(mm.length), width: inch(mm.width), depth: inch(mm.depth), thickness: inch(thickness),
    };
    const typed: BoxParams = {
        ...exact, length: roundSize(exact.length, 'in'), width: roundSize(exact.width, 'in'),
        depth: roundSize(exact.depth, 'in'), thickness: roundSize(exact.thickness, 'in'),
    };
    const millimetres = (v: number) => convertStoredDimension(v, 'in', 'mm');
    const roundTrip: BoxParams = {
        ...exact, unit: 'mm', length: millimetres(exact.length), width: millimetres(exact.width),
        depth: millimetres(exact.depth), thickness: millimetres(exact.thickness),
    };
    const expected = generateDieline(mm, stock);
    for (const p of [exact, typed, roundTrip]) {
        expect(polygonProfile(p)).toBe(polygonProfile(mm));
        const generated = generateDieline(p, stock);
        expect(generated.overallSize).toEqual(expected.overallSize);
        expect(generated.cutPath).toBe(expected.cutPath);
        expect(generated.creasePaths).toEqual(expected.creasePaths);
        expect(generated.bleedPath).toBe(expected.bleedPath);
        expect(dielineToDxf(generated)).toBe(dielineToDxf(expected));
        expect(polygonDetails(p)).toEqual(polygonDetails(mm));
    }
    const larger = roundSize(inch(121.6), 'in');
    expect(polygonProfile({ ...typed, length: larger, width: larger })).toBeUndefined();
});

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

const models = [
    { id: 112700, sides: 6, slug: 'hexagon-box', profiles: hexagon, faces: [
        'glue', 'wall-3', 'wall-4', 'wall-5', 'wall-0', 'wall-1',
        'wall-2', 'top-dust-4', 'top-dust-5', 'top-dust-1', 'top-dust-2', 'bottom-dust-4',
        'bottom-dust-5', 'bottom-dust-1', 'bottom-dust-2', 'top-lid', 'top-tuck', 'bottom-lid',
        'bottom-tuck',
    ] },
    { id: 113010, sides: 8, slug: 'octagon-box', profiles: octagon, faces: [
        'glue', 'wall-5', 'wall-6', 'wall-7', 'wall-0', 'wall-1',
        'wall-2', 'wall-3', 'wall-4', 'top-lid', 'top-tuck-left', 'top-tuck',
        'top-tuck-right', 'bottom-lid', 'bottom-tuck-left', 'bottom-tuck-right', 'bottom-tuck', 'top-dust-5',
        'top-dust-7', 'top-dust-1', 'top-dust-3', 'bottom-dust-5', 'bottom-dust-7', 'bottom-dust-1',
        'bottom-dust-3',
    ] },
] as const;

for (const { id, sides, slug, profiles, faces } of models) {
    const seed = snapshot.products[slug] as BoxParams;
    const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
    const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
    const other = sides === 6 ? 'octagon-box' : 'hexagon-box';

    it(id + ' pairs every available stock at the measured side and height', { timeout: 30_000 }, () => {
        const active = Object.keys(profiles).filter(k => !k.startsWith('corrugated-custom-'));
        expect(grades.map(g => g.value).sort()).toEqual(active.sort());
        expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
        expect(catalogueMeasurement(seed, other)).toBeUndefined();
        expect(fresh.options).toEqual({ sides });
    });

    it(id + ' preserves earlier drawings and excludes resized, edited and unknown profiles', { timeout: 30_000 }, () => {
        const base = drawingForMaterial(fresh, 'white-350g');
        for (const p of [
            { ...base, measuredPaperPreset: undefined },
            { ...base, measuredEditorStock: 'custom' },
            // 113010 in another board or size is drawn as read on Pacdora (customSize.test.ts).
            ...(sides === 6 ? [{ ...base, thickness: .51 }, { ...base, length: 128 }] : []),
            { ...base, options: { sides, window: true } },
            { ...base, flapSizes: { glue: 14 } },
        ]) {
            const before = generateDieline({ ...p, measuredPaperPreset: undefined, measuredEditorStock: undefined });
            const after = generateDieline(p);
            expect(after.cutPath).toBe(before.cutPath);
            expect(after.creasePaths).toEqual(before.creasePaths);
            expect(after.bleedPath).toBe(before.bleedPath);
            expect(after.panels).toEqual(before.panels);
        }
    });

    it(id + ' keeps the knife, scores and folding geometry when only bleed changes', { timeout: 30_000 }, () => {
        const params = drawingForMaterial(fresh, 'white-350g');
        const base = generateDieline(params);
        for (const bleed of [0, 6]) {
            const edited = generateDieline({ ...params, flapSizes: { bleed } });
            expect(edited.cutPath).toBe(base.cutPath);
            expect(edited.creasePaths).toEqual(base.creasePaths);
            expect(edited.panels).toEqual(base.panels);
            expect(edited.bleed).toBe(bleed);
            expect(edited.bleedPath).not.toBe(base.bleedPath);
            expect(Boolean(edited.bleedPath)).toBe(bleed > 0);
            expect(dielineToDxf(edited).includes('\n8\nBLEED\n')).toBe(bleed > 0);
        }
    });

    it(id + ' updates both the sheet and seated tongue on a stock change', { timeout: 30_000 }, () => {
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        const states = (['white-350g', 'corrugated-e', 'corrugated-b', 'white-350g'] as const).map(stock => {
            store.setMaterial(stock, profiles[stock].t);
            const { source, material } = useEditorStore.getState().design;
            if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
            const p = drawingForMaterial(source.params, material);
            const sheet = generateDieline(p);
            const tuck = sheet.panels.find(q => q.id === 'top-tuck')!;
            const pose = foldShape(sheet.panels, 1).place(tuck.id, tuck.hinge!.a).point;
            return { cut: sheet.cutPath, margin: sheet.bleedPath, folds: sheet.creasePaths, pose };
        });
        for (const i of [0, 1]) {
            expect(states[i].cut).not.toBe(states[i + 1].cut);
            expect(states[i].margin).not.toBe(states[i + 1].margin);
            expect(states[i].folds).not.toEqual(states[i + 1].folds);
            expect(states[i].pose.distanceTo(states[i + 1].pose)).toBeGreaterThan(.1);
        }
        expect(states[3]).toEqual(states[0]);
    });

    for (const [key, row] of Object.entries(profiles)) {
        const extra = key.startsWith('corrugated-custom-');
        const stock = extra ? 'corrugated-custom' : key;
        it(id + ' Manufacture ' + key + ' compares exported layers, scores, slits and folded faces', { timeout: 60_000 }, () => {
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
            expect(input).toEqual([120.6, 120.6, 161.6, t]);
            const sheet = generateDieline(params);
            const bleed = row.bleedMm;
            expect(sheet.bleed).toBe(bleed);
            const details = polygonDetails(params);
            expect(details.bleed.value).toBe(bleed);
            const cuts = sampleSvg(row.cut);
            const margin = sampleSvg(row.bleed);
            const shoulder = cuts.slice(1).find(c => c.points[0].y < 15)!;
            expect(shoulder.points.at(-1)!.y - 15).toBeCloseTo(details.lockNotch.value, 5);
            expect(15 - shoulder.points[0].y).toBeCloseTo(details.lockOffset.value, 5);
            expect(details.lockRadius.value).toBeCloseTo(t, 5);
            expect(details.tuckGap.value).toBeCloseTo(t, 5);
            expect(bounds([sampleSvg(row.faces[sides === 6 ? 7 : 17])[0].points]).height).toBeCloseTo(details.dust.value, 5);
            const count = sides * 3 + 1;
            expect(sheet.panels).toHaveLength(count);
            expect(row.faces).toHaveLength(count);
            expect(row.scores).toHaveLength(count - 1);
            expect(sheet.creasePaths).toHaveLength(count - 1);
            const panel = (name: string) => sheet.panels.find(q => q.id === name)!;
            const root = panel('wall-0');
            expect(bounds([root.polygon]).height).toBeCloseTo(161.6, 3);
            expect(bounds([root.polygon]).width).toBeCloseTo(120.6, 3);
            for (const [i, name] of faces.entries()) {
                const { polygon, hinge, parentId } = panel(name);
                const original = sampleSvg(row.faces[i])[0].points;
                expect(Math.max(outlineError(polygon, original), outlineError(original, polygon)), name).toBeLessThan(.02);
                if (!hinge) continue;
                const { a, b } = hinge;
                const centre = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }];
                expect(outlineError(centre, polygon), name).toBeLessThan(.001);
                expect(outlineError(centre, panel(parentId!).polygon), name).toBeLessThan(.001);
            }
            const topology = [true, ...Array(sides === 6 ? 4 : 16).fill(false)];
            expect(cuts.map(q => q.closed)).toEqual(topology);
            const knife = svgPathToPolylines(sheet.cutPath);
            if (id === 112700 && key === 'art-200g') {
                // Four shared dust edges are cut once each, separate from the outline.
                for (const slit of knife.slice(5)) {
                    expect(slit.pts).toHaveLength(2);
                    const [a, b] = slit.pts;
                    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(60 / Math.cos(Math.PI / 6), 3);
                }
                topology.push(false, false, false, false);
            }
            expect(knife.map(q => q.closed)).toEqual(topology);
            const tree = buildFoldTree(sheet.panels);
            expect(tree).toHaveLength(1);
            for (const progress of [0, .5, 1]) {
                const matrices = panelMatrices(tree, progress);
                expect(matrices.size).toBe(count);
                for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
            }
            expect(summariseClashes(foldClashes(sheet.panels, .01, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
            const folded = panelMatrices(tree, 1);
            const glue = panel('glue'), wall = panel(sides === 6 ? 'wall-2' : 'wall-4');
            const normal = new Vector3(0, 1, 0).transformDirection(folded.get(wall.id)!);
            const origin = toWorld(wall.polygon[0]).applyMatrix4(folded.get(wall.id)!);
            const seam = glue.polygon.map(p => Math.abs(toWorld(p).applyMatrix4(folded.get(glue.id)!).sub(origin).dot(normal)));
            expect(Math.max(...seam)).toBeLessThan(sides === 6 && stock === 'white-350g' ? .676 : .113);
            const maxErrorMm = layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
            if (extra) return;
            proofs[id + '/' + slug + '/' + stock] = {
                input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'polygonEditor.test.ts', maxErrorMm,
            };
        });
    }
}

afterAll(() => {
    if (process.env.POLY_REPORT) writeFileSync(process.env.POLY_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});

// 112700 parametric sweep, Pacdora 2026-12-30. Sheet formula:
// X = 6s - 2 + glue below t = 0.6, 6s - 4 + glue from t = 0.6,
// Y = D + 2*sqrt(3)*s + 2*(tuck - offset), offset = 1.5t to 0.5 mm
// then t, on a 0.05 grid, whatever the stock family. See the audit doc
// for the probe table.

const hexParams = (s: number, d: number, stock: string, t: number): BoxParams => ({
    style: 'polygon', length: s, width: s, depth: d, thickness: t,
    construction: 'folding', unit: 'mm', options: { sides: 6 },
    measuredPaperPreset: true, measuredEditorStock: stock,
});

it.each([
    [60, 40, 'white-300g', .42, 371, 272.55],
    [60, 40, 'kraft-190g', .26, 371, 273.05],
    [60, 40, 'corrugated-n', 1, 369, 271.85],
    [150, 100, 'white-300g', .42, 917, 658.32],
    [150, 100, 'kraft-190g', .26, 917, 658.82],
    // D=60 threshold sweep and 100 x 50 material sweep, 2026-12-30.
    [50, 60, 'white-300g', .42, 311, 253.91],
    [59, 60, 'white-300g', .42, 365, 285.08],
    [80, 60, 'white-300g', .42, 494, 361.83],
    [95, 60, 'white-300g', .42, 584, 413.79],
    [96, 60, 'white-300g', .42, 590, 417.25],
    [99, 60, 'white-300g', .42, 608, 427.65],
    [125, 60, 'white-300g', .42, 764, 521.71],
    [126, 60, 'white-300g', .42, 773, 525.18],
    [129, 60, 'white-300g', .42, 791, 535.57],
    [151, 60, 'white-300g', .42, 929, 621.78],
    [160, 60, 'white-300g', .42, 983, 652.96],
    [161, 60, 'white-300g', .42, 989, 656.42],
    [175, 60, 'white-300g', .42, 1073, 704.92],
    [176, 60, 'white-300g', .42, 1089, 708.38],
    [177, 60, 'white-300g', .42, 1095, 711.85],
    [178, 60, 'white-300g', .42, 1101, 715.31],
    [179, 60, 'white-300g', .42, 1107, 718.77],
    [180, 60, 'white-300g', .42, 1113, 732.24],
    [201, 60, 'white-300g', .42, 1249, 804.98],
    [210, 60, 'white-300g', .42, 1303, 836.16],
    [211, 60, 'white-300g', .42, 1309, 839.63],
    [225, 60, 'white-300g', .42, 1393, 888.12],
    [250, 60, 'white-300g', .42, 1543, 974.73],
    [300, 60, 'white-300g', .42, 1843, 1147.93],
    [500, 60, 'white-300g', .42, 3043, 1840.75],
    [500, 33, 'white-300g', .42, 3043, 1797.75],
    [750, 60, 'white-300g', .42, 4543, 2706.78],
    [900, 60, 'white-300g', .42, 5443, 3226.39],
    [100, 50, 'white-300g', .42, 614, 425.11],
    [100, 50, 'white-350g', .5, 614, 424.91],
    [100, 50, 'white-400g', .55, 614, 425.31],
    [100, 50, 'kraft-190g', .26, 614, 425.61],
    [100, 50, 'kraft-250g', .33, 614, 425.41],
    [100, 50, 'kraft-350g', .46, 614, 425.01],
    [100, 50, 'kraft-custom', .5, 614, 424.91],
    [100, 50, 'art-200g', .2, 614, 425.81],
    [100, 50, 'art-350g', .32, 614, 425.41],
    [100, 50, 'art-custom', .2, 614, 425.81],
    // Custom thickness sweep: overall follows the caliper alone, not the
    // family. Setback 1.5t to 0.5 then t, on a 0.05 grid (0.51 reads the
    // same height as 0.33); width drops 2 mm at t = 0.6.
    [100, 50, 'kraft-custom', .2, 614, 425.81],
    [100, 50, 'kraft-custom', .51, 614, 425.41],
    [100, 50, 'kraft-custom', .55, 614, 425.31],
    [100, 50, 'kraft-custom', .6, 612, 425.21],
    [100, 50, 'kraft-custom', .8, 612, 424.81],
    [100, 50, 'art-custom', .35, 614, 425.41],
    [100, 50, 'art-custom', .5, 614, 424.91],
    [100, 50, 'corrugated-custom', .8, 612, 424.81],
    [100, 50, 'corrugated-custom', 1.5, 612, 423.41],
    [100, 50, 'corrugated-custom', 3, 612, 420.41],
    [900, 300, 'white-210g', .27, 5443, 3466.89],
    [900, 300, 'white-250g', .35, 5443, 3466.69],
    [900, 300, 'white-300g', .42, 5443, 3466.39],
    [900, 300, 'white-350g', .5, 5443, 3466.19],
    [900, 300, 'white-400g', .55, 5443, 3466.59],
    [900, 300, 'kraft-250g', .33, 5443, 3466.69],
    [900, 300, 'kraft-350g', .46, 5443, 3466.29],
    [900, 300, 'kraft-custom', .5, 5443, 3466.19],
    [900, 300, 'art-200g', .2, 5443, 3467.09],
    [900, 300, 'art-350g', .32, 5443, 3466.69],
    [900, 300, 'corrugated-n', 1, 5441, 3465.69],
    [900, 300, 'corrugated-f', 1.2, 5441, 3465.29],
    [900, 300, 'corrugated-e', 1.5, 5441, 3464.69],
    [900, 300, 'corrugated-b', 3, 5441, 3461.69],
    [900, 300, 'corrugated-c', 4, 5441, 3459.69],
    [900, 300, 'corrugated-be', 4, 5441, 3459.69],
    [900, 300, 'corrugated-custom', 1.5, 5441, 3464.69],
    // Same custom sweep at 900 x 300 (kraft/art custom to their range
    // tops, corrugated custom from 0.8): 0.8 reads alike in both families.
    [900, 300, 'kraft-custom', .2, 5443, 3467.09],
    [900, 300, 'kraft-custom', .51, 5443, 3466.69],
    [900, 300, 'kraft-custom', .6, 5441, 3466.49],
    [900, 300, 'kraft-custom', .8, 5441, 3466.09],
    [900, 300, 'art-custom', .2, 5443, 3467.09],
    [900, 300, 'art-custom', .5, 5443, 3466.19],
    [900, 300, 'corrugated-custom', .8, 5441, 3466.09],
    [900, 300, 'corrugated-custom', 3, 5441, 3461.69],
    [900, 300, 'corrugated-custom', 4, 5441, 3459.69],
    // Pacdora's clamp: side and height both stop at 2000.5 on white 300 g.
    [2000.5, 2000.5, 'white-300g', .42, 12046, 8979.14],
] as const)('112700 parametric %s x %s on %s is %s x %s', { timeout: 30_000 }, (s, d, stock, t, x, y) => {
    const p = hexParams(s, d, stock, t);
    const result = generateDieline(p, stock);
    expect(result.overallSize.width).toBeCloseTo(x, 2);
    expect(result.overallSize.height).toBeCloseTo(y, 2);
    expect(result.bleed).toBe(stock.startsWith('corrugated-') ? 5 : 3);
    // Emitted segments, not just the label: 18 creases (5 walls, glue,
    // 8 dust, 2 lids, 2 tucks) and a cut outline at the sheet bounds.
    expect(result.creasePaths).toHaveLength(18);
    expect(result.cutPath).not.toMatch(/NaN|Infinity/);
    const sheet = bounds(result.panels.map(panel => panel.polygon));
    expect(sheet.width).toBeCloseTo(x, 2);
    expect(sheet.height).toBeCloseTo(y, 2);
    const glue = bounds([result.panels.find(panel => panel.id === 'glue')!.polygon]);
    expect(glue.width).toBeCloseTo(polygonDetails(p).glue.value, 3);
});

it('112700 at t = 0.8 draws the same cut geometry in custom kraft and custom corrugated', () => {
    // The families meet at 0.8 (kraft custom top, corrugated custom
    // bottom); only the bleed stays with the family, 3 mm against 5 mm.
    for (const [s, d] of [[100, 50], [900, 300]] as const) {
        const kraft = generateDieline(hexParams(s, d, 'kraft-custom', .8), 'kraft-custom');
        const board = generateDieline(hexParams(s, d, 'corrugated-custom', .8), 'corrugated-custom');
        expect(kraft.overallSize).toEqual(board.overallSize);
        expect(kraft.cutPath).toBe(board.cutPath);
        expect(kraft.creasePaths).toEqual(board.creasePaths);
        expect(kraft.panels).toEqual(board.panels);
        expect(kraft.bleed).toBe(3);
        expect(board.bleed).toBe(5);
    }
    // No stock slug carried in the params: 0.8 still takes board geometry.
    const bare = generateDieline({ ...hexParams(100, 50, 'corrugated-custom', .8), measuredEditorStock: undefined });
    expect(bare.overallSize.width).toBeCloseTo(612, 2);
    expect(bare.overallSize.height).toBeCloseTo(424.81, 2);
});

it('112700 glue, tuck and dust follow the side classes read on Pacdora', () => {
    const at = (s: number) => polygonDetails(hexParams(s, 161.6, 'white-350g', .5));
    for (const [s, glue, tuck, dust] of [
        [50, 13, 11, 25], [59, 13, 11, 30], [60, 13, 13, 30], [61, 13, 13, 31],
        [63, 16, 13, 32], [80, 16, 13, 40], [95, 16, 13, 48], [99, 16, 13, 50],
        [100, 16, 15, 50], [125, 16, 15, 63], [126, 19, 15, 63], [129, 19, 15, 65],
        [130, 19, 20, 65], [150, 19, 20, 75], [151, 25, 20, 76], [160, 25, 20, 80],
        [170, 25, 20, 85], [175, 25, 20, 88], [176, 35, 20, 88], [177, 35, 20, 89],
        [178, 35, 20, 89], [179, 35, 20, 90], [180, 35, 25, 90],
        [185, 35, 25, 93], [200, 35, 25, 100], [201, 45, 25, 101], [210, 45, 25, 105],
        [250, 45, 25, 125], [300, 45, 25, 150], [900, 45, 25, 450],
    ] as const) {
        expect(at(s).glue.value, 'glue at ' + s).toBe(glue);
        expect(at(s).tuck.value, 'tuck at ' + s).toBe(tuck);
        expect(at(s).dust.value, 'dust at ' + s).toBe(dust);
    }
    // Tuck capped at ceil(D / 2): 500 x 33 reads tuck 17, not the side class 25.
    expect(polygonDetails(hexParams(500, 33, 'white-300g', .42)).tuck.value).toBe(17);
});

it('112700 stock availability moves with the side', () => {
    const at = (s: number, d: number) => hexParams(s, d, 'white-350g', .5);
    expect(boxStock(at(60, 40), 'corrugated-n')).toBe('on');
    expect(boxStock(at(120.6, 161.6), 'corrugated-b')).toBe('on');
    expect(boxStock(at(120.6, 161.6), 'corrugated-c')).toBe('greyed');
    expect(boxStock(at(250, 161.6), 'corrugated-c')).toBe('on');
    expect(boxStock(at(900, 300), 'corrugated-be')).toBe('on');
    expect(boxStock(at(900, 300), 'corrugated-a')).toBe('greyed');
    expect(boxStock(at(900, 300), 'corrugated-bb')).toBe('greyed');
    expect(boxStock(at(900, 300), 'kraft-120g')).toBe('greyed');
    expect(boxStock(at(900, 300), 'kraft-190g')).toBe('greyed');
    expect(boxStock(at(500, 161.6), 'kraft-190g')).toBe('on');
    expect(boxStock(at(900, 300), 'kraft-250g')).toBe('on');
    expect(boxMaxThickness(at(120.6, 161.6))).toBe(3);
    expect(boxMaxThickness(at(900, 300))).toBe(4);
});

it('112700 size modes reinterpret the entered size and inches match mm', () => {
    const base = hexParams(900, 300, 'white-300g', .42);
    const inner = generateDieline({ ...base, hexagon112700SizeMode: 'inside' }, 'white-300g');
    expect(inner.overallSize.width).toBeCloseTo(5446, 2);
    expect(inner.overallSize.height).toBeCloseTo(3469.62, 2);
    const outer = generateDieline({ ...base, hexagon112700SizeMode: 'outer' }, 'white-300g');
    expect(outer.overallSize.width).toBeCloseTo(5440.96, 2);
    expect(outer.overallSize.height).toBeCloseTo(3465.03, 2);
    const small = hexParams(60, 40, 'white-300g', .42);
    const inch: BoxParams = {
        ...small, unit: 'in',
        length: 60 / 25.4, width: 60 / 25.4, depth: 40 / 25.4, thickness: .42 / 25.4,
    };
    const mmResult = generateDieline(small, 'white-300g');
    const inchResult = generateDieline(inch, 'white-300g');
    expect(inchResult.overallSize.width).toBeCloseTo(mmResult.overallSize.width, 3);
    expect(inchResult.overallSize.height).toBeCloseTo(mmResult.overallSize.height, 3);
    expect(inchResult.creasePaths).toEqual(mmResult.creasePaths);
});

it('112700 accepts Pacdora\'s 2000.5 clamp for side and height, octagon unchanged', () => {
    const atClamp = hexParams(2000.5, 2000.5, 'white-300g', .42);
    expect(dimensionLimits(atClamp, 'length').max).toBe(2000.5);
    expect(dimensionLimits(atClamp, 'depth').max).toBe(2000.5);
    expect(validateParams(atClamp, 'white-300g')).toEqual([]);
    const sheet = generateDieline(atClamp, 'white-300g');
    expect(sheet.overallSize.width).toBeCloseTo(12046, 2);
    expect(sheet.overallSize.height).toBeCloseTo(8979.14, 2);
    // Past the clamp still refuses, and the octagon keeps the shared limit.
    expect(validateParams(hexParams(2000.6, 2000.5, 'white-300g', .42), 'white-300g')).not.toEqual([]);
    expect(validateParams(hexParams(2000.5, 2000.6, 'white-300g', .42), 'white-300g')).not.toEqual([]);
    expect(dimensionLimits({ style: 'polygon', options: { sides: 8 } }, 'length').max).toBe(1200);
    expect(dimensionLimits({ style: 'polygon', options: { sides: 8 } }, 'depth').max).toBe(1200);
});
