import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly } from '../three/assembly';
import { assemblyEdgeCoverage, isPanelJoin, panelEdgeJoins, type EdgeCoverage } from '../three/edgeExposure';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { hasCorrugatedCore, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { generateDieline, newBoxParams, resolveFlaps } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { buildDielineResult } from './result';
import { fourCornerManufactureProof } from './smallManufactureProofs';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const archive = readFileSync('resources/js/fixtures/dielines/four-corner-120100-180x120x50-e-1.5mm-geometry.dxf', 'utf8');
const slug = 'four-corner-tray';
const stock = 'corrugated-e';
const seed = earlier[slug] as BoxParams;
const initial = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(initial.params);
const drawing = drawingForMaterial(fresh, stock);
const sheet = generateDieline(drawing);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('120100 keeps the archived 180 × 120 × 50 mm E-flute profile separate from manual overrides', { timeout: 60_000 }, () => {
    expect(initial.material).toBe(stock);
    expect(choices).toHaveLength(20);
    expect(catalogueMeasurement(seed, 'unrelated')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, width: 110 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, stock)).toEqual(seed);
    expect(resolveFlaps(drawing)).toEqual({
        foldOffset: 1.5, slotRadius: 1.5, tab: 51.5, tabAngle: 3, tabRadius: 5,
        thumbWidth: 15, thumbDepth: 7.5, foldAngle: 45, bleed: 5,
    });
    expect(resolveFlaps(seed)).toMatchObject({ foldOffset: 1.2, slotRadius: 1.2, tab: 51.2, bleed: 3 });
    for (const variant of [seed, { ...fresh, length: 181 }, { ...fresh, thickness: 1.6 }, { ...fresh, flapSizes: { bleed: 4 } },
        { ...fresh, flapSizes: { slotRadius: 1.5 } }, { ...fresh, options: { window: true } }]) {
        const saved = { ...variant, measuredPaperPreset: undefined };
        expect(generateDieline(drawingForMaterial(variant, stock))).toEqual(generateDieline(saved));
    }
    expect(generateDieline(drawingForMaterial(fresh, 'unmeasured-stock'))).toEqual(generateDieline(seed));
    const inch: BoxParams = { ...fresh, unit: 'in', length: 7.0866, width: 4.7244, depth: 1.9685, thickness: .0591 };
    expect(generateDieline(drawingForMaterial(inch, stock))).toEqual(sheet);
});

it('120100 restores the measured DXF after a White 350 stock switch', { timeout: 60_000 }, () => {
    expect(createHash('sha256').update(archive).digest('hex')).toBe('6184baea6d238ba9f9f6d27a51af5875077ce672837ebfffe90a60ff2daee52d');
    expect(dielineToDxf(sheet)).toBe(dielineToDxf(fourCornerManufactureProof.getEvidence()!));
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: stock, source: { kind: 'parametric', params: fresh } });
    for (const name of ['white-350g', stock]) {
        const choice = choices.find(item => item.value === name)!;
        store.setMaterial(name, catalogueCaliper(fresh, name, choice.thicknessMm)!);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric tray');
        expect(material).toBe(name);
        expect(source.params.construction).toBe('folding');
        expect(source.params.thickness).toBe(name === stock ? 1.5 : .5);
        expect(isManufactureTemplate(source.params, material)).toBe(true);
        expect(hasCorrugatedCore(material, source.params.construction)).toBe(name === stock);
        const result = generateDieline(drawingForMaterial(source.params, material));
        if (name !== stock) {
            expect(result.cutPath).not.toBe(sheet.cutPath);
            expect(result.panels).not.toEqual(sheet.panels);
            expect(result.dxfBleed).toBe(true);
            continue;
        }
        expect(result).toEqual(sheet);
        expect(result.bleed).toBe(5);
        const report = compareDielineDxf(archive, dielineToDxf(result), .02);
        expect(report.referenceOverallMm).toEqual({ width: 280, height: 220 });
        expect(report.candidateOverallMm).toEqual(report.referenceOverallMm);
        expect([...report.unsupportedReference, ...report.unsupportedCandidate]).toEqual([]);
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(key => {
            const layer = report.layers[key];
            expect(layer.status, key + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [key, Math.ceil(max * 1e6) / 1e6];
        }));
        if (process.env.CORNER_ARCHIVE_REPORT) writeFileSync(process.env.CORNER_ARCHIVE_REPORT, JSON.stringify({
            '120100/four-corner-tray/corrugated-e': {
                input: [180, 120, 50, 1.5], mode: 'Manufacture', bleed: 5,
                source: 'archive-dxf', test: 'fourCornerArchive120100.test.ts', maxErrorMm,
            },
        }, null, 2) + '\n');
    }
});

