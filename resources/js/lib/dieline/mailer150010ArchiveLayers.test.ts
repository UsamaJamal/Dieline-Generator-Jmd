import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import archive from '@/fixtures/dielines/mailer-150010-folds.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { freshEditorProductSource, measuredMailerEditorInputs, measuredMailerEditorSheet } from './mailer150010Proof';
import { withFreshManufactureProduct } from './measuredManufactureCases';

const slug = 'mailer-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)?.params ?? seed);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const report: Record<string, unknown> = {};

// The buttons change the selected dimensions. This is separate from the
// catalogue sweep at 300 × 200 × 60 mm. See mailer-150010-archive.md.
it.each(archive)('150010 loads the archived $material $mode DXF layers after a stock switch', { timeout: 60_000 },
    ({ material, thickness, mode, sheet: [width, height] }) => {
        const store = useEditorStore.getState();
        const source = freshEditorProductSource(fresh, slug, slug);
        store.setSource(withFreshManufactureProduct(source, slug, { id: 1, slug }, true));
        const select = (stock: string) => {
            const choice = choices.find(c => c.value === stock)!;
            store.setMaterial(stock, catalogueCaliper(fresh, stock, choice.thicknessMm) ?? undefined);
        };
        select(material === 'corrugated-e' ? 'white-350g' : 'corrugated-e');
        select(material);
        const current = useEditorStore.getState().design;
        if (current.source.kind !== 'parametric') throw new Error('Expected a parametric mailer');
        expect(current.material).toBe(material);
        expect(current.source.params.thickness).toBe(thickness);
        expect(current.source.params.construction).toBe('corrugated');
        const original = current.source.params;
        expect([original.length, original.width, original.depth]).toEqual([300, 200, 60]);
        expect(measuredMailerEditorSheet(current.source, material, generateDieline(original))).toBeUndefined();
        const inputs = measuredMailerEditorInputs(current.source, material, mode === 'inside' ? 'inside' : 'manufacture');
        expect(inputs).toBeDefined();
        store.updateParams(inputs!);
        const selected = useEditorStore.getState().design.source;
        if (selected.kind !== 'parametric') throw new Error('Expected a parametric mailer');
        const ordinary = generateDieline(drawingForMaterial(selected.params, material));
        const shown = measuredMailerEditorSheet(selected, material, ordinary)!;
        expect(shown.mode).toBe(mode);
        expect(shown.sheet.overallSize).toEqual({ width, height });
        expect(shown.sheet.dxfBleed).toBe(true);
        const archiveName = 'mailer-150010-' + material + '-' + mode + '.dxf';
        const reference = readFileSync('resources/js/fixtures/dielines/' + archiveName, 'utf8');
        const result = compareDielineDxf(reference, dielineToDxf(shown.sheet), .02);
        expect(result.unsupportedReference).toEqual([]);
        expect(result.unsupportedCandidate).toEqual([]);
        for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(width, 3);
            expect(size.height).toBeCloseTo(height, 3);
        }
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
        }
        report[archiveName] = { mode, material, thickness, width, height, maxErrorMm };
        select('kraft-250g');
        const changed = useEditorStore.getState().design;
        expect(measuredMailerEditorSheet(changed.source, changed.material, ordinary)).toBeUndefined();
        // A serialized design must not retain the temporary editor-only proof.
        expect(measuredMailerEditorSheet(JSON.parse(JSON.stringify(selected)), material, ordinary)).toBeUndefined();
    });

afterAll(() => {
    if (process.env.MAILER_150010_ARCHIVE_REPORT) writeFileSync(process.env.MAILER_150010_ARCHIVE_REPORT, JSON.stringify(report, null, 2) + '\n');
});
