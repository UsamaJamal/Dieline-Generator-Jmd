import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { buildOverallDimensionSpecs } from '@/components/editor/dielineAnnotations';
import type { BoxParams } from '@/types/design';
import { dielineToSvg } from '../export/svg';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';

/**
 * Group C parity sweep 2026-12-28: 150040 FEFCO 0421 / 156004 tuck snap
 * lock / 156200 flip-top handle. Corrugated first: every enabled flute
 * and corrugated-custom swept every 0.1 mm across its full Pacdora
 * range, then every paper grade at its caliper and every paper custom
 * every 0.1 mm. Material list asserted exactly (enabled + greyed
 * visible, admin-library extras filtered out).
 *
 * Only Pacdora evidence is pinned as parity (EVIDENCE below): DXF /
 * live design-area overall values already recorded in
 * fefco0421-150040.test.ts, tuckSnapLock156004.test.ts and
 * flipTopHandle156200.test.ts. Every other 0.1 step is a LOCAL render
 * check only (finite sheet, stable panels, stock bleed, overall
 * dimension specs following the sheet, SVG renders) and is NOT
 * Pacdora-checked: the stepped/grid formulas interpolate between
 * measured points. In particular NOT CHECKED against Pacdora:
 * - 150040 paper grades other than art-200g, and paper/custom
 *   thicknesses between 0.2 / 0.5 / 0.8;
 * - 156200 paper grades other than white-210g/250g, paper customs,
 *   and flute thicknesses between the nominals / E endpoints /
 *   BE t=4.1 / N t=0.8;
 * - 156004 thicknesses between the grade calipers and the flute
 *   range extremes/nominals pinned below;
 * - detail geometry (creases/flaps) at any interpolated thickness.
 */

// Admin library incl. grades Pacdora does not list; the picker must
// show only Pacdora's list for these boxes, greyed grades disabled.
const spec = { outside: '#c8a27a', inside: '#b98f63', roughness: .9, bumpScale: .1 };
const CALIPER: Record<string, number> = {
    'white-210g': .27, 'white-250g': .35, 'white-300g': .42, 'white-350g': .5, 'white-400g': .55, 'white-500g': .6,
    'kraft-120g': .14, 'kraft-190g': .26, 'kraft-200g': .28, 'kraft-250g': .33, 'kraft-300g': .4, 'kraft-350g': .46, 'kraft-400g': .52,
    'art-157g': .15, 'art-200g': .2, 'art-300g': .28, 'art-350g': .32,
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4,
    'corrugated-be': 4, 'corrugated-a': 5, 'corrugated-bb': 6, 'corrugated-bc': 7, 'corrugated-ab': 8,
    'corrugated-ac': 9, 'corrugated-aa': 9, 'corrugated-bcb': 10, 'corrugated-bac': 11, 'corrugated-baa': 12,
    'corrugated-aca': 13, 'corrugated-aaa': 14, 'corrugated-x': 2,
};
const lib: [string, string][] = [
    ...['210g', '250g', '300g', '350g', '400g', '500g', 'custom'].map((w) => [`white-${w}`, 'White Paperboard'] as [string, string]),
    ...['120g', '190g', '200g', '250g', '300g', '350g', '400g', 'custom'].map((w) => [`kraft-${w}`, 'Kraft Paperboard'] as [string, string]),
    ...['157g', '200g', '300g', '350g', 'custom'].map((w) => [`art-${w}`, 'Art Paper'] as [string, string]),
    ...['n', 'f', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa', 'x', 'custom']
        .map((f) => [`corrugated-${f}`, 'Corrugated Board'] as [string, string]),
    ['holographic', 'Specialty'],
];
registerMaterials(lib.map(([slug, group], sortOrder) => ({
    ...spec, slug, label: slug, group, sortOrder,
    thicknessMm: CALIPER[slug] ?? null,
    customizable: slug.endsWith('-custom'),
    constructions: ['folding', 'tray', 'mailer', 'corrugated', 'paper', 'rigid'],
})) as RegisteredMaterial[]);

const PAPER_ON = ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
    'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom'];
const MULTI_GREYED = ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa',
    'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa'];

