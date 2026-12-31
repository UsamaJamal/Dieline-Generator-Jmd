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
import { bounds, generateDieline, newBoxParams } from './index';
import { svgPathToPolylines } from './svgPath';
import { polygonDetails } from './constructionFlaps';
import hexagon from './reference/polygon-112700-editor.json';
import octagon from './reference/polygon-113010-editor.json';

const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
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
