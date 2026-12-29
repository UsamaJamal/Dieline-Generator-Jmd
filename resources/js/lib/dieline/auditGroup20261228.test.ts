import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { flapMarks } from '@/components/editor/flapAnnotations';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { registerMaterials, thicknessRange, withMaterialBoard, type RegisteredMaterial } from '../three/materials';
// The editor registers the library materials (N0.8 F0.9 BE4.5 calipers);
// register the same snapshot so stock-switch calipers are the real ones.
registerMaterials(snapshot.materials.map((m) => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
import type { BoxParams } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams, panelLetters } from './index';
import { svgPathToPolylines } from './svgPath';

/**
 * Group audit 2026-12-28: 106010 / 150040 / 311030 / 188260.
 * Per-box DXF edge-to-edge, grade/flute overall and parametric evidence
 * lives in backOpen106010 / fefco0421-150040 / dividerFolds311030 /
 * squareLid188260 tests. This file pins the cross-cutting checklist
 * (picker greyed sets, custom thickness min/mid/max in every category,
 * placement, blue flap labels, green-bleed path, panel letters, inside
 * + overall dimensions, dimension scenarios, 3D open/mid/close) and the
 * 311030 stock-switch calipers found wrong by the sweep: selecting
 * N/F/BE used the library calipers 0.8/0.9/4.5 (F below its range
 * floor) and cut 510.2/510.6/520.5 wide against the per-flute DXFs'
 * 511/511.8/519; custom stocks clamped onto their range tops.
 */
const BOXES: [string, string, BoxParams, string[]][] = [
    ['106010', 'back-open-auto-lock',
        { style: 'back-open-auto-lock', length: 120.6, width: 60.6, depth: 161.6, thickness: 0.5, unit: 'mm', construction: 'folding' },
        ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
            'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-b', 'corrugated-e', 'corrugated-f', 'corrugated-n', 'corrugated-custom']],
    ['150040', 'fefco-0421-tray-hinged-lid',
        { style: 'fefco-0421', length: 310, width: 203.5, depth: 62, thickness: 1.5, unit: 'mm', construction: 'corrugated' },
        ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
            'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-a', 'corrugated-b', 'corrugated-be', 'corrugated-c', 'corrugated-e', 'corrugated-f',
            'corrugated-n', 'corrugated-custom']],
    ['311030', 'custom-dimensions-inserts-dividers-folds',
        { style: 'divider-folds', length: 202, width: 154, depth: 52, thickness: 3, unit: 'mm', construction: 'folding' },
        ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
            'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-a', 'corrugated-b', 'corrugated-be', 'corrugated-c', 'corrugated-e', 'corrugated-f',
            'corrugated-n', 'corrugated-custom']],
    ['188260', 'square-box-with-lid',
        { style: 'square-lid-base', length: 120, width: 120, depth: 161, thickness: 0.5, unit: 'mm', construction: 'folding' },
        // White 210-400g all enabled live 2026-12-28 (white-400g included).
        ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
            'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-f', 'corrugated-n', 'corrugated-custom']],
];

