import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';

const slug = 'fefco-0409-gift';
const samples = [
    { stock: 'corrugated-c', t: 4, w: 591.5, h: 441, span: 297, hash: '5c30184fe512a8bc0816a56629b9b0b11db8fefd029c94f2656aa6b7ae09fa6b' },
    { stock: 'corrugated-b', t: 3, w: 591, h: 438, span: 299, hash: 'd7910166ee544aad2180d71fb8a541d38e2d182a2d24a693df736b012d104c31' },
    { stock: 'white-350g', t: 0.5, w: 590.2, h: 430.5, span: 304, hash: '60b620d1cc7b4bd9a890081955e97e7e22ae3a08587e45eee67c0367d1f1082d' },
    { stock: 'kraft-350g', t: 0.46, w: 590.16, h: 430.38, span: 304.08, hash: '06c2a2f157473275b0ae312456377a703d6c149fba990c3026f1601e9430e628' },
    { stock: 'corrugated-a', t: 5, w: 592, h: 444, span: 295, hash: 'a0f83e32b3744b82f4dfe3f2bf2bd8a08a803137b0f66c26f1ae3d2706ea73bb' },
    { stock: 'corrugated-ab', t: 7, w: 592, h: 450, span: 291, hash: 'b77d7752675a30139e2ad258dbcc3030e5696f15833be0f630e7fc331d8a725a' },
];

const additional = [
    { stock: 'corrugated-f', t: 1.2, w: 590.7, h: 432.6, span: 302.6, hash: '33a4596c1548ebe46ca8f1de11b2d7e7ef834b74a32e12e6dac7657e12577e95' },
    { stock: 'white-210g', t: 0.27, w: 590.12, h: 429.81, span: 304.46, hash: 'ac1bf62b7c879be890819c2a79fe26e166f67b4700a98fc0acaf917743ca5d41' },
    { stock: 'white-300g', t: 0.42, w: 590.17, h: 430.26, span: 304.16, hash: '3de9b84d425f66e32bf950a9b68246428fc7370bd459ea3ac87fdf2116014c62' },
    { stock: 'white-400g', t: 0.55, w: 590.2, h: 430.65, span: 303.9, hash: '0e378ae90ed1fa69043e5ad73a8ec30b18b9408a19bd4480a47730fdd8a10d77' },
    { stock: 'kraft-190g', t: 0.26, w: 590.11, h: 429.78, span: 304.48, hash: 'dfee6b4e49ccac295e4c608787261a923097f44265907ae50691ce8110f174f8' },
];
const custom = { stock: 'corrugated-custom', t: 5.56, w: 592.06, h: 445.68, span: 293.88, hash: 'c858c5379256a0d90f22a6e0a91595ad46f0517e689ebc91a9abddd1eb689362' };