type BoxCase = {
    id: string; slug: string; seed: BoxParams;
    enabled: string[]; greyed: string[]; bleed: (stock: string) => number;
    evidence: [string, number, number, number][];
};
const BOXES: BoxCase[] = [
    {
        id: '150040', slug: 'fefco-0421-tray-hinged-lid',
        seed: { style: 'fefco-0421', length: 310, width: 203.5, depth: 62, thickness: 1.5, unit: 'mm', construction: 'corrugated' },
        enabled: [...PAPER_ON, 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
            'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom'],
        greyed: ['kraft-120g', ...MULTI_GREYED],
        bleed: (s) => (s.startsWith('corrugated-') ? 5 : 3),
        // Per-flute + range-extreme DXFs sess-109887938, live customs
        // 2026-12-28 (fefco0421-150040.test.ts). Paper grades other
        // than art-200g are not measured.
        evidence: [
            ['corrugated-n', .8, 590.4, 563], ['corrugated-n', 1, 590, 563],
            ['corrugated-f', 1, 590, 563], ['corrugated-f', 1.2, 589.6, 563.8],
            ['corrugated-e', 1.1, 589.8, 563.4], ['corrugated-e', 1.5, 588.5, 564], ['corrugated-e', 2, 587, 566],
            ['corrugated-b', 2.5, 585.5, 567], ['corrugated-b', 3, 584, 568],
            ['corrugated-c', 3.5, 582.5, 569], ['corrugated-c', 4, 581, 570],
            ['corrugated-be', 4, 581, 570], ['corrugated-be', 5, 578, 572],
            ['corrugated-a', 4.5, 579.5, 571], ['corrugated-a', 5, 578, 572],
            ['corrugated-custom', .8, 590.4, 563], ['corrugated-custom', 5, 578, 572],
            ['art-200g', .2, 592.6, 561],
            ['white-custom', .2, 592.6, 561], ['white-custom', .8, 590.4, 563],
            ['kraft-custom', .2, 592.6, 561], ['kraft-custom', .8, 590.4, 563],
            ['art-custom', .2, 592.6, 561], ['art-custom', .5, 591.5, 560],
        ],
    },
    {
        id: '156004', slug: 'tuck-end-box-snap-lock',
        seed: { style: 'tuck-snap-lock', length: 162.5, width: 102, depth: 82, thickness: .5, unit: 'mm', construction: 'folding' },
        enabled: [...PAPER_ON, 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
            'corrugated-c', 'corrugated-be', 'corrugated-custom'],
        greyed: ['kraft-120g', 'corrugated-a', ...MULTI_GREYED],
        bleed: (s) => (s.startsWith('corrugated-') ? 5 : 3),
        // Live DXFs sess-4205136258 every grade + flute extreme, plus
        // nominal DXFs sess-1385303146 (tuckSnapLock156004.test.ts).
        evidence: [
            ['corrugated-n', .8, 365.1, 494.7], ['corrugated-n', 1, 364.5, 494.5],
            ['corrugated-f', 1, 364.5, 494.5], ['corrugated-f', 1.2, 363.9, 494.3],
            ['corrugated-e', 1.1, 364.2, 494.4], ['corrugated-e', 1.5, 364, 493.5], ['corrugated-e', 2, 362.5, 493],
            ['corrugated-b', 2.5, 362, 492], ['corrugated-b', 3, 361.5, 490],
            ['corrugated-c', 3.5, 360, 489.5], ['corrugated-c', 4, 359.5, 488.5],
            ['corrugated-be', 4, 359.5, 488.5],
            ['corrugated-custom', .8, 365.1, 494.7], ['corrugated-custom', 4, 359.5, 488.5],
            ['white-210g', .27, 365.99, 495.58], ['white-250g', .35, 365.85, 495.45],
            ['white-300g', .42, 365.74, 495.33], ['white-350g', .5, 365.6, 495.2], ['white-400g', .55, 365.55, 495.1],
            ['kraft-190g', .26, 366.02, 495.59], ['kraft-250g', .33, 365.91, 495.47], ['kraft-350g', .46, 365.72, 495.24],
            ['art-200g', .2, 366.1, 495.7], ['art-350g', .32, 365.94, 495.48],
            ['white-custom', .2, 366.1, 495.7], ['white-custom', .8, 365.1, 494.7],
            ['kraft-custom', .2, 366.1, 495.7], ['kraft-custom', .8, 365.1, 494.7],
            ['art-custom', .2, 366.1, 495.7], ['art-custom', .5, 365.6, 495.2],
        ],
    },
    {
        id: '156200', slug: 'flip-top-box-with-handle-156200',
        seed: { style: 'flip-top-handle', length: 305, width: 205.5, depth: 100.5, thickness: 1.5, unit: 'mm', construction: 'corrugated' },
        enabled: [...PAPER_ON, 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
            'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom'],
        greyed: ['kraft-120g', ...MULTI_GREYED],
        bleed: () => 5, // paper bleed is 5 too (DXFs 2026-12-28)
        // Per-flute nominal DXFs 2026-12-24, E endpoints live
        // 2026-12-26, BE t=4.1 live 2026-12-28, paper/N DXFs
        // sess-566529305 (flipTopHandle156200.test.ts). Width 566
        // on every measured stock.
        evidence: [
            ['corrugated-n', .8, 566, 843.2], ['corrugated-n', 1, 566, 843],
            ['corrugated-f', 1.2, 566, 842.8],
            ['corrugated-e', 1.1, 566, 842.9], ['corrugated-e', 1.5, 566, 842.5], ['corrugated-e', 2, 566, 842],
            ['corrugated-b', 3, 566, 843],
            ['corrugated-c', 4, 566, 845],
            ['corrugated-be', 4, 566, 845], ['corrugated-be', 4.1, 566, 844.9],
            ['corrugated-a', 5, 566, 846],
            ['white-210g', .27, 566, 841.73], ['white-250g', .35, 566, 841.65],
        ],
    },
];

