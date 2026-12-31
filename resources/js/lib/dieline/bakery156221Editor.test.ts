import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams, resolveFlaps } from './carry-handle-v3';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { area, intersect } from './geometry';
import profiles from './reference/bakery-156221-editor.json';
import white from './reference/default-156221-editor.json';
import { bakery156221Row } from './styles/bakery156221Editor';

const slug = 'bakery-window-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const refs = { ...profiles, 'white-350g': { ...white, w: 409.6, h: 748.1 } };

it('156221 uses only captured stocks, calipers and unmodified factory settings', () => {
    expect(grades).toHaveLength(20);
    const primary = Object.keys(refs).sort();
    expect(primary).toEqual(grades.map(g => g.value).sort());
    for (const { value } of grades) {
        const drawing = drawingForMaterial(fresh, value);
        for (const p of [
            // Only a custom board is drawn between the grades; another size or thickness follows Pacdora, see customSize.test.ts.
            ...(value.endsWith('-custom') ? [] : [{ ...drawing, thickness: .473 }]), { ...drawing, width: 151 },
            { ...drawing, options: { window: false } }, { ...drawing, flapSizes: { standard: true as const, liner: 143 } },
            { ...drawing, measuredPaperPreset: undefined },
        ]) expect(bakery156221Row(p)).toBeUndefined();
    }
    expect(bakery156221Row(seed)).toBeUndefined();
});

for (const [stock, row] of Object.entries(refs)) {
    it('156221 Manufacture ' + stock + ' exports matching windows, tab, slot, outline, scores and print bleed', { timeout: 30_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const selected = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(selected).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, selected);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric tray');
        const params = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect(params.construction).toBe('folding');
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([200, 150, 51, row.t]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const flaps = resolveFlaps(params);
        expect(flaps.bleed).toBe(bleed);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        expect(Math.abs(row.w - row.labels[1])).toBeLessThan(.006);
        expect(Math.abs(row.h - row.labels[0])).toBeLessThan(.006);
        expect(sheet.safePath).toBeTruthy();
        const cut = sampleSvg(row.cut);
        expect(cut).toHaveLength(5);
        if (stock !== white.stock) expect(sheet.creasePaths).toHaveLength(row.scores.length);
        expect(bounds(sheet.panels.find(p => p.id === 'lid')!.holes!).width).toBeCloseTo(bounds([cut[4].points]).width, 2);
        if (stock !== white.stock) {
            const panel = (id: string) => sheet.panels.find(p => p.id === id)!.polygon;
            expect(sheet.panels).toHaveLength(19);
            expect(intersect([panel('lid-inner')], [panel('lid-tab')]).reduce((sum, poly) => sum + area(poly), 0)).toBeLessThan(.01);
            expect(bounds([panel('left-outer')]).width).toBeGreaterThan(20);
            expect(bounds([panel('right-outer')]).width).toBeGreaterThan(20);
            expect(flaps.liner).toBeCloseTo(bounds([panel('lid-inner')]).height, 3);
            expect(flaps.innerWall).toBeCloseTo(bounds([panel('right-outer')]).width, 3);
            expect(flaps.platform).toBeCloseTo(row.scores[14][1] - row.scores[11][1], 3);
            const local = sampleSvg(sheet.cutPath);
            expect(local.map(c => c.closed)).toEqual(cut.map(c => c.closed));
            for (const [i, path] of cut.entries()) {
                const candidate = local[i];
                expect(Math.max(maxGap(candidate.points, path.points), maxGap(path.points, candidate.points)), 'cut ' + i).toBeLessThan(.02);
            }
            const old = generateDieline({ ...params, measuredPaperPreset: undefined, measuredEditorStock: undefined });
            expect(old.dxfBleed).toBeFalsy();
            const off = generateDieline({ ...params, flapSizes: { standard: true, bleed: 0 } });
            expect(off.cutPath).toBe(sheet.cutPath);
            expect(off.bleedPath).toBe('');
            expect(dielineToDxf(off)).not.toContain('\n8\nBLEED\n');
        }
        const result = compareDielineDxf(editorDxf(cut, row.scores, sampleSvg(row.bleed), bleed), dielineToDxf(sheet), .02);
        for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(row.w, 2);
            expect(size.height).toBeCloseTo(row.h, 2);
        }
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
        }
        proofs['156221/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed, source: 'editor-svg', test: 'bakery156221Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.BAKERY_156221_REPORT) writeFileSync(process.env.BAKERY_156221_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
