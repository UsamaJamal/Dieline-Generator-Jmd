import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams, resolveFlaps } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { intersect } from './geometry';
import profiles from './reference/flip-gift-15001103-editor.json';
import { gift15001103Row } from './styles/gift15001103Profile';

const slug = 'flip-top-gift-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

const faceOrder = [
    'lid', 'lid-dust-left', 'lid-dust-right', 'lid-front', 'lid-front-ear-left', 'lid-front-ear-right',
    'back', 'front', 'ear-front-left', 'ear-front-right', 'ear-back-left', 'ear-back-right', 'base',
    'side-left', 'side-right', 'side-left-roll', 'side-right-roll', 'side-left-inner', 'side-right-inner',
];

it('15001103 keeps manufacture records scoped to measured stocks and unmodified tooling', () => {
    expect(grades).toHaveLength(24);
    expect(Object.keys(profiles).sort()).toEqual(grades.map(g => g.value).sort());
    for (const [stock, row] of Object.entries(profiles)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(gift15001103Row(p)).toBe(row);
        for (const change of [{ width: 111 }, { thickness: .473 }, { options: { window: true } },
            { measuredPaperPreset: undefined }, { flapSizes: { glue: 26 } }]) {
            expect(gift15001103Row({ ...p, ...change })).toBeUndefined();
        }
    }
});

