import { afterAll, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import type { BoxParams } from '@/types/design';
import catalogue from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { dielineToDxf } from '../export/dxf';
import { catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, newBoxParams, withBoard } from './index';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { inspect } from './localRigidDxfChecks';
import readings from './reference/rigid-362011-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const slug = 'rigid-drawer';
const seed = catalogue[slug] as BoxParams;
const params = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const input = [180, 120, 45];
const cores: Record<string, unknown> = {};
type Comparison = { status: string; referenceToCandidate?: { maxMm: number }; candidateToReference?: { maxMm: number } };

it('limits 362011 to the fresh rigid drawer at the measured dimensions and tooling', () => {
    expect(params.rigidCoreProfile).toBe(362011);
    expect(isManufactureTemplate(params)).toBe(true);
    expect(catalogueMeasurement({ ...seed, length: 181 }, slug)).toBeUndefined();
    expect(catalogueMeasurement(seed, 'square-drawer-gift-box')).toBeUndefined();
    expect(generateDieline(seed).partPaths).toBeUndefined();
    expect(generateDieline(seed).drawerOpensRight).toBeUndefined();
    for (const custom of [
        { ...params, ...withBoard(params, 2.1) },
        { ...params, width: 121 },
        { ...params, rigid: { ...params.rigid!, turnIn: 17 } },
        { ...params, rigid: { ...params.rigid!, lidClearance: 1.4 } },
        { ...params, rigid: { ...params.rigid!, ribbonPull: false } },
        { ...params, flapSizes: { bleed: 5 } },
    ]) {
        const legacy = generateDieline({ ...custom, rigidCoreProfile: undefined });
        const actual = generateDieline(custom);
        expect(actual.cutPath).toEqual(legacy.cutPath);
        expect(actual.creasePaths).toEqual(legacy.creasePaths);
        expect(actual.bleedPath).toEqual(legacy.bleedPath);
        expect(actual.drawerOpensRight).toBeUndefined();
    }
});

it('362011 keeps all local wrap finishes separate from the selected greyboard', { timeout: 60000 }, () => {
    registerMaterials(snapshot.materials.map(m => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
    const store = useEditorStore.getState();
    const finishes = pickerMaterialGroups(params).flatMap(g => g.items).filter(m => !m.disabled).map(m => m.value).sort();
    expect(finishes).toEqual(['art-157g', 'art-200g', 'art-custom', 'kraft-120g', 'kraft-custom', 'leatherette', 'linen', 'wrap-paper']);
    try {
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params } });
        let previous: string | undefined;
        for (const t of [1.5, 2, 2.5, 3]) {
            store.updateParams(withBoard(params, t));
            const expected = generateDieline({ ...params, ...withBoard(params, t) });
            expect(expected.partPaths!.sleeve.cutPath).not.toEqual(previous);
            previous = expected.partPaths!.sleeve.cutPath;
            for (const finish of finishes) {
                store.setMaterial(finish);
                const { material, source } = useEditorStore.getState().design;
                if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
                expect(material).toBe(finish);
                expect(source.params.thickness).toBe(t);
                expect(generateDieline(drawingForMaterial(source.params, material)).partPaths).toEqual(expected.partPaths);
            }
        }
    } finally {
        store.loadDesign(store.design, store.designMeta);
    }
});

