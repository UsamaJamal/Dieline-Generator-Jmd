import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { assemblyEdgeCoverage, isPanelJoin, panelEdgeJoins } from '../three/edgeExposure';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, type FoldNode } from '../three/foldTree';
import { hasCorrugatedCore, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { buildAssembly, ROLL_LID_STEPS } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { union } from './geometry';
import { sheetBoxes } from './result';
import { extractPart, generateDieline, newBoxParams } from './index';
import rows from './reference/lock-lid-160024-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const row = rows['160024'];
const slug = 'box-with-lid';
const seed = added[slug] as BoxParams;
const initial = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(initial.params);
const stock = 'corrugated-e';
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);
const sheet = generateDieline(drawingForMaterial(fresh, stock));
const cuts = sampleSvg(row.cut);
const bleeds = sampleSvg(row.bleed);
const parts = ['base', 'lid'] as const;

it('160024 only selects the captured E-flute profile on the fresh 302 × 302 × 251 mm preset', { timeout: 60_000 }, () => {
    expect(row.slug).toBe(slug);
    expect(row.input).toEqual([fresh.length, fresh.width, fresh.depth, fresh.thickness]);
    expect(row.material).toBe(stock);
    expect(initial.material).toBe(stock);
    expect(choices).toHaveLength(21);
    expect(catalogueMeasurement(seed, 'unrelated')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, depth: 60 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, stock)).toEqual(seed);
    for (const variant of [seed, { ...fresh, length: 300 }, { ...fresh, thickness: 1.6 }, { ...fresh, flapSizes: { bleed: 6 } }]) {
        const saved = { ...variant, measuredPaperPreset: undefined };
        expect(generateDieline(drawingForMaterial(variant, stock))).toEqual(generateDieline(saved));
    }
    const manual = { ...fresh, thickness: 1.47 };
    expect(generateDieline(drawingForMaterial(manual, 'corrugated-custom'))).toEqual(generateDieline({ ...seed, thickness: 1.47 }));
    const inch: BoxParams = { ...fresh, unit: 'in', length: 11.8898, width: 11.8898, depth: 9.8819, thickness: .0591 };
    expect(generateDieline(drawingForMaterial(inch, stock))).toEqual(sheet);
});

it('160024 switches to White 350 and restores the E-flute slots, caliper and fold sequence', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: stock, source: { kind: 'parametric', params: fresh } });
    for (const name of ['white-350g', stock]) {
        const choice = choices.find(item => item.value === name)!;
        store.setMaterial(name, catalogueCaliper(fresh, name, choice.thicknessMm)!);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
        expect(material).toBe(name);
        expect(source.params.construction).toBe('folding');
        expect(source.params.thickness).toBe(name === stock ? 1.5 : .5);
        expect(isManufactureTemplate(source.params, material)).toBe(true);
        expect(hasCorrugatedCore(material, source.params.construction)).toBe(name === stock);
        const result = generateDieline(drawingForMaterial(source.params, material));
        if (name === stock) expect(result).toEqual(sheet);
        else {
            expect(result.cutPath).not.toBe(sheet.cutPath);
            expect(result.panels).not.toEqual(sheet.panels);
            expect(result.dxfBleed).toBe(true);
        }
    }
});

it('160024 keeps both trays, eight open slits and all 18 printable faces', () => {
    expect(sheetBoxes(sheet).map(({ part, x, y, width, height }) => [part, x, y, width, height])).toEqual([
        ['base', 0, 0, ...row.parts[0]], ['lid', 819, 163.25, ...row.parts[1]],
    ]);
    expect(cuts.filter(c => c.closed)).toHaveLength(2);
    expect(cuts.filter(c => !c.closed && c.points.length > 2)).toHaveLength(8);
    expect(sheet.panels.filter(p => p.id.includes('lock-'))).toHaveLength(8);
    expect(sheet.creasePaths).toHaveLength(16);
    // The 17th SVG stroke is a 0.001 mm retrace at the base corner.
    expect(row.scores[16]).toEqual([553, 251, 553, 251.001]);
    const ids = parts.flatMap(part => {
        const face = ['side-left', 'side-right', 'wall-back', 'wall-front',
            'flap-back-left', 'flap-back-right', 'flap-front-left', 'flap-front-right'];
        return part === 'base' ? ['base', ...face] : ['lid-top', ...face.map(id => 'lid-' + id)];
    });
    expect(ids).toHaveLength(row.faces.length);
    for (const [i, id] of ids.entries()) {
        // Tabs have a separate moving panel in the preview, with no score or cut across the join.
        const polys = sheet.panels.filter(p => p.id === id || p.faceOf === id && p.id.includes('tab-'));
        const faces = union(polys.map(p => p.polygon));
        expect(faces, id).toHaveLength(1);
        const outline = sampleSvg(row.faces[i])[0].points;
        expect(Math.max(maxGap(outline, faces[0]), maxGap(faces[0], outline)), id).toBeLessThan(.01);
    }
});

