import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { buildOverallDimensionSpecs } from '@/components/editor/dielineAnnotations';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
// The editor registers the library materials (N0.8 F0.9 BE4.5 calipers);
// register the same snapshot so picker stock-switch calipers are the real ones.
registerMaterials(snapshot.materials.map((m) => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
import type { BoxParams } from '@/types/design';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';

/**
 * Retest group D 2026-12-28: 150040 / 311030 / 188260, every material,
 * every category, every flute, custom thickness swept every 0.1 mm.
 *
 * Only Pacdora-measured overall values are pinned below (per-flute and
 * range-extreme DXFs, live design areas, the user screenshots of
 * 311030 B-flute t=2.9 at 516.6 x 258 and 188260 custom white t=0.6 at
 * 373.8 x 635.8). Thicknesses between measured points follow each
 * generator's stepped/grid formula and are NOT Pacdora-verified: the
 * 0.1 sweep asserts only finite geometry, the paper 3 / corrugated 5
 * bleed, stable panel counts and overall dimension specs that follow
 * the sheet — never the interpolated values themselves.
 *
 * Found by this sweep: 188260 custom white/kraft at t=0.7/0.8 took the
 * corrugated 5 mm bleed (old t > 0.6 rule, from before the paper custom
 * range widened to 0.8); the stock now decides the bleed.
 */
const BOXES: [string, string, BoxParams, string[], string[]][] = [
    ['150040', 'fefco-0421-tray-hinged-lid',
        { style: 'fefco-0421', length: 310, width: 203.5, depth: 62, thickness: 1.5, unit: 'mm', construction: 'corrugated' },
        ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
            'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-a', 'corrugated-b', 'corrugated-be', 'corrugated-c', 'corrugated-e', 'corrugated-f',
            'corrugated-n', 'corrugated-custom'],
        ['kraft-120g', 'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa']],
    ['311030', 'custom-dimensions-inserts-dividers-folds',
        { style: 'divider-folds', length: 202, width: 154, depth: 52, thickness: 3, unit: 'mm', construction: 'folding' },
        ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
            'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-a', 'corrugated-b', 'corrugated-be', 'corrugated-c', 'corrugated-e', 'corrugated-f',
            'corrugated-n', 'corrugated-custom'],
        ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa']],
    ['188260', 'square-box-with-lid',
        { style: 'square-lid-base', length: 120, width: 120, depth: 161, thickness: 0.5, unit: 'mm', construction: 'folding' },
        ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
            'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-f', 'corrugated-n', 'corrugated-custom'],
        ['kraft-120g', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a',
            'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa']],
];

