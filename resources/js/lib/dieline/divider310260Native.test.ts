import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, DielineResult } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { isPanelJoin, panelEdgeJoins } from '../three/edgeExposure';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldedBounds } from '../three/foldShape';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld, type FoldNode } from '../three/foldTree';
import { coincidentPanels, panelLayers } from '../three/layers';
import { hasCorrugatedCore, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { generateDieline, newBoxParams, resolveFlaps } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { withFreshManufactureProduct } from './measuredManufactureCases';

const slug = 'inserts-dividers';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)?.params ?? seed);

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

function select(stock: string) {
    const choice = pickerMaterialGroups(fresh).flatMap(g => g.items).find(g => g.value === stock && !g.disabled)!;
    useEditorStore.getState().setMaterial(stock, catalogueCaliper(fresh, stock, choice.thicknessMm)!);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric divider');
    expect(source.params.construction).toBe('folding');
    if (stock === 'corrugated-e') expect(isManufactureTemplate(source.params, stock)).toBe(true);
    expect(material).toBe(stock);
    const p = drawingForMaterial(source.params, material);
    expect(hasCorrugatedCore(material, p.construction)).toBe(stock === 'corrugated-e');
    return { params: p, sheet: generateDieline(p) };
}

function checkFold({ panels, foldPlane }: DielineResult) {
    expect(foldPlane).toBe('center');
    expect(panels).toHaveLength(9);
    const tree = buildFoldTree(panels);
    expect(tree).toHaveLength(1);
    const nodes = new Map<string, FoldNode>();
    function visit(node: FoldNode) {
        nodes.set(node.panel.id, node);
        node.children.forEach(visit);
    }
    visit(tree[0]);
    const joints = panels.flatMap(p => p.hinge ? [{ id: p.id, parent: p.parentId!, line: p.hinge }] : []);
    // Each lock is also attached on its far edge, beyond the fold tree.
    // Both surfaces of this uncut seam hide the corrugated cross-section.
    for (const [id, parent, x] of [['wall-a-lock-right', 'wall-b', 94.5], ['wall-c-lock-right', 'wall-d', 198.5]] as const) {
        const line = { a: { x, y: 15 }, b: { x, y: 135 } };
        joints.push({ id, parent, line });
        for (const key of [id, parent]) {
            const joins = panelEdgeJoins(nodes.get(key)!);
            expect(isPanelJoin(line.a, line.b, joins)).toBe(true);
            for (const y of [15, 135]) expect(isPanelJoin({ x, y }, { x: x - 24.5, y }, joins)).toBe(false);
        }
    }
    expect(joints).toHaveLength(10);
    let gap = 0;
    for (let i = 0; i <= 500; i++) {
        const matrices = panelMatrices(tree, i / 500);
        for (const { id, parent, line } of joints) {
            for (const tip of [line.a, line.b]) {
                const a = toWorld(tip).applyMatrix4(matrices.get(id)!);
                const b = toWorld(tip).applyMatrix4(matrices.get(parent)!);
                gap = Math.max(gap, a.distanceTo(b));
            }
        }
    }
    expect(gap).toBeLessThan(1e-6);
    const { min, max } = foldedBounds(panels, 1, styleOrientation(seed.style));
    expect(max.x - min.x).toBeCloseTo(52, 6);
    expect(max.y - min.y).toBeCloseTo(150, 6);
    expect(max.z - min.z).toBeCloseTo(52, 6);
    const offsets = new Map(Array.from(panelLayers(panels), ([id, layer]) => [id, layer * 1.5] as const));
    expect(offsets.get('glue')).toBe(1.5);
    expect(coincidentPanels(panels, 1, offsets)).toEqual([]);
    expect(summariseClashes(foldClashes(panels, .002, { planeTol: .002, insideMargin: .01 }))).toEqual([]);
}

type Layer = { count: number[]; status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('310260 verifies the archived E-flute Manufacture drawing after a fresh stock switch', { timeout: 30_000 }, () => {
    const store = useEditorStore.getState();
    const source = withFreshManufactureProduct({ kind: 'parametric', params: fresh }, slug, { id: 1, slug }, true);
    store.loadDesign({ ...store.design, source });
    const initial = select('corrugated-e');
    const white = select('white-350g');
    const { params, sheet } = select('corrugated-e');
    expect(white.params.thickness).toBe(.5);
    expect(white.sheet.cutPath).not.toBe(sheet.cutPath);
    expect(white.sheet.creasePaths).not.toEqual(sheet.creasePaths);
    expect(white.sheet.panels.find(p => p.id === 'wall-d')!.polygon).not.toEqual(sheet.panels.find(p => p.id === 'wall-d')!.polygon);
    expect(sheet).toEqual(initial.sheet);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([52, 52, 150, 1.5]);
    expect(params.unit).toBe('mm');
    expect(resolveFlaps(params)).toMatchObject({ glue: 18, glueAngle: 15, lockTab: 24.5, lock: 24.5, lockOffset: 15, bleed: 5 });
    expect(sheet.bleed).toBe(5);
    expect(sheet.overallSize).toEqual({ width: 225, height: 150 });
    const file = readFileSync('resources/js/fixtures/dielines/inserts-dividers-310260-52x52x150-corrugated-e-reference.dxf');
    expect(createHash('sha256').update(file).digest('hex')).toBe('a16bf2055fa3f56d174c9012ec8c57c3c2732571ab0871a10fabd880c58371fe');
    const result = compareDielineDxf(file.toString('utf8'), dielineToDxf(sheet), .02);
    expect(result.referenceOverallMm).toEqual(sheet.overallSize);
    expect(result.candidateOverallMm).toEqual(sheet.overallSize);
    const layers = result.layers as Record<string, Layer>;
    const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
    for (const [name, count] of [['cut', 10], ['crease', 16], ['bleed', 6]] as const) {
        const layer = layers[name];
        expect(layer.status, name).toBe('sampled match');
        expect(layer.count).toEqual([count, count]);
        maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
        expect(maxErrorMm[name]).toBeLessThanOrEqual(.001);
    }
    checkFold(sheet);
    if (process.env.DIVIDER310260_NATIVE_REPORT) writeFileSync(process.env.DIVIDER310260_NATIVE_REPORT, JSON.stringify({
        '310260/inserts-dividers/corrugated-e': {
            input, mode: 'Manufacture', bleed: sheet.bleed, source: 'archive-dxf', test: 'divider310260Native.test.ts', maxErrorMm,
        },
    }, null, 2) + '\n');
});

it('310260 keeps other dimensions, edited flaps and other thicknesses on their original geometry', () => {
    for (const p of [{ ...seed, length: 53 }, { ...seed, thickness: .5 }, { ...seed, flapSizes: { lockTab: 20 } }]) {
        expect(generateDieline(p).panels.some(q => q.joinedEdges?.length)).toBe(false);
    }
    const sheet = generateDieline(seed);
    const unmarked = generateDieline({ ...seed, flapSizes: { lockTab: 24.5 } });
    expect(dielineToDxf(unmarked)).toBe(dielineToDxf(sheet));
    expect(unmarked.panels).toEqual(sheet.panels.map(panel => {
        const plain = { ...panel };
        delete plain.joinedEdges;
        return plain;
    }));
});
