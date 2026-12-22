import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { flapMarks } from '@/components/editor/flapAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams, resolveFlaps } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { snap153080Profiles, snap153080Row } from './styles/snap153080Profile';

const slug = 'double-snap-lock-auto-bottom-flip-top-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const items = pickerMaterialGroups(fresh).flatMap(g => g.items);
const grades = items.filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

const ids = [
    'back', 'front', 'base', 'left-dust-back', 'left-dust-front', 'right-dust-back', 'right-dust-front',
    'side-left', 'side-right', 'lid-left', 'lid-right', 'left-lid-ear-back', 'left-lid-ear-front',
    'right-lid-ear-back', 'right-lid-ear-front', 'back-lock', 'front-lock', 'back-roll', 'front-roll',
];

it('153080 keeps manufacture records scoped to measured stocks and unmodified tooling', () => {
    expect(grades).toHaveLength(21);
    expect(items.find(g => g.value === 'kraft-120g')?.disabled).toBe(true);
    expect(Object.keys(snap153080Profiles).sort()).toEqual(grades.map(g => g.value).sort());
    for (const [stock, row] of Object.entries(snap153080Profiles)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(snap153080Row(p)).toBe(row);
        for (const change of [{ width: 202 }, { thickness: .473 }, { options: { window: true } },
            { measuredPaperPreset: undefined }, { flapSizes: { dust: 26 } }]) {
            expect(snap153080Row({ ...p, ...change })).toBeUndefined();
        }
    }
});

for (const [stock, row] of Object.entries(snap153080Profiles)) {
    it('153080 Manufacture ' + stock + ' checks lid arcs, slits, locking tabs, end creases and print bleed', { timeout: 30_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric double snap-lock box');
        const params = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(params.construction).toBe('folding');
        expect(isManufactureTemplate(params, stock)).toBe(true);
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([306, 201, 61, row.t]);
        const sheet = generateDieline(params);
        const cuts = sampleSvg(row.cut);
        const paths = sampleSvg(sheet.cutPath);
        const single = row.panels.length === 17;
        const [height, width] = row.labels;
        expect(cuts).toHaveLength(5);
        expect(paths).toHaveLength(5);
        expect(sheet.panels).toHaveLength(row.panels.length);
        expect(sheet.creasePaths).toHaveLength(single ? 20 : 18);
        expect(sheet.creasePaths).toHaveLength(row.scores.length);
        expect(sheet.safePath).toBeTruthy();
        expect(sheet.bleed).toBe(row.bleedMm);
        const flaps = resolveFlaps(params);
        expect(flaps.bleed).toBe(row.bleedMm);
        expect(sheet.overallSize.width).toBeCloseTo(width, 5);
        expect(sheet.overallSize.height).toBeCloseTo(height, 5);
        if ('details' in row) {
            expect(flaps).toMatchObject(row.details);
            const slot = flapMarks(sheet, params, 'inside', 'lockTab').find(mark => mark.key === 'slot')!.line!;
            expect(slot.a.y).toBeCloseTo(bounds([cuts[1].points]).minY, 3);
            expect(slot.b.y).toBeCloseTo(bounds([cuts[1].points]).maxY, 3);
            const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
            expect(panel('base').holes?.length ?? 0).toBe(single ? 0 : 4);
            for (const [i, path] of row.panels.entries()) {
                const p = panel(ids[i]);
                const ref = sampleSvg(path)[0].points;
                expect(Math.max(maxGap(p.polygon, ref), maxGap(ref, p.polygon)), p.id).toBeLessThan(.02);
                if (p.parentId) expect(panel(p.parentId)).toBeDefined();
            }
            expect(paths[0].closed).toBe(true);
            expect(paths.slice(1).every(c => c.closed !== single)).toBe(true);
            for (const [i, path] of paths.entries()) {
                const ref = cuts[i].points;
                if (i !== 0) {
                    expect(path.closed).toBe(cuts[i].closed);
                    expect(bounds([path.points]).width).toBeCloseTo(flaps.lockTab, 3);
                    expect(bounds([path.points]).height).toBeCloseTo(flaps.slot, 3);
                }
                expect(Math.max(maxGap(path.points, ref), maxGap(ref, path.points)), i + ' cut').toBeLessThan(.02);
            }
        }
        const off = generateDieline({ ...params, flapSizes: { bleed: 0 } });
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
        proofs['153080/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed: sheet.bleed, source: 'editor-svg', test: 'snap153080Stocks.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.SNAP_STOCKS_153080_REPORT) writeFileSync(process.env.SNAP_STOCKS_153080_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