// Pacdora-measured overall points only: [stock, thickness, width, height, bleed].
// 150040: per-flute DXFs + range-extreme DXFs sess-109887938 (N 0.8/1, F 1/1.2,
// E 1.1/2, B 2.5/3, C 3.5/4, BE 4/5, A 4.5/5, nominals between) and live
// custom design areas 2026-12-28. Paper grades other than art-200g and
// paper/custom thicknesses between 0.2/0.5/0.8 are not measured.
// 311030: per-flute DXFs (nominals), B edited live t=2.5/3 and the user
// screenshot t=2.9; paper custom top t=0.8 keeps the 516 sheet. Other
// edited-flute/custom thicknesses (incl. B 2.6-2.8) are not measured.
// 188260: live grade design areas, art-custom DXFs t=0.2/0.3, custom white
// t=0.6 live, corrugated-custom t=0.8 / N t=1 / F t=1 DXF sheets. Custom
// t=0.4/0.7 and N t=0.9 overall are not measured.
const EVIDENCE: Record<string, [string, number, number, number, number][]> = {
    '150040': [
        ['corrugated-n', 0.8, 590.4, 563, 5], ['corrugated-n', 1, 590, 563, 5],
        ['corrugated-f', 1, 590, 563, 5], ['corrugated-f', 1.2, 589.6, 563.8, 5],
        ['corrugated-e', 1.1, 589.8, 563.4, 5], ['corrugated-e', 1.5, 588.5, 564, 5],
        ['corrugated-e', 2, 587, 566, 5],
        ['corrugated-b', 2.5, 585.5, 567, 5], ['corrugated-b', 3, 584, 568, 5],
        ['corrugated-c', 3.5, 582.5, 569, 5], ['corrugated-c', 4, 581, 570, 5],
        ['corrugated-be', 4, 581, 570, 5], ['corrugated-be', 5, 578, 572, 5],
        ['corrugated-a', 4.5, 579.5, 571, 5], ['corrugated-a', 5, 578, 572, 5],
        ['white-custom', 0.2, 592.6, 561, 3], ['white-custom', 0.8, 590.4, 563, 3],
        ['kraft-custom', 0.2, 592.6, 561, 3], ['kraft-custom', 0.8, 590.4, 563, 3],
        ['art-custom', 0.2, 592.6, 561, 3], ['art-custom', 0.5, 591.5, 560, 3],
        ['art-200g', 0.2, 592.6, 561, 3],
        ['corrugated-custom', 0.8, 590.4, 563, 5], ['corrugated-custom', 5, 578, 572, 5],
    ],
    '311030': [
        ['corrugated-n', 1, 511, 258, 5], ['corrugated-f', 1.2, 511.8, 258, 5],
        ['corrugated-e', 1.5, 512, 258, 5], ['corrugated-b', 3, 516, 258, 5],
        ['corrugated-c', 4, 519, 258, 5], ['corrugated-be', 4, 519, 258, 5],
        ['corrugated-a', 5, 522, 258, 5],
        // Pacdora's drawings of 2026-12-30: 515 at 2.5, 510.2 at 0.8, bleed 5 on paper too.
        ['corrugated-b', 2.5, 515, 258, 5], ['corrugated-b', 2.9, 516.6, 258, 5],
        ['white-custom', 0.8, 510.2, 258, 5], ['kraft-custom', 0.8, 510.2, 258, 5],
    ],
    '188260': [
        ['white-250g', 0.35, 374.8, 636.15, 3], ['white-300g', 0.42, 374.66, 635.93, 3],
        ['white-350g', 0.5, 374.5, 635.75, 3], ['white-400g', 0.55, 374.4, 635.9, 3],
        ['kraft-190g', 0.26, 374.98, 636.6, 3], ['kraft-250g', 0.33, 374.84, 636.5, 3],
        ['kraft-350g', 0.46, 374.58, 635.84, 3],
        ['art-200g', 0.2, 375.1, 636.7, 3], ['art-350g', 0.32, 374.86, 636.5, 3],
        ['art-custom', 0.2, 375.1, 636.7, 3], ['art-custom', 0.3, 374.9, 636.55, 3],
        ['white-custom', 0.6, 373.8, 635.8, 3],
        ['corrugated-custom', 0.8, 373.4, 635.4, 5], ['corrugated-n', 1, 373, 635, 5],
        ['corrugated-f', 1, 373, 635, 5],
    ],
};

// Stock-switch starting calipers (picker path, library calipers in):
// flutes open at their DXF caliper, customs at their category default.
const STARTS: Record<string, [string, number][]> = {
    '150040': [['corrugated-n', 1], ['corrugated-f', 1.2], ['corrugated-e', 1.5],
        ['corrugated-b', 3], ['corrugated-c', 4], ['corrugated-be', 4], ['corrugated-a', 5],
        ['white-custom', 0.5], ['kraft-custom', 0.5], ['art-custom', 0.2], ['corrugated-custom', 1.5]],
    '311030': [['corrugated-n', 1], ['corrugated-f', 1.2], ['corrugated-e', 1.5],
        ['corrugated-b', 3], ['corrugated-c', 4], ['corrugated-be', 4], ['corrugated-a', 5],
        ['white-custom', 0.5], ['kraft-custom', 0.5], ['art-custom', 0.2], ['corrugated-custom', 1.5]],
    '188260': [['corrugated-n', 1], ['corrugated-f', 1], ['corrugated-custom', 1],
        ['white-custom', 0.5], ['kraft-custom', 0.5], ['art-custom', 0.2]],
};