it('151010 compares the named material selections and custom 5.56 mm against native Manufacture exports', { timeout: 90_000 }, () => {
    const fresh = newBoxParams(catalogueMeasurement(earlier[slug] as BoxParams, slug)!.params);
    registerMaterials(snapshot.materials.map(m => ({
        ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
    })) as RegisteredMaterial[]);
    const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
    const proof: Record<string, unknown> = {};
    for (const { stock, t, w, h, span, hash } of [...samples, ...additional, custom]) {
        const raw = readFileSync('resources/js/fixtures/dielines/fefco-151010-305x202x62-' + stock + '-reference.dxf');
        expect(createHash('sha256').update(raw).digest('hex')).toBe(hash);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
        const grade = grades.find(g => g.value === stock)!;
        store.setMaterial(stock, catalogueCaliper(fresh, stock, grade.thicknessMm)!);
        const supplemental = stock === custom.stock;
        if (supplemental) {
            // Custom inherits E's caliper. The user has to enter 5.56 mm separately.
            const current = useEditorStore.getState().design.source;
            if (current.kind !== 'parametric') throw new Error('Expected parametric drawing');
            expect(current.params.thickness).toBe(1.5);
            store.setSource({ kind: 'parametric', params: { ...current.params, thickness: t } });
        }
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric drawing');
        expect(material).toBe(stock);
        expect(isManufactureTemplate(source.params, stock), stock).toBe(!supplemental);
        expect(isManufactureTemplate(source.params, 'corrugated-custom')).toBe(false);
        if (additional.some(r => r.stock === stock)) {
            expect(isManufactureTemplate({ ...source.params, options: undefined }, stock)).toBe(false);
            expect(isManufactureTemplate({ ...source.params, thickness: t + .01 }, stock)).toBe(false);
            expect(isManufactureTemplate({ ...source.params, measuredPaperPreset: undefined }, stock)).toBe(false);
        }
        const params = drawingForMaterial(source.params, material);
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input, stock).toEqual([305, 202, 62, t]);
        expect(resolveFlaps(params).bleed, stock).toBe(5);
        const sheet = generateDieline(params);
        expect(sheet.bleed, stock).toBe(5);
        const previous = generateDieline({ ...params, measuredPaperPreset: undefined, measuredEditorStock: undefined });
        const late = ['corrugated-b', 'white-350g', 'kraft-350g'].includes(stock) || additional.some(r => r.stock === stock);
        expect(previous.panels.find(p => p.id === 'end')!.foldStage).toEqual([.2, .7]);
        if (late) previous.panels.find(p => p.id === 'end')!.foldStage = [.7, .92];
        expect(sheet, stock).toEqual(previous);
        const hits = foldClashes(sheet.panels, .002, { planeTol: .025, insideMargin: .1 });
        expect(summariseClashes(hits), stock).toEqual([]);
        const hinge = sheet.panels.find(p => p.id === 'left')!.hinge!;
        expect(Math.abs(hinge.b.y - hinge.a.y)).toBeCloseTo(span, 4);
        const report = compareDielineDxf(raw.toString('utf8'), dielineToDxf(sheet), .02);
        for (const size of [report.referenceOverallMm, report.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(w, 3);
            expect(size.height).toBeCloseTo(h, 3);
        }
        const layers = report.layers as Record<string, {
            status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number };
        }>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, stock + '/' + name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            return [name, Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6];
        }));
        if (!supplemental) proof['151010/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed: sheet.bleed, source: 'archive-dxf', test: 'fefco151010Native.test.ts', maxErrorMm,
        };
    }
    expect(Object.keys(proof)).toHaveLength(11);
    if (process.env.FEFCO151010_NATIVE_REPORT) writeFileSync(process.env.FEFCO151010_NATIVE_REPORT, JSON.stringify(proof, null, 2) + '\n');
});

it('151010 leaves the original wrap timing on resized, custom and structurally edited B-flute drawings', () => {
    const fresh = newBoxParams(catalogueMeasurement(earlier[slug] as BoxParams, slug)!.params);
    const params = drawingForMaterial({ ...fresh, thickness: 3 }, 'corrugated-b');
    for (const other of [
        { ...params, length: 304 }, { ...params, thickness: 2.9 },
        drawingForMaterial(params, 'corrugated-custom'), { ...params, flapSizes: { cornerFlap: 60 } },
    ]) {
        expect(generateDieline(other).panels.find(p => p.id === 'end')!.foldStage).toEqual([.2, .7]);
    }
});

it('151010 switches E to measured F and back while retaining the library caliper on saved or edited drawings', () => {
    const seed = earlier[slug] as BoxParams;
    const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
    expect(catalogueCaliper(seed, 'corrugated-f', .9)).toBe(.9);
    expect(catalogueCaliper({ ...fresh, depth: 65 }, 'corrugated-f', .9)).toBe(.9);
    expect(catalogueCaliper({ ...fresh, flapSizes: { cornerFlap: 60 } }, 'corrugated-f', .9)).toBe(.9);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
    const states = ['corrugated-e', 'corrugated-f', 'corrugated-e'].map(stock => {
        const current = useEditorStore.getState().design.source;
        if (current.kind !== 'parametric') throw new Error('Expected parametric drawing');
        const t = catalogueCaliper(current.params, stock, stock === 'corrugated-f' ? .9 : 1.5)!;
        store.setMaterial(stock, t);
        const { material, source } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric drawing');
        expect(isManufactureTemplate(source.params, material)).toBe(true);
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        return { thickness: source.params.thickness, dxf: dielineToDxf(sheet) };
    });
    expect(states.map(s => s.thickness)).toEqual([1.5, 1.2, 1.5]);
    expect(states[0].dxf).not.toBe(states[1].dxf);
    expect(states[2]).toEqual(states[0]);
});
