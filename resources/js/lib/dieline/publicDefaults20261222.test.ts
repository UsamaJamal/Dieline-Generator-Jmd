import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { generateDieline, newBoxParams } from './index';
import { useEditorStore } from '@/store/useEditorStore';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snap from './reference/default-153080-editor.json';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import { dielineToDxf } from '../export/dxf';
import type { BoxParams } from '@/types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import pizza from './reference/default-156216-editor.json';
import bakery from './reference/default-156221-editor.json';
import lotion from './reference/default-10001029-editor.json';

const products = { ...snapshot.products, ...earlier, ...added };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const proofs: Record<string, unknown> = {};

for (const [slug, ref] of [['bakery-window-box', bakery], ['body-lotion-box', lotion], ['tuck-top-tray', pizza], ['double-snap-lock-auto-bottom-flip-top-box', snap]] as const) {
    const seed = products[slug] as BoxParams;
    const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
    const chosen = drawingForMaterial(fresh, ref.stock);
    const legacy = { ...fresh, measuredPaperPreset: undefined };
    it(ref.id + ' leaves other calipers, custom papers, saved artwork and changed tooling alone', { timeout: 60_000 }, () => {
        expect(catalogueMeasurement(seed, slug)?.material).toBe(ref.stock);
        const old = generateDieline(drawingForMaterial(legacy, ref.stock));
        const current = generateDieline(chosen);
        if (ref === snap) {
            expect(current).toEqual(old);
            expect(isManufactureTemplate(fresh, 'corrugated-custom')).toBe(true);
            expect(isManufactureTemplate({ ...fresh, thickness: 1.4 }, 'corrugated-custom')).toBe(false);
        } else if (ref === pizza) {
            expect(current.cutPath).toBe(old.cutPath);
            expect(current.bleedPath).not.toBe(old.bleedPath);
        } else {
            expect(current.cutPath).not.toBe(old.cutPath);
            expect(old.dxfBleed).toBeFalsy();
        }
        const custom = ref.t === 1.5 ? 'corrugated-custom' : 'white-custom';
        // 156221 and 10001029 include Custom White at 0.5 mm. Both 156216 and 153080 include Custom Corrugated at 1.5 mm.
        const unmeasured = ref === bakery || ref === lotion ? { thickness: .473 } : { thickness: 1.4 };
        expect(generateDieline(drawingForMaterial({ ...fresh, ...unmeasured }, custom))).toEqual(generateDieline(drawingForMaterial({ ...legacy, ...unmeasured }, custom)));
        for (const change of [{ length: fresh.length + 1 }, { thickness: .42 },
            { flapSizes: { ...fresh.flapSizes, ...(ref === lotion ? { glue: 12 } : { bleed: 0 }) } }]) {
            expect(generateDieline({ ...chosen, ...change })).toEqual(generateDieline(drawingForMaterial({ ...legacy, ...change }, ref.stock)));
        }
    });
    it(ref.id + ' checks the public default after switching paper, including slits and print bleed', { timeout: 90000 }, () => {
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        const select = (stock: string, thickness: number) => {
            store.setMaterial(stock, thickness);
            const { source, material } = useEditorStore.getState().design;
            if (source.kind !== 'parametric') throw Error('Expected a parametric design');
            const params = drawingForMaterial(source.params, material);
            expect(material).toBe(stock);
            expect(params.thickness).toBe(thickness);
            return generateDieline(params);
        };
        const alternate = select('white-300g', .42);
        const sheet = select(ref.stock, ref.t);
        expect(sheet.cutPath).not.toBe(alternate.cutPath);
        expect(sheet.bleedPath).not.toBe(alternate.bleedPath);
        expect(sheet.panels).not.toEqual(alternate.panels);
        expect(isManufactureTemplate(fresh, ref.stock)).toBe(true);
        expect([fresh.length, fresh.width, fresh.depth, fresh.thickness]).toEqual(ref.input);
        expect(sheet.bleed).toBe(ref.bleedMm);
        expect(sheet.panels).toHaveLength(ref.panels.length);
        const cuts = sampleSvg(ref.cut);
        expect(cuts).toHaveLength(ref === pizza ? 11 : 5);
        const dxf = editorDxf(cuts, ref.scores, sampleSvg(ref.bleed), ref.bleedMm);
        const report = compareDielineDxf(dxf, dielineToDxf(sheet), .02);
        for (const size of [report.referenceOverallMm, report.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(ref.labels[1], 2);
            expect(size.height).toBeCloseTo(ref.labels[0], 2);
        }
        const layers = report.layers as Record<string, { status: string; candidateToReference: { maxMm: number }; referenceToCandidate: { maxMm: number } }>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name).toBe('sampled match');
            return [name, Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6];
        }));
        const tree = buildFoldTree(sheet.panels);
        for (const pose of [0, .5, 1]) {
            const world = panelMatrices(tree, pose);
            expect(world.size).toBe(sheet.panels.length);
            for (const m of world.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        const hits = foldClashes(sheet.panels, .002, { planeTol: .002, insideMargin: .01 });
        expect(summariseClashes(hits)).toEqual([]);
        proofs[[ref.id, slug, ref.stock].join('/')] = {
            input: ref.input, mode: 'Manufacture', bleed: ref.bleedMm, source: 'editor-svg',
            test: 'publicDefaults20261222.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.PUBLIC_DEFAULTS_REPORT) writeFileSync(process.env.PUBLIC_DEFAULTS_REPORT, JSON.stringify(proofs, null, 2));
});
