import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { buttonholeDetails } from '@/components/editor/buttonholeMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams, resolveFlaps } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { boxMaxThickness, boxStock } from '../three/boxStock';
import { lotion10001029Board, lotion10001029Profiles, lotion10001029Row } from './styles/lotion10001029Profile'; 

const slug = 'body-lotion-box';
const seed = earlier[slug as keyof typeof earlier] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const items = pickerMaterialGroups(fresh).flatMap(g => g.items);
const grades = items.filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

const ids = [
    'back', 'side-1', 'front', 'side-2', 'top-lid', 'top-tuck', 'bottom-lid',
    'bottom-tuck', 'top-dust-1', 'top-dust-2', 'bottom-dust-1', 'bottom-dust-2', 'glue',
];

it('10001029 keeps manufacture records scoped to measured stocks and unmodified tooling', () => {
    expect(grades).toHaveLength(17);
    expect(Object.keys(lotion10001029Profiles).sort()).toEqual(grades.map(g => g.value).sort());
    for (const [stock, row] of Object.entries(lotion10001029Profiles)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(lotion10001029Row(p)).toBe(row);
        for (const change of [{ width: 46 }, { thickness: .473 }, { options: { ...p.options, window: true } },
            { measuredPaperPreset: undefined }, { flapSizes: { ...p.flapSizes, dust: 26 } }]) {
            expect(lotion10001029Row({ ...p, ...change })).toBeUndefined();
        }
    }
});

it('10001029 refreshes the measured slits and bleed when changing between paper and corrugated board', { timeout: 60_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const drawings = (['white-350g', 'corrugated-e', 'art-custom', 'corrugated-e', 'white-350g'] as const).map(stock => {
        const source = useEditorStore.getState().design.source;
        if (source.kind !== 'parametric') throw new Error('Expected parametric body lotion box');
        const choice = grades.find(g => g.value === stock)!;
        store.setMaterial(stock, catalogueCaliper(source.params, stock, choice.thicknessMm) ?? undefined);
        const changed = useEditorStore.getState().design.source;
        if (changed.kind !== 'parametric') throw new Error('Expected parametric body lotion box');
        const row = lotion10001029Profiles[stock];
        expect(changed.params.thickness).toBe(row.t);
        const sheet = generateDieline(drawingForMaterial(changed.params, stock));
        expect(sheet.bleed).toBe(row.bleedMm);
        return [sheet.cutPath, sheet.bleedPath];
    });
    expect(drawings[0]).toEqual(drawings[4]);
    expect(drawings[1]).toEqual(drawings[3]);
    expect(new Set(drawings.map(d => d[0])).size).toBe(3);
    expect(new Set(drawings.map(d => d[1])).size).toBe(3);
});

for (const [stock, row] of Object.entries(lotion10001029Profiles)) {
    it('10001029 Manufacture ' + stock + ' checks tuck slits, dust flaps, crease offsets and bleed', { timeout: 30_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric body lotion box');
        const params = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(params.construction).toBe('folding');
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([60, 45, 120, row.t]);
        const sheet = generateDieline(params);
        const cuts = sampleSvg(row.cut);
        const [height, width] = row.labels;
        expect(cuts).toHaveLength(5);
        expect(sheet.panels).toHaveLength(ids.length);
        expect(sheet.creasePaths).toHaveLength(12);
        expect(sheet.safePath).toBeTruthy();
        expect(sheet.bleed).toBe(row.bleedMm);
        const flaps = resolveFlaps(params);
        expect(flaps.bleed).toBe(row.bleedMm);
        const details = buttonholeDetails(params).flatMap(d => [d, ...(d.children ?? [])]);
        for (const [name, value] of Object.entries(row.tooling)) {
            expect(details.find(d => d.key === name)?.value, name).toBeCloseTo(value, 2);
        }
        expect(sheet.overallSize.width).toBeCloseTo(width, 5);
        expect(sheet.overallSize.height).toBeCloseTo(height, 5);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        for (const [i, path] of row.panels.entries()) {
            const p = panel(ids[i]);
            const ref = sampleSvg(path)[0].points;
            expect(Math.max(maxGap(p.polygon, ref), maxGap(ref, p.polygon)), p.id).toBeLessThan(.02);
            if (p.parentId) expect(panel(p.parentId)).toBeDefined();
        }
        const paths = sampleSvg(sheet.cutPath);
        expect(paths).toHaveLength(cuts.length);
        for (const [i, path] of cuts.entries()) {
            const exported = paths[i];
            expect(exported.closed).toBe(i === 0);
            const candidate = bounds([exported.points]);
            const reference = bounds([path.points]);
            expect(candidate.width).toBeCloseTo(reference.width, 2);
            expect(candidate.height).toBeCloseTo(reference.height, 2);
            expect(Math.max(maxGap(path.points, exported.points), maxGap(exported.points, path.points)), i + ' cut').toBeLessThan(.02);
        }
        const off = generateDieline({ ...params, flapSizes: { ...params.flapSizes, bleed: 0 } });
        expect(off.cutPath).toBe(sheet.cutPath);
        expect(off.bleedPath).toBe('');
        expect(dielineToDxf(off)).not.toContain('\n8\nBLEED\n');
        const reference = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
        const report = compareDielineDxf(reference, dielineToDxf(sheet), .02);
        for (const size of [report.referenceOverallMm, report.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(width, 2);
            expect(size.height).toBeCloseTo(height, 2);
        }
        const layers = report.layers as Record<string, Layer>;
        const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
        }
        expect(isManufactureTemplate(params, stock)).toBe(true);
        proofs['10001029/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed: sheet.bleed, source: 'editor-svg', test: 'lotion10001029Stocks.test.ts', maxErrorMm,
        };
    });
}
// Generic (changed size / custom caliper) behaviour fitted to the 17
// measured stocks above. Pacdora readings at changed L/W/H are still
// needed for glue/tuck/dust lengths and the flute menu by size; these
// tests pin only what the measured rows prove.
it('10001029 board rule reproduces every measured stock tooling and label', () => {
    for (const row of Object.values(lotion10001029Profiles)) {
        const board = lotion10001029Board(row.t);
        for (const [key, value] of Object.entries(board)) {
            if (key === 'raise' || key === 'trim') continue;
            expect(value, key + ' at t=' + row.t).toBeCloseTo(row.tooling[key as keyof typeof row.tooling], 9);
        }
        expect(236 + board.dustOffset - 2 * board.lockOffset).toBeCloseTo(row.labels[0], 9);
        expect(223 - board.trim).toBeCloseTo(row.labels[1], 9);
    }
});

