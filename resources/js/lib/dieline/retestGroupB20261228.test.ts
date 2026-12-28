import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { buildOverallDimensionSpecs } from '@/components/editor/dielineAnnotations';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
// The editor registers the library materials; register the same snapshot
// so picker stock-switch calipers are the real ones.
registerMaterials(snapshot.materials.map((m) => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { bounds } from './geometry';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';

/**
 * Retest group B 2026-12-28: 157080 renovate flip-lid, 106010 back-open
 * auto-lock, 112100 Barbie favor. (36208001 luxury jewelry is absent on
 * this branch — no style/slug/seeder/fixture/test; see
 * docs/pacdora-reverse-engineering/groupB-157080-36208001-106010-112100-audit-2026-12-28.md.
 * Nothing was invented for it.)
 *
 * Corrugated first, then paper: only Pacdora-measured overall values are
 * pinned below (per-flute and per-grade DXFs, live design areas).
 * Thicknesses between measured points follow each generator's stepped
 * formula and are NOT Pacdora-verified: the every-0.1 sweep asserts only
 * finite geometry, the paper 3 / corrugated 5 bleed, stable panel counts
 * and overall dimension specs that follow the sheet — never the
 * interpolated values themselves.
 */
const PAPER_ON = ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
    'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom'];
const MULTI_GREYED = ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa',
    'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa'];