it('120100 reconstructs the archived cut and all 12 scores directly from the nine preview faces', { timeout: 60_000 }, () => {
    expect(sheet.panels).toHaveLength(9);
    expect(sheet.creasePaths).toHaveLength(8);
    expect(sheet.solidCreasePaths).toHaveLength(4);
    const flat = buildDielineResult(sheet.panels);
    const report = compareDielineDxf(archive, dielineToDxf(flat), .02);
    expect(report.layers.cut.status).toBe('sampled match');
    expect(report.layers.crease.status).toBe('sampled match');
});

it('120100 keeps hinges joined, folds tabs inside the walls and distinguishes exposed cuts', { timeout: 60_000 }, () => {
    const panels = sheet.panels;
    const tree = buildFoldTree(panels);
    const pieces = buildAssembly(fresh.style, sheet, 1, 1.5);
    const coverage: EdgeCoverage = assemblyEdgeCoverage(pieces, 1.5).get(pieces[0].key)!;
    expect(pieces[0].plainEdges).toBeFalsy();
    expect(tree).toHaveLength(1);
    const visit = (node: FoldNode) => {
        const joins = panelEdgeJoins(node);
        for (const child of node.children) {
            const hinge = child.panel.hinge!;
            expect(isPanelJoin(hinge.a, hinge.b, joins)).toBe(true);
            expect(isPanelJoin(hinge.a, hinge.b, panelEdgeJoins(child))).toBe(true);
            visit(child);
        }
    };
    visit(tree[0]);
    const wall = panels.find(q => q.id === 'left')!;
    const [, , a, b] = wall.polygon;
    expect(coverage(wall.id, a, b, 1, 0)).toBe(false);
    expect(summariseClashes(foldClashes(panels, .002, { planeTol: .01, insideMargin: .025 }))).toEqual([]);
    let gap = 0;
    for (let i = 0; i <= 500; i++) {
        const matrices = panelMatrices(tree, i / 500);
        for (const p of panels) {
            if (!p.parentId || !p.hinge) continue;
            for (const tip of [p.hinge.a, p.hinge.b]) {
                const local = toWorld(tip).applyMatrix4(matrices.get(p.id)!);
                const parent = toWorld(tip).applyMatrix4(matrices.get(p.parentId)!);
                gap = Math.max(gap, local.distanceTo(parent));
            }
            if (i !== 500 || !p.id.startsWith('tab-')) continue;
            const points = p.polygon.map(q => toWorld(q).applyMatrix4(matrices.get(p.id)!));
            const x = p.id.endsWith('-left') ? -51.5 : -228.5;
            expect(Math.max(...points.map(q => Math.abs(q.x - x)))).toBeLessThan(1e-6);
            expect(Math.max(...points.map(q => q.y))).toBeCloseTo(50, 4);
            expect(Math.max(...points.map(q => p.id.startsWith('tab-back') ? q.z : 220 - q.z))).toBeCloseTo(101.5, 4);
        }
    }
    expect(gap).toBeLessThan(1e-6);
});