it('10001029 B opens large only, manufacture mode and bleed at changed sizes', () => {
    // Default 60: B greyed below Custom cap 1.5, no art 157g listed.
    // Small: all corrugated greyed. Large 300 cube (re-inspection
    // 2026-12-31): N-A on, multiwall greyed below Custom.
    expect(boxStock(fresh, 'corrugated-b')).toBe('greyed');
    expect(boxMaxThickness(fresh)).toBe(1.5);
    const picker = pickerMaterialGroups(fresh).flatMap(g => g.items);
    expect(picker.some(i => i.value === 'art-157g')).toBe(false);
    const corr = picker.filter(i => i.value.startsWith('corrugated-')).map(i => i.value);
    expect(corr.indexOf('corrugated-b')).toBeGreaterThan(corr.indexOf('corrugated-custom'));
    const small = { ...fresh, length: 30, width: 20, depth: 30 };
    expect(boxStock(small, 'corrugated-n')).toBe('greyed');
    expect(boxStock(small, 'corrugated-custom')).toBe('greyed');
    const large = { ...fresh, length: 300, width: 300, depth: 300 };
    for (const f of ['n','f','e','b','c','be','a']) expect(boxStock(large, 'corrugated-' + f)).toBe('on');
    expect(boxStock(large, 'corrugated-bb')).toBe('greyed');
    expect(boxMaxThickness(large)).toBe(5);
    const changed = { ...fresh, length: 80, width: 60, depth: 150 };
    expect(boxStock(changed, 'corrugated-e')).toBe('on');
    expect(boxStock(changed, 'corrugated-b')).toBe('on');
    expect(boxStock(changed, 'corrugated-c')).toBe('greyed');
    expect(boxMaxThickness(changed)).toBe(3);
    expect(thicknessRange(changed, 'corrugated-custom')).toEqual({ min: 0.8, max: 3, fixed: false });
    expect(thicknessRange(changed, 'corrugated-e')).toEqual({ min: 1.1, max: 2, fixed: false });
    expect(thicknessRange(changed, 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
    expect(thicknessRange(changed, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
    expect(isManufactureTemplate({ ...changed, thickness: 0.35 }, 'white-250g')).toBe(true);
    const flute = { ...changed, thickness: 1.5, measuredEditorStock: 'corrugated-e',
        flapSizes: { ...changed.flapSizes, bleed: 3 } };
    expect(resolveFlaps(flute).bleed).toBe(5);
    expect(generateDieline(flute).bleed).toBe(5);
    const paper = { ...changed, thickness: 0.35, measuredEditorStock: 'white-250g',
        flapSizes: { ...changed.flapSizes, bleed: undefined } };
    expect(resolveFlaps(paper).bleed).toBe(3);
    // Overall from the measured formula: width glue 13 + 2L + 2W - trim,
    // height D + 2W + 2*tuck 13 + raise - 2*lockOffset.
    for (const t of [0.2, 0.35, 0.55, 0.8, 1.5]) {
        const board = lotion10001029Board(t);
        const sheet = generateDieline({ ...changed, thickness: t });
        expect(sheet.overallSize.width, 'width t=' + t).toBeCloseTo(13 + 160 + 120 - board.trim, 6);
        expect(sheet.overallSize.height, 'height t=' + t)
            .toBeCloseTo(150 + 120 + 26 + board.dustOffset - 2 * board.lockOffset, 6);
        const details = buttonholeDetails({ ...changed, thickness: t })
            .flatMap(d => [d, ...(d.children ?? [])]);
        expect(details.find(d => d.key === 'lockOffset')?.value).toBeCloseTo(board.lockOffset, 2);
        expect(details.find(d => d.key === 'lockNotch')?.value).toBeCloseTo(board.lockNotch, 2);
        expect(details.find(d => d.key === 'dustRelief')?.value).toBeCloseTo(board.dustRelief, 2);
    }
});

afterAll(() => {
    if (process.env.LOTION_STOCKS_10001029_REPORT) writeFileSync(process.env.LOTION_STOCKS_10001029_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
