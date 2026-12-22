import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { dielineToDxf } from '../export/dxf';
import { generateDieline, newBoxParams } from './carry-handle-v3';
import { drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';

it('compares 200010 shipping box E-flute after switching stock from B', { timeout: 30000 }, () => {
    registerMaterials(snapshot.materials.map(m => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
    const base = newBoxParams(earlier['shipping-box'] as BoxParams);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: base }, material: 'corrugated-b' });
    store.setMaterial('corrugated-e', 1.5);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw Error('Expected a parametric box');
    const drawing = drawingForMaterial(source.params, material);
    expect(material).toBe('corrugated-e');
    expect(isManufactureTemplate(source.params, material)).toBe(true);
    expect(isManufactureTemplate(source.params, 'corrugated-custom')).toBe(false);
    expect(drawing).toMatchObject({ length: 300, width: 200, depth: 150, thickness: 1.5, unit: 'mm', construction: 'corrugated' });
    const sheet = generateDieline(drawing);
    expect(sheet.overallSize).toEqual({ width: 1044, height: 351 });
    const ref = readFileSync('resources/js/fixtures/dielines/rsc-200010-300x200x150-e-1.5mm.dxf', 'utf8');
    const report = compareDielineDxf(ref, dielineToDxf(sheet), 0.02);
    expect(sheet.bleed).toBe(5);
    expect(report.referenceOverallMm.width).toBeCloseTo(1044, 4);
    expect(report.referenceOverallMm.height).toBeCloseTo(351, 4);
    expect(report.layers).toMatchObject({
        cut: { status: 'sampled match' },
        crease: { status: 'sampled match' },
        bleed: { status: 'sampled match' },
    });
    const layers = report.layers as Record<string, { candidateToReference: { maxMm: number }; referenceToCandidate: { maxMm: number } }>;
    const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
        const layer = layers[name];
        return [name, Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6];
    }));
    for (const step of [0.01, 0.002, 0.0005]) {
        const clashes = foldClashes(sheet.panels, step, { planeTol: 0.002, insideMargin: 0.01 });
        expect(summariseClashes(clashes)).toEqual([]);
    }
    if (process.env.RSC_DXF_REPORT) writeFileSync(process.env.RSC_DXF_REPORT, JSON.stringify({
        '200010/shipping-box/corrugated-e': {
            input: [300, 200, 150, 1.5], mode: 'Manufacture', bleed: 5,
            source: 'archive-dxf', test: 'rscArchive200010.test.ts', maxErrorMm,
        },
    }, null, 2));
});

it('keeps the original fold timing on B, custom sizes and explicitly set flaps', () => {
    const base = newBoxParams(earlier['shipping-box'] as BoxParams);
    for (const params of [base, { ...base, width: 201, thickness: 1.5 }, { ...base, thickness: 1.5, flapSizes: { bleed: 0 } }]) {
        const { panels } = generateDieline(params);
        expect(panels.find(p => p.id === 'side-2')?.foldStage).toEqual([0.06, 0.3]);
        expect(panels.find(p => p.id === 'bottom-side-1')?.foldStage).toEqual([0.34, 0.52]);
    }
});