it('15001103 shows N-AB at any size and AC+ greyed, distinguishes BC from AB', () => {
    const boards = ['corrugated-bb', 'corrugated-bc', 'corrugated-ab'];
    expect(boards.map(value => grades.find(item => item.value === value)?.thicknessMm)).toEqual([6, 7, 7]);
    expect(boards.map(value => thicknessRange(fresh, value))).toEqual([
        { min: 5.5, max: 6, fixed: false }, { min: 6, max: 7, fixed: false }, { min: 7, max: 7, fixed: true },
    ]);
    expect(thicknessRange({ ...fresh, width: 305 }, 'corrugated-ab')).toEqual({ min: 7, max: 7, fixed: true });
    expect(thicknessRange(fresh, 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
    expect(thicknessRange(fresh, 'kraft-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
    expect(thicknessRange(fresh, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: 0.8, max: 7, fixed: false });
    for (const other of [seed, { ...fresh, width: 305 }]) {
        const items = pickerMaterialGroups(other).flatMap(g => g.items);
        expect(boards.every(value => items.some(item => item.value === value && !item.disabled))).toBe(true);
        expect(items.filter(item => ['corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'].includes(item.value)).every(item => item.disabled)).toBe(true);
    }
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const paths = [...boards, boards[1]].map(stock => {
        store.setMaterial(stock, catalogueCaliper(fresh, stock) ?? undefined);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric gift box');
        return generateDieline(drawingForMaterial(source.params, material)).cutPath;
    });
    expect(paths[1]).not.toBe(paths[2]);
    expect(paths[1]).toBe(paths[3]);
});

it('15001103 clears the old slots and rim when alternating between paper and corrugated stock', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const sequence = ['corrugated-e', 'white-210g', 'corrugated-b', 'white-350g', 'corrugated-e'] as const;
    const states = sequence.map(stock => {
        store.setMaterial(stock, profiles[stock].t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric gift box');
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        return { cut: sheet.cutPath, margin: sheet.bleedPath, rim: sheet.sizes?.foldOffset,
            slots: sheet.panels.find(p => p.id === 'base')!.holes?.length ?? 0 };
    });
    expect(states.map(s => s.slots)).toEqual([4, 0, 4, 0, 4]);
    expect(states.map(s => s.rim)).toEqual([5, 0, 9, 0, 5]);
    expect(states[0]).toEqual(states[4]);
    expect(new Set(states.map(s => s.cut)).size).toBe(4);
    expect(new Set(states.map(s => s.margin)).size).toBe(4);
});

for (const [stock, row] of Object.entries(profiles)) {
    it('15001103 Manufacture ' + stock + ' checks locking tabs, slits, slots, lid and print bleed', { timeout: 30_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric gift box');
        const params = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(params.construction).toBe('folding');
        expect(isManufactureTemplate(params, stock)).toBe(true);
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([304, 304, 101, row.t]);
        const sheet = generateDieline(params);
        const cuts = sampleSvg(row.cut);
        for (const side of ['outside', 'inside'] as const) {
            const [across, down, depth] = pickBasicDimensions(sheet, side, params);
            expect(across.valueMm).toBeCloseTo(304, 8);
            expect(down.valueMm).toBeCloseTo(304, 8);
            expect(depth.valueMm).toBe(101);
            expect(depth.orientation).toBe('horizontal');
            expect(depth.labelBelowLine).toBe(true);
            const [left, right] = [row.scores[8][0], row.scores[3][0]];
            expect(depth.x1).toBeCloseTo(side === 'outside' ? left : row.w - right, 4);
            expect(depth.x2).toBeCloseTo(side === 'outside' ? right : row.w - left, 4);
            expect(depth.y1).toBeCloseTo(row.scores[12][1] + 76, 4);
            expect(depth.y2).toBe(depth.y1);
        }
        const paths = sampleSvg(sheet.cutPath);
        const single = row.faces.length === 17;
        const ids = single ? faceOrder.filter(id => !id.endsWith('-roll')) : faceOrder;
        expect(cuts).toHaveLength(5);
        expect(paths).toHaveLength(5);
        expect(sheet.panels).toHaveLength(ids.length);
        expect(sheet.creasePaths).toHaveLength(single ? 20 : 22);
        expect(sheet.creasePaths).toHaveLength(row.scores.length);
        expect(sheet.sizes?.knife).toEqual({ length: 304, width: 304, depth: 101 });
        expect(sheet.sizes?.foldOffset).toBeCloseTo(single ? 0 : row.scores[18][1] - row.scores[20][1], 5);
        expect(sheet.safePath).toBe(''); // Pacdora 15001103: no safe line (2026-12-31)
        expect(sheet.bleed).toBe(row.bleedMm);
        const flaps = resolveFlaps(params);
        expect(flaps.bleed).toBe(row.bleedMm);
        if ('details' in row) expect(flaps).toMatchObject(row.details);
        expect(flaps.slot).toBeCloseTo(bounds([cuts[1].points]).width, 3);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        expect(panel('base').holes?.length ?? 0).toBe(single ? 0 : 4);
        for (const [i, id] of ids.entries()) {
            const p = panel(id);
            const polygon = p.holes ? intersect([p.polygon, ...p.holes], [p.polygon])[0] : p.polygon;
            const ref = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(polygon, ref), maxGap(ref, polygon)), id).toBeLessThan(.02);
        }
        const span = bounds(cuts.map(c => c.points));
        expect(span.width).toBeCloseTo(row.w, 3);
        expect(span.height).toBeCloseTo(row.h, 3);
        if (stock !== 'corrugated-e') {
            expect(paths.map(p => p.closed)).toEqual(cuts.map(c => c.closed));
            for (const [i, path] of paths.entries()) {
                const ref = cuts[i].points;
                expect(Math.max(maxGap(path.points, ref), maxGap(ref, path.points)), i + ' cut').toBeLessThan(.02);
            }
        }
        const off = generateDieline({ ...params, flapSizes: { bleed: 0 } });
        expect(off.cutPath).toBe(sheet.cutPath);
        expect(off.bleedPath).toBe('');
        expect(dielineToDxf(off)).not.toContain('\n8\nBLEED\n');
        const reference = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
        const report = compareDielineDxf(reference, dielineToDxf(sheet), .02);
        const layers = report.layers as Record<string, Layer>;
        const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
        }
        proofs['15001103/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed: sheet.bleed, source: 'editor-svg', test: 'flipGift15001103Stocks.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.GIFT_STOCKS_15001103_REPORT) writeFileSync(process.env.GIFT_STOCKS_15001103_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