it('160024 aligns the two trays, passes the lid over the base and exposes E-flute only at cuts', { timeout: 60_000 }, () => {
    const assembly = (p: number) => buildAssembly(fresh.style, sheet, p, 1.5);
    const [flatBase, flatLid] = assembly(0).map(pieceWorldBounds);
    expect(flatBase.min.x - flatLid.max.x).toBeCloseTo(15, 4);
    for (let i = 0; i <= 100; i++) {
        const p = ROLL_LID_STEPS.over[0] + (ROLL_LID_STEPS.over[1] - ROLL_LID_STEPS.over[0]) * i / 100;
        const [base, lid] = assembly(p).map(pieceWorldBounds);
        expect(lid.clone().expandByScalar(-.5).intersectsBox(base)).toBe(false);
    }
    const pieces = assembly(1);
    const flatCoverage = assemblyEdgeCoverage(assembly(0), 1.5);
    const coverage = assemblyEdgeCoverage(pieces, 1.5);
    const [base, lid] = pieces.map(pieceWorldBounds);
    expect(lid.max.y - base.max.y).toBeCloseTo(.05, 3);
    for (const piece of pieces) {
        expect(piece.plainEdges).toBe(false);
        const covered = coverage.get(piece.key)!;
        const panels = piece.result.panels;
        expect(summariseClashes(foldClashes(panels, .005, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
        const visit = (node: FoldNode) => {
            const joins = panelEdgeJoins(node);
            for (const child of node.children) {
                const hinge = child.panel.hinge!;
                expect(isPanelJoin(hinge.a, hinge.b, joins)).toBe(true);
                expect(isPanelJoin(hinge.a, hinge.b, panelEdgeJoins(child))).toBe(true);
                visit(child);
            }
        };
        buildFoldTree(panels).forEach(visit);
        const side = panels.find(p => p.id.endsWith('side-left'))!;
        const [, a, b] = side.polygon;
        // The base rim meets the lid. The lower lid rim sits against the
        // base wall. Both free edges are exposed on the unfolded sheet.
        expect(flatCoverage.get(piece.key)!(side.id, a, b, 1, 0)).toBe(false);
        expect(covered(side.id, a, b, 1, 0)).toBe(true);
    }
    expect(buildAssembly(seed.style, generateDieline(seed), 1, 1.5).every(p => p.plainEdges)).toBe(true);
});

it('160024 exports both individual trays in their own coordinate systems with a 5 mm bleed', () => {
    for (const [i, part] of parts.entries()) {
        const inside = (x: number) => (x > 810) === (part === 'lid');
        const source = editorDxf(cuts.filter(c => inside(c.points[0].x)), row.scores.filter(s => inside(s[0])), [bleeds[i]], row.bleedMm);
        const result = compareDielineDxf(source, dielineToDxf(extractPart(sheet, part)), .02);
        for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
            expect([size.width, size.height]).toEqual(row.parts[i]);
        }
        for (const layer of ['cut', 'crease', 'bleed']) {
            expect(result.layers[layer].status, part + ' ' + layer).toBe('sampled match');
        }
    }
});

it('160024 E-flute DXF matches measured cuts, both sets of scores and the 5 mm bleed', () => {
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.bleed).toBe(row.bleedMm);
    const source = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
    const result = compareDielineDxf(source, dielineToDxf(sheet), .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
        expect(size.width).toBeCloseTo(row.w, 5);
        expect(size.height).toBeCloseTo(row.h, 5);
    }
    const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(key => {
        const layer = result.layers[key];
        expect(layer.status, key + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [key, Math.ceil(max * 1e6) / 1e6];
    }));
    const report = { ['160024/' + slug + '/' + stock]: {
        input: row.input, mode: 'Manufacture', bleed: row.bleedMm,
        source: 'editor-svg', test: 'lockLid160024Editor.test.ts', maxErrorMm,
    } };
    if (process.env.BOX_LID_REPORT) writeFileSync(process.env.BOX_LID_REPORT, JSON.stringify(report, null, 2) + '\n');
});