const pathBounds = (path: string) => {
    const nums = [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
    return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};

describe('group C 150040/156004/156200 parity sweep (2026-12-28)', () => {
    for (const box of BOXES) {
        it(`${box.id}: material list exact, greyed visible disabled, ranges editable`, () => {
            const fresh = newBoxParams(catalogueMeasurement(box.seed, box.slug)!.params);
            const groups = pickerMaterialGroups(fresh);
            expect(groups.map((g) => g.group).sort(), box.id)
                .toEqual(['Art Paper', 'Corrugated Board', 'Kraft Paperboard', 'White Paperboard']);
            const items = groups.flatMap((g) => g.items);
            expect(items.filter((i) => !i.disabled).map((i) => i.value).sort(), `${box.id} enabled`)
                .toEqual([...box.enabled].sort());
            expect(items.filter((i) => i.disabled).map((i) => i.value).sort(), `${box.id} greyed`)
                .toEqual([...box.greyed].sort());
            for (const extra of ['white-500g', 'kraft-200g', 'kraft-300g', 'kraft-400g',
                'art-157g', 'art-300g', 'corrugated-x', 'holographic']) {
                expect(items.some((i) => i.value === extra), `${box.id} ${extra} hidden`).toBe(false);
            }
            // Thickness editable inside each enabled stock's range,
            // never locked except fixed-weight paper grades.
            for (const stock of box.enabled) {
                const range = thicknessRange(fresh, stock);
                expect(range, `${box.id} ${stock} range`).not.toBeNull();
                if (CALIPER[stock] && !stock.startsWith('corrugated-')) {
                    expect(range, `${box.id} ${stock} fixed grade`).toEqual(
                        { min: CALIPER[stock], max: CALIPER[stock], fixed: true });
                } else if (stock === 'corrugated-be' && box.id === '156004') {
                    expect(range, `${box.id} BE capped at box max`).toEqual({ min: 4, max: 4, fixed: false });
                } else {
                    expect(range!.fixed, `${box.id} ${stock} editable`).toBe(false);
                    expect(range!.max, `${box.id} ${stock} range width`).toBeGreaterThan(range!.min);
                }
            }
        });

        it(`${box.id}: Pacdora evidence overall same, corrugated first then paper`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(box.seed, box.slug)!.params);
            for (const [stock, t, w, h] of box.evidence) {
                const sheet = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
                const label = `${box.id} ${stock}@${t}`;
                expect(sheet.overallSize.width, label).toBeCloseTo(w, 6);
                expect(sheet.overallSize.height, label).toBeCloseTo(h, 6);
                expect(sheet.bleed, label).toBe(box.bleed(stock));
                expect(buildOverallDimensionSpecs(sheet).map((d) => d.valueMm), label)
                    .toEqual([sheet.overallSize.width, sheet.overallSize.height]);
            }
        });

        it(`${box.id}: every flute/custom/paper grade swept every 0.1 renders locally`, { timeout: 300_000 }, () => {
            const fresh = newBoxParams(catalogueMeasurement(box.seed, box.slug)!.params);
            const basePanels = generateDieline(fresh).panels.length;
            // Corrugated first, then paper (task order).
            const ordered = [...box.enabled].sort((a, b) =>
                Number(b.startsWith('corrugated-')) - Number(a.startsWith('corrugated-')));
            for (const stock of ordered) {
                const range = thicknessRange(fresh, stock)!;
                const thicknesses = range.fixed || range.max <= range.min
                    ? [range.min]
                    : Array.from({ length: Math.round((range.max - range.min) * 10) + 1 },
                        (_, i) => Math.round((range.min + i / 10) * 10) / 10);
                const cuts = new Set<string>();
                for (const t of thicknesses) {
                    const sheet = generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t });
                    const label = `${box.id} ${stock}@${t} (local, not Pacdora-checked unless in EVIDENCE)`;
                    expect(sheet.overallSize.width, label).toBeGreaterThan(0);
                    expect(sheet.overallSize.height, label).toBeGreaterThan(0);
                    expect(sheet.bleed, label).toBe(box.bleed(stock));
                    expect(sheet.panels.length, label).toBe(basePanels);
                    expect(sheet.cutPath + sheet.creasePaths.join(' ') + sheet.bleedPath, label)
                        .not.toMatch(/NaN|Infinity/);
                    const bleed = pathBounds(sheet.bleedPath);
                    expect(bleed.w, `${label} bleed w`).toBeCloseTo(sheet.overallSize.width + 2 * sheet.bleed!, 0);
                    expect(bleed.h, `${label} bleed h`).toBeCloseTo(sheet.overallSize.height + 2 * sheet.bleed!, 0);
                    expect(buildOverallDimensionSpecs(sheet).map((d) => d.valueMm), label)
                        .toEqual([sheet.overallSize.width, sheet.overallSize.height]);
                    const svg = dielineToSvg(sheet);
                    expect(svg, label).toContain('<svg');
                    expect(svg, label).not.toMatch(/NaN|Infinity/);
                    cuts.add(sheet.cutPath);
                }
                // Thickness aage-peeche regenerates the cut (stepped
                // formula), except a single-point range.
                if (thicknesses.length > 1) expect(cuts.size, `${box.id} ${stock} regenerates`).toBeGreaterThan(1);
            }
        });
    }

    it('stepped evidence: 156200 E cap flat, BE dip; 156004 E width dip', { timeout: 120_000 }, () => {
        const at = (box: BoxCase, stock: string, t: number) => {
            const fresh = newBoxParams(catalogueMeasurement(box.seed, box.slug)!.params);
            return generateDieline({ ...drawingForMaterial(fresh, stock), thickness: t }).overallSize;
        };
        // Pacdora's drawings 2026-12-30: E t=1.1 cuts 842.9, t=1.5 842.5; BE
        // t=4.1 cuts 844.9, below BE t=4 at 845 (stepped hinge).
        expect(at(BOXES[2], 'corrugated-e', 1.1).height).toBeCloseTo(at(BOXES[2], 'corrugated-e', 1.5).height + 0.4, 6);
        expect(at(BOXES[2], 'corrugated-be', 4.1).height).toBeLessThan(at(BOXES[2], 'corrugated-be', 4).height);
        // DXFs: F t=1.2 width 363.9 < E t=1.5 width 364 (non-monotonic step).
        expect(at(BOXES[1], 'corrugated-f', 1.2).width).toBeLessThan(at(BOXES[1], 'corrugated-e', 1.5).width);
    });
});