for (const [core, sheets] of Object.entries(readings)) {
    const t = Number(core);
    const p = { ...params, ...withBoard(params, t, 'manufacture') };

    it('362011 exports all five pieces at ' + core + ' mm', { timeout: 60000 }, () => {
        expect([p.length, p.width, p.depth]).toEqual(input);
        expect([p.thickness, p.rigid?.boardThickness]).toEqual([t, t]);
        const box = generateDieline(p);
        expect(box.drawerOpensRight).toBe(true);
        expect(box.creasePaths).toHaveLength(55);
        const combined = inspect(box, 'combined');
        const lengths = { cutLength: 0, creaseLength: 0, bleedLength: 0 };
        const parts: Record<string, unknown> = {};
        expect(Object.keys(sheets)).toEqual(['drawer-board', 'drawer', 'liner', 'sleeve-board', 'sleeve']);
        for (const [part, ref] of Object.entries(sheets)) {
            const sheet = extractPart(box, part);
            const exported = inspect(sheet, part);
            lengths.cutLength += exported.cutLength;
            lengths.creaseLength += exported.creaseLength;
            lengths.bleedLength += exported.bleedLength;
            const cuts = sampleSvg(ref.cut);
            const creases = ref.folds ? ref.folds.split(' ').map(s => s.split(',').map(Number)) : [];
            const margins = ref.bleed ? sampleSvg(ref.bleed) : [];
            expect(margins).toHaveLength(part.endsWith('-board') ? 0 : 1);
            const pair = compareDielineDxf(editorDxf(cuts, creases, margins, 3), dielineToDxf(sheet), .02);
            const layers = pair.layers as Record<string, Comparison>;
            const errors: Record<string, number | null> = {};
            for (const name of ['cut', 'crease', 'bleed']) {
                const absent = (name === 'crease' && part === 'liner') || (name === 'bleed' && part.endsWith('-board'));
                const layer = layers[name];
                expect(layer.status, part + ' ' + name + ' ' + JSON.stringify(layer)).toBe(absent ? 'absent in both; not checked' : 'sampled match');
                errors[name] = absent ? null : Math.ceil(1e6 * Math.max(layer.referenceToCandidate!.maxMm, layer.candidateToReference!.maxMm)) / 1e6;
            }
            const { width, height } = pair.referenceOverallMm;
            expect(sheet.overallSize.width, part).toBeCloseTo(width, 3);
            expect(sheet.overallSize.height, part).toBeCloseTo(height, 3);
            parts[part] = { width, height, errors };
        }
        for (const key of ['cutLength', 'creaseLength', 'bleedLength'] as const) {
            expect(combined[key], key).toBeCloseTo(lengths[key], 2);
        }
        cores[core] = parts;
    });

    it('362011 keeps the liner seated while the tray moves through the sleeve at ' + core + ' mm', () => {
        const box = generateDieline(p);
        const poses = [0, .5, 1].map(progress => {
            const pieces = buildAssembly(p.style, box, progress, t);
            expect(pieces.map(q => q.key)).toEqual(['sleeve', 'drawer', 'liner']);
            return Object.fromEntries(pieces.map(q => [q.key, pieceWorldBounds(q)]));
        });
        const [open, half, shut] = poses;
        expect(open.drawer.min.x).toBeGreaterThan(open.sleeve.max.x);
        expect(half.drawer.max.x).toBeGreaterThan(half.sleeve.max.x);
        expect(half.drawer.min.x).toBeLessThan(half.sleeve.max.x);
        expect(half.drawer.min.x).toBeCloseTo((open.drawer.min.x + shut.drawer.min.x) / 2, 4);
        expect(shut.sleeve.max.x - shut.drawer.max.x).toBeCloseTo(t, 4);
        for (const axis of ['x', 'y', 'z'] as const) {
            expect(shut.drawer.min[axis]).toBeGreaterThan(shut.sleeve.min[axis]);
            expect(shut.drawer.max[axis]).toBeLessThan(shut.sleeve.max[axis]);
        }
        for (const pose of poses) {
            expect(pose.sleeve.equals(shut.sleeve)).toBe(true);
            expect(pose.liner.min.x - pose.drawer.min.x).toBeCloseTo(shut.liner.min.x - shut.drawer.min.x, 4);
            expect(pose.liner.min.y).toBeGreaterThan(pose.drawer.min.y);
            expect(pose.liner.max.y).toBeLessThan(pose.drawer.max.y);
        }
    });
}

afterAll(() => {
    if (process.env.CORE_REPORT && Object.keys(cores).length === 4) {
        const report = { template: '362011', slug, mode: 'Manufacture', input, bleed: 3,
            source: 'editor-svg', test: 'rigidDrawer362011.test.ts', cores };
        writeFileSync(process.env.CORE_REPORT + '/core362011.json', JSON.stringify(report, null, 2) + '\n');
    }
});