const bleedBounds = (path: string) => {
    const pts = svgPathToPolylines(path, { precise: true }).flatMap((p) => p.pts);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

describe('group audit 106010/150040/311030/188260 (2026-12-28)', () => {
    for (const [id, slug, seed, enabled] of BOXES) {
        it(`${id}: picker greyed set, custom min/mid/max every category, placement/labels/bleed/dims`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            const items = pickerMaterialGroups(fresh).flatMap((g) => g.items);
            expect(items.filter((i) => !i.disabled).map((i) => i.value).sort(), id).toEqual([...enabled].sort());
            // Greyed stays greyed: every other picker stock is disabled.
            expect(items.filter((i) => i.disabled).length, id).toBeGreaterThan(0);

            for (const stock of ['white-custom', 'kraft-custom', 'art-custom', 'corrugated-custom']) {
                const range = thicknessRange(fresh, stock)!;
                expect(range.fixed, `${id} ${stock} editable`).toBe(false);
                const drawn = drawingForMaterial(fresh, stock);
                for (const t of [range.min, Math.round(((range.min + range.max) / 2) * 100) / 100, range.max]) {
                    const params = { ...drawn, thickness: t };
                    const sheet = generateDieline(params);
                    const label = `${id} ${stock}@${t}`;
                    expect(sheet.cutPath + sheet.creasePaths.join(' ') + sheet.bleedPath, label).not.toMatch(/NaN|Infinity/);
                    // 311030 bleeds 5 on paper too (white-350g DXF 2026-12-29).
                    expect(sheet.bleed, label).toBe(id === '311030' || stock.startsWith('corrugated-') ? 5 : 3);
                    expect(sheet.dxfBleed, label).toBe(true);
                    // Placement: cut outline sits at the sheet origin and
                    // the green bleed path wraps it by exactly the bleed.
                    const cutPts = sheet.panels.flatMap((p) => p.polygon);
                    expect(Math.min(...cutPts.map((p) => p.x)), label).toBeCloseTo(0, 6);
                    expect(Math.min(...cutPts.map((p) => p.y)), label).toBeCloseTo(0, 6);
                    const bb = bleedBounds(sheet.bleedPath);
                    expect(bb[0], label).toBeCloseTo(-sheet.bleed, 1);
                    expect(bb[1], label).toBeCloseTo(-sheet.bleed, 1);
                    expect(bb[2], label).toBeCloseTo(sheet.overallSize.width + sheet.bleed, 1);
                    expect(bb[3], label).toBeCloseTo(sheet.overallSize.height + sheet.bleed, 1);
                    // Single sheet: no sheet-name labels, no orange turn-in
                    // panels; panel letters on the panels.
                    expect(sheet.sheetLabels ?? [], label).toEqual([]);
                    expect(sheet.panels.some((p) => p.id.includes('turnin')), label).toBe(false);
                    expect(panelLetters(sheet.panels).size, label).toBeGreaterThan(0);
                    // Blue flap labels present; inside dims + large overall dims.
                    expect(flapMarks(sheet, params, 'outside', null).length, label).toBeGreaterThanOrEqual(2);
                    const dims = pickBasicDimensions(sheet, 'outside', params);
                    expect(dims.length, label).toBeGreaterThanOrEqual(3);
                    expect(dims.every((d) => d.placement === 'inside'), label).toBe(true);
                    expect(buildOverallDimensionSpecs(sheet).map((d) => d.valueMm), label)
                        .toEqual([sheet.overallSize.width, sheet.overallSize.height]);
                }
            }
        });

        it(`${id}: dimension scenarios + 3D open/mid/close stay finite and grounded`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            const { length: L, width: W, depth: D } = fresh;
            const scenarios: [string, Partial<BoxParams>][] = [
                ['default', {}],
                ['nonprop', { length: L * 1.4, width: W * 0.7, depth: D * 1.8 }],
                ['inches', { unit: 'in', length: L / 25.4, width: W / 25.4, depth: D / 25.4, thickness: fresh.thickness / 25.4 }],
            ];
            for (const [label, over] of scenarios) {
                const params = { ...fresh, ...over };
                const sheet = generateDieline(params);
                expect(sheet.cutPath + sheet.bleedPath, `${id} ${label}`).not.toMatch(/NaN|Infinity/);
                if (label === 'inches') {
                    const mm = generateDieline(fresh);
                    expect(sheet.overallSize.width, id).toBeCloseTo(mm.overallSize.width, 1);
                    expect(sheet.overallSize.height, id).toBeCloseTo(mm.overallSize.height, 1);
                }
                for (const p of [0, 0.25, 0.5, 0.75, 1]) {
                    for (const piece of buildAssembly(params.style, sheet, p, params.thickness)) {
                        const b = pieceWorldBounds(piece);
                        const vals = [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z];
                        expect(vals.every(Number.isFinite), `${id} ${label} fold ${p}`).toBe(true);
                        expect(b.min.y, `${id} ${label} fold ${p} below table`).toBeGreaterThan(-1);
                    }
                }
            }
        });
    }

    it('311030: stock switch opens every flute at its DXF caliper and overall', { timeout: 120_000 }, () => {
        const fresh = newBoxParams(catalogueMeasurement(
            { style: 'divider-folds', length: 202, width: 154, depth: 52, thickness: 3, unit: 'mm', construction: 'folding' },
            'custom-dimensions-inserts-dividers-folds')!.params);
        // Per-flute DXFs 2026-12-24: caliper -> overall width (x258).
        for (const [stock, t, width] of [
            ['corrugated-n', 1, 511], ['corrugated-f', 1.2, 511.8], ['corrugated-e', 1.5, 512],
            ['corrugated-b', 3, 516], ['corrugated-c', 4, 519], ['corrugated-be', 4, 519], ['corrugated-a', 5, 522],
        ] as const) {
            const params = withMaterialBoard(drawingForMaterial(fresh, stock), stock);
            expect(params.thickness, stock).toBe(t);
            const sheet = generateDieline(params);
            expect(sheet.overallSize, stock).toEqual({ width, height: 258 });
            expect(sheet.bleed, stock).toBe(5);
        }
        // Custom stocks start at their category default, not the range top.
        for (const [stock, t] of [['white-custom', 0.5], ['kraft-custom', 0.5], ['art-custom', 0.2], ['corrugated-custom', 1.5]] as const) {
            expect(withMaterialBoard(drawingForMaterial(fresh, stock), stock).thickness, stock).toBe(t);
        }
    });

    it('311030: thin-flute central strip inset, bleed notch and corner label span', { timeout: 120_000 }, () => {
        const fresh = newBoxParams(catalogueMeasurement(
            { style: 'divider-folds', length: 202, width: 154, depth: 52, thickness: 3, unit: 'mm', construction: 'folding' },
            'custom-dimensions-inserts-dividers-folds')!.params);
        // N t=1: central walls/band inset 1.5 at each end (53.5..204.5),
        // bleed notch floor one bleed short of the wall end (48.5).
        const n = { ...drawingForMaterial(fresh, 'corrugated-n'), thickness: 1 };
        const sheet = generateDieline(n);
        for (const id of ['band', 'wall-left', 'wall-right']) {
            const ys = sheet.panels.find((p) => p.id === id)!.polygon.map((q) => q.y);
            expect([Math.min(...ys), Math.max(...ys)], id).toEqual([53.5, 204.5]);
        }
        expect(sheet.bleedPath).toContain('48.5');
        expect(sheet.bleedPath).not.toContain('47.5');
        // Corner-flap blue label arrow spans the 39 mm flap at E and A
        // (crease overhang 1 / 3), and the centre-band label shows when
        // its Details group is focused.
        for (const [stock, t] of [['corrugated-e', 1.5], ['corrugated-a', 5]] as const) {
            const params = { ...drawingForMaterial(fresh, stock), thickness: t };
            const marks = flapMarks(generateDieline(params), params, 'outside', 'cornerFlap');
            const corner = marks.find((m) => m.key === 'cornerFlap')!;
            expect(Math.abs(corner.line!.b.x - corner.line!.a.x), stock).toBeCloseTo(39, 6);
            const band = marks.find((m) => m.key === 'glue')!;
            expect(Math.abs(band.line!.b.x - band.line!.a.x), stock)
                .toBeCloseTo(stock === 'corrugated-a' ? 14 : 4, 6);
        }
    });

    // Range sweep (local half): ~20 sizes per box, each dimension swept
    // alone through odd values from ~0.3x to ~3x default plus mixed
    // sizes. Pacdora-side readings for these sizes were not captured in
    // this pass, so this pins finite regeneration, stable panel counts
    // and monotone overall growth only — Pacdora range parity at these
    // sizes stays unverified, not matched.
    for (const [id, slug, seed] of BOXES) {
        it(`${id}: range sweep ~20 sizes finite, counts stable, overall monotone`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            const base = generateDieline(fresh);
            const factors = [0.31, 0.47, 0.69, 1, 1.37, 1.93, 2.71];
            for (const key of ['length', 'width', 'depth'] as const) {
                let prev = -Infinity;
                for (const f of factors) {
                    const params = { ...fresh, [key]: Math.max(21, Math.round(fresh[key] * f * 10) / 10) };
                    const sheet = generateDieline(params);
                    const label = `${id} ${key}x${f}`;
                    expect(sheet.cutPath + sheet.creasePaths.join(' ') + sheet.bleedPath, label)
                        .not.toMatch(/NaN|Infinity/);
                    expect(sheet.panels.length, label).toBe(base.panels.length);
                    const extent = sheet.overallSize.width + sheet.overallSize.height;
                    expect(extent, label).toBeGreaterThan(prev);
                    prev = extent;
                }
            }
            for (const over of [
                { length: fresh.length * 2.3, width: fresh.width * 0.53, depth: fresh.depth * 1.71 },
                { length: fresh.length * 0.43, width: fresh.width * 2.9, depth: fresh.depth * 0.61 },
            ]) {
                const sheet = generateDieline({ ...fresh, ...over });
                expect(sheet.cutPath + sheet.bleedPath, id).not.toMatch(/NaN|Infinity/);
                expect(sheet.panels.length, id).toBe(base.panels.length);
            }
        });
    }
});