const BOXES: [string, string, BoxParams, string[] | null, string[], number][] = [
    // 157080: authoritative sweep 2026-12-23, every enabled grade; kraft-120g
    // and corrugated C/BE/A + multiwall greyed, N/F/E/B + Custom on.
    ['157080', 'packaging-renovate-box',
        { style: 'flip-top-renovate', length: 150, width: 60, depth: 60, thickness: .5, unit: 'mm', construction: 'folding' },
        [...PAPER_ON, 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom'],
        ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a', ...MULTI_GREYED], 20],
    // 106010: paper grades live + DXFs 2026-12-28, kraft-120g greyed;
    // corrugated N/F/E/B + Custom on (DXFs 2026-12-24), C/BE/A + multiwall greyed.
    ['106010', 'back-open-auto-lock',
        { style: 'back-open-auto-lock', length: 120.6, width: 60.6, depth: 161.6, thickness: .5, unit: 'mm', construction: 'folding' },
        [...PAPER_ON, 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom'],
        ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a', ...MULTI_GREYED], 17],
    // 112100: only the corrugated picker was read live (2026-12-24: N/F/Custom
    // on, E/B/C/BE/A + multiwall greyed). Paper grade enabled/greyed states
    // follow the family table and are NOT pinned here — not checked.
    ['112100', 'barbie-favor-box',
        { style: 'barbie-favor-112100', length: 150, width: 93, depth: 350, thickness: .5, unit: 'mm', construction: 'folding' },
        null,
        ['corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', ...MULTI_GREYED], 15],
];

// Pacdora-measured overall points only: [stock, thickness, width, height, bleed].
// 157080: design-area sweep 2026-12-23 (every grade) + B t=2.5 DXF 2026-12-24;
// heights are Pacdora's 2-decimal display (DXF sheet 399.353 at t=0.5), so
// they are asserted at display precision. Edited flute/custom thicknesses
// between these points (incl. F edited to t=1, E floor t=1.1, corrugated
// custom below t=1 spacing) are not measured.
// 106010: live design areas + DXFs 2026-12-28 (white grades, custom
// 0.2/0.3/0.4/0.6/0.7/0.8, art/kraft grades and customs) and corrugated
// DXFs 2026-12-24 (N/F/E/B nominals). Edited-flute thicknesses between
// nominals are not measured; the lock-drop step boundaries between
// measured calipers are inferred.
// 112100: white-350g DXF + white-custom t=0.2/0.5 live (2026-12-26),
// N t=1 / F t=1.2 DXFs (entity-identical). Other paper grades, paper
// custom above t=0.5 and corrugated custom start/edited values are not
// measured.
const EVIDENCE: Record<string, [string, number, number, number, number][]> = {
    '157080': [
        ['corrugated-n', 1, 384, 400.85, 5], ['corrugated-f', 1.2, 387.6, 401.45, 5],
        ['corrugated-e', 1.5, 387, 402.35, 5], ['corrugated-b', 2.5, 385, 405.35, 5],
        ['corrugated-b', 3, 384, 406.85, 5], ['corrugated-custom', 1.5, 387, 402.35, 5],
        ['white-210g', .27, 385.46, 398.66, 3], ['white-250g', .35, 385.3, 398.9, 3],
        ['white-300g', .42, 385.16, 399.11, 3], ['white-350g', .5, 385, 399.35, 3],
        ['white-400g', .55, 384.9, 399.5, 3],
        ['kraft-190g', .26, 385.48, 398.63, 3], ['kraft-250g', .33, 385.34, 398.84, 3],
        ['kraft-350g', .46, 385.08, 399.23, 3],
        ['art-200g', .2, 385.6, 398.45, 3], ['art-350g', .32, 385.36, 398.81, 3],
        ['white-custom', .5, 385, 399.35, 3], ['kraft-custom', .5, 385, 399.35, 3],
        ['art-custom', .2, 385.6, 398.45, 3],
    ],
    '106010': [
        ['corrugated-n', 1, 377.4, 284.5, 5], ['corrugated-f', 1.2, 377.4, 284.3, 5],
        ['corrugated-e', 1.5, 377.4, 284, 5], ['corrugated-b', 3, 377.4, 282.5, 5],
        ['white-210g', .27, 377.9, 285.1, 3], ['white-250g', .35, 377.9, 285, 3],
        ['white-300g', .42, 377.9, 284.85, 3], ['white-350g', .5, 377.9, 284.75, 3],
        ['white-400g', .55, 377.9, 284.95, 3],
        ['kraft-190g', .26, 377.9, 285.1, 3], ['kraft-250g', .33, 377.9, 285, 3],
        ['kraft-350g', .46, 377.9, 284.8, 3],
        ['art-200g', .2, 377.9, 285.2, 3], ['art-350g', .32, 377.9, 285, 3],
        ['white-custom', .2, 377.9, 285.2, 3], ['white-custom', .3, 377.9, 285.05, 3],
        ['white-custom', .4, 377.9, 284.9, 3], ['white-custom', .6, 377.4, 284.9, 3],
        ['white-custom', .7, 377.4, 284.8, 3], ['white-custom', .8, 377.4, 284.7, 3],
        ['kraft-custom', .2, 377.9, 285.2, 3], ['kraft-custom', .8, 377.4, 284.7, 3],
        ['art-custom', .5, 377.9, 284.75, 3],
    ],
    '112100': [
        ['corrugated-n', 1, 501, 568.5, 5], ['corrugated-f', 1.2, 501, 568.5, 5],
        ['white-350g', .5, 501.5, 568.5, 3],
        ['white-custom', .2, 501.5, 568.5, 3], ['white-custom', .5, 501.5, 568.5, 3],
    ],
};

// Stock-switch starting calipers, only where Pacdora evidence records them:
// 157080 sweep calipers + custom starts; 106010 grade/flute calipers (custom
// starts unverified, not pinned); 112100 white-350g and N/F DXF calipers only.
const STARTS: Record<string, [string, number][]> = {
    '157080': [['white-210g', .27], ['white-250g', .35], ['white-300g', .42], ['white-350g', .5],
        ['white-400g', .55], ['kraft-190g', .26], ['kraft-250g', .33], ['kraft-350g', .46],
        ['art-200g', .2], ['art-350g', .32], ['white-custom', .5], ['kraft-custom', .5],
        ['art-custom', .2], ['corrugated-n', 1], ['corrugated-f', 1.2], ['corrugated-e', 1.5],
        ['corrugated-b', 3], ['corrugated-custom', 1.5]],
    '106010': [['white-210g', .27], ['white-250g', .35], ['white-300g', .42], ['white-350g', .5],
        ['white-400g', .55], ['kraft-190g', .26], ['kraft-250g', .33], ['kraft-350g', .46],
        ['art-200g', .2], ['art-350g', .32],
        ['corrugated-n', 1], ['corrugated-f', 1.2], ['corrugated-e', 1.5], ['corrugated-b', 3]],
    '112100': [['white-350g', .5], ['corrugated-n', 1], ['corrugated-f', 1.2]],
};

describe('retest group B 157080/106010/112100 (2026-12-28)', () => {
    for (const [id, slug, seed, enabled, greyed, panelCount] of BOXES) {
        it(`${id}: enabled/greyed sets, stock-switch starts, evidence overall`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            const items = pickerMaterialGroups(fresh).flatMap((g) => g.items);
            if (enabled) {
                expect(items.filter((i) => !i.disabled).map((i) => i.value).sort(), id)
                    .toEqual([...enabled].sort());
            } else {
                // 112100: corrugated enabled set is the live-read one.
                expect(items.filter((i) => !i.disabled && i.value.startsWith('corrugated-'))
                    .map((i) => i.value).sort(), id)
                    .toEqual(['corrugated-custom', 'corrugated-f', 'corrugated-n']);
            }
            for (const stock of greyed) {
                const item = items.find((i) => i.value === stock);
                expect(item, `${id} ${stock} listed`).toBeTruthy();
                expect(item?.disabled, `${id} ${stock} greyed visible`).toBe(true);
            }
            for (const [stock, t] of STARTS[id]) {
                const library = items.find((i) => i.value === stock)?.thicknessMm;
                expect(catalogueCaliper(fresh, stock, library), `${id} ${stock} start`).toBe(t);
            }
            for (const [stock, t, w, h, bleed] of EVIDENCE[id]) {
                const sheet = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
                const label = `${id} ${stock}@${t}`;
                expect(sheet.overallSize.width, label).toBeCloseTo(w, 6);
                // 157080 heights are Pacdora's 2-decimal display values.
                expect(sheet.overallSize.height, label).toBeCloseTo(h, id === '157080' ? 2 : 6);
                expect(sheet.bleed, label).toBe(bleed);
                const specs = buildOverallDimensionSpecs(sheet).map((d) => d.valueMm);
                if (id === '157080') {
                    // Two pieces: per-piece overall dims, tallest is the sheet.
                    expect(specs, label).toHaveLength(4);
                    expect(Math.max(...specs), label).toBeCloseTo(sheet.overallSize.height, 2);
                } else {
                    expect(specs, label).toEqual([sheet.overallSize.width, sheet.overallSize.height]);
                }
            }
        });

        it(`${id}: every enabled stock swept every 0.1 stays finite with stock bleed`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
            const items = pickerMaterialGroups(fresh).flatMap((g) => g.items);
            const stocks = items.filter((i) => !i.disabled).map((i) => i.value);
            const seen = new Set<string>();
            for (const stock of stocks) {
                const range = thicknessRange(fresh, stock);
                expect(range, `${id} ${stock} range`).not.toBeNull();
                const bleed = stock.startsWith('corrugated-') ? 5 : 3;
                const thicknesses = range!.fixed || range!.max <= range!.min
                    ? [range!.min]
                    : Array.from({ length: Math.round((range!.max - range!.min) * 10) + 1 },
                        (_, i) => Math.round((range!.min + i / 10) * 10) / 10);
                for (const t of thicknesses) {
                    expect(t, `${id} ${stock}@${t} in range`).toBeGreaterThanOrEqual(range!.min - 1e-9);
                    expect(t, `${id} ${stock}@${t} in range`).toBeLessThanOrEqual(range!.max + 1e-9);
                    // Same thickness + category generates the same sheet for
                    // these boxes; still assert the range covers it above.
                    const key = `${bleed}@${t}`;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    const sheet = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
                    const label = `${id} ${stock}@${t}`;
                    expect(sheet.cutPath + sheet.creasePaths.join(' ') + sheet.bleedPath, label)
                        .not.toMatch(/NaN|Infinity/);
                    expect(sheet.bleed, label).toBe(bleed);
                    expect(sheet.panels.length, label).toBe(panelCount);
                    expect(sheet.overallSize.width, label).toBeGreaterThan(0);
                    expect(sheet.overallSize.height, label).toBeGreaterThan(0);
                }
            }
        });
    }

    it('DXF edge coordinates + local render/export match at defaults', { timeout: 300_000 }, () => {
        const fresh157 = newBoxParams(catalogueMeasurement(BOXES[0][2], BOXES[0][1])!.params);
        const r157 = generateDieline(fresh157);
        // DXF fixture: wing slit x106..106.75, wall slot x165.25..166.5.
        const slit = r157.panels.find((p) => p.id === 'wing-left')!.slits!;
        expect(Math.min(...slit.flatMap((q) => [q.a.x, q.b.x]))).toBeCloseTo(106, 6);
        expect(Math.max(...slit.flatMap((q) => [q.a.x, q.b.x]))).toBeCloseTo(106.75, 6);
        const slot = r157.panels.find((p) => p.id === 'wall-top')!.slits!.filter((q) => q.a.x < 200);
        expect(Math.min(...slot.flatMap((q) => [q.a.x, q.b.x]))).toBeCloseTo(165.25, 6);
        expect(Math.max(...slot.flatMap((q) => [q.a.x, q.b.x]))).toBeCloseTo(166.5, 6);
        expect(dielineToSvg(r157)).toContain('385');
        expect(dielineToDxf(r157)).toContain('385');

        const fresh106 = newBoxParams(catalogueMeasurement(BOXES[1][2], BOXES[1][1])!.params);
        const r106 = generateDieline(fresh106);
        // DXF folds edge to edge: lid/tuck/dust/bottom creases, 14 in all.
        expect(r106.creasePaths).toHaveLength(14);
        expect(r106.creasePaths).toEqual(expect.arrayContaining([
            'M197.2 74.85 L317.8 74.85', 'M205.2 15 L309.8 15',
            'M16.4 236.45 L136.2 236.45', 'M318.2 236.45 L377.9 236.45',
        ]));
        expect(dielineToSvg(r106)).toContain('377.9');
        expect(dielineToDxf(r106)).toContain('377.9');

        const fresh112 = newBoxParams(catalogueMeasurement(BOXES[2][2], BOXES[2][1])!.params);
        const r112 = generateDieline(fresh112);
        // DXF: walls 92.5/150/93/150 + glue 16 = 501.5, window 120x310,
        // 16 fold lines.
        const wall = (pid: string) => bounds([r112.panels.find((p) => p.id === pid)!.polygon]);
        expect(wall('side-1').width).toBeCloseTo(92.5, 6);
        expect(wall('front').width).toBeCloseTo(150, 6);
        expect(wall('side-2').width).toBeCloseTo(93, 6);
        expect(wall('glue').width).toBeCloseTo(16, 6);
        const win = bounds(r112.panels.find((p) => p.id === 'front')!.holes!);
        expect(win.width).toBeCloseTo(120, 6);
        expect(win.height).toBeCloseTo(310, 6);
        expect(r112.creasePaths).toHaveLength(16);
        expect(dielineToSvg(r112)).toContain('501.5');
        expect(dielineToDxf(r112)).toContain('501.5');
    });
});