describe('retest group D 150040/311030/188260 (2026-12-28)', () => {
    for (const [id, slug, seed, enabled, greyed] of BOXES) {
        it(`${id}: enabled/greyed sets, stock-switch starts, evidence overall`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            const items = pickerMaterialGroups(fresh).flatMap((g) => g.items);
            expect(items.filter((i) => !i.disabled).map((i) => i.value).sort(), id).toEqual([...enabled].sort());
            for (const stock of greyed) {
                const item = items.find((i) => i.value === stock);
                expect(item?.disabled, `${id} ${stock} greyed`).toBe(true);
            }
            for (const [stock, t] of STARTS[id]) {
                const library = items.find((i) => i.value === stock)?.thicknessMm;
                expect(catalogueCaliper(fresh, stock, library), `${id} ${stock} start`).toBe(t);
            }
            for (const [stock, t, w, h, bleed] of EVIDENCE[id]) {
                const sheet = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
                const label = `${id} ${stock}@${t}`;
                expect(sheet.overallSize.width, label).toBeCloseTo(w, 6);
                expect(sheet.overallSize.height, label).toBeCloseTo(h, 6);
                expect(sheet.bleed, label).toBe(bleed);
                expect(buildOverallDimensionSpecs(sheet).map((d) => d.valueMm), label)
                    .toEqual([sheet.overallSize.width, sheet.overallSize.height]);
            }
        });

        it(`${id}: every enabled stock swept every 0.1 stays finite with stock bleed`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            const basePanels = generateDieline(fresh).panels.length;
            const seen = new Set<string>();
            for (const stock of enabled) {
                const range = thicknessRange(fresh, stock);
                expect(range, `${id} ${stock} range`).not.toBeNull();
                const bleed = stock.startsWith('corrugated-') || id === '311030' ? 5 : 3;
                const thicknesses = range!.fixed || range!.max <= range!.min
                    ? [range!.min]
                    : Array.from({ length: Math.round((range!.max - range!.min) * 10) + 1 },
                        (_, i) => Math.round((range!.min + i / 10) * 10) / 10);
                for (const t of thicknesses) {
                    // Same thickness + bleed class generates the same sheet
                    // for these boxes; still assert the range covers it.
                    expect(t, `${id} ${stock}@${t} in range`).toBeGreaterThanOrEqual(range!.min - 1e-9);
                    expect(t, `${id} ${stock}@${t} in range`).toBeLessThanOrEqual(range!.max + 1e-9);
                    const key = `${bleed}@${t}`;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    const sheet = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
                    const label = `${id} ${stock}@${t}`;
                    expect(sheet.cutPath + sheet.creasePaths.join(' ') + sheet.bleedPath, label)
                        .not.toMatch(/NaN|Infinity/);
                    expect(sheet.bleed, label).toBe(bleed);
                    expect(sheet.panels.length, label).toBe(basePanels);
                    expect(sheet.overallSize.width, label).toBeGreaterThan(0);
                    expect(sheet.overallSize.height, label).toBeGreaterThan(0);
                }
            }
        });
    }

    it('188260: paper custom bleed stays 3 above t=0.6, corrugated stays 5', { timeout: 120_000 }, () => {
        const fresh = newBoxParams(catalogueMeasurement(BOXES[2][2], BOXES[2][1])!.params);
        for (const stock of ['white-custom', 'kraft-custom']) {
            for (const t of [0.6, 0.7, 0.8]) {
                expect(generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t }).bleed,
                    `${stock}@${t}`).toBe(3);
            }
        }
        for (const t of [0.8, 0.9, 1]) {
            expect(generateDieline({ ...drawingForMaterial(fresh, 'corrugated-custom'), thickness: t }).bleed,
                `corrugated-custom@${t}`).toBe(5);
        }
    });
});
