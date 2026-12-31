import { expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { boxStock } from '../three/boxStock';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { drawingForMaterial, editorCatalogueMeasurement } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { mailerFlapSpecs } from './mailerFlaps';

// Pacdora 150010 manufacture readings: 315 x 202 x 62 mm at every grade
// (reference/mailer-150010-manufacture.json) and E-flute custom sizes
// 302 x 202 x 62 = 563 x 590, 302 x 212 x 62 = 563 x 610,
// 302 x 212 x 65 = 575 x 619, 300 x 200 x 60 = 553 x 580
// (docs/pacdora-reverse-engineering/mailer-150010-archive.md).
// Width = L + 2(D + rim + inner), rim 0 paper / 3.5 N,F / 5 E / 9 B /
// 12 C,BE / 15 A, inner D + 1.5 to E-flute then D + 2. Height =
// 2W + 3D - 0.25 + ((t - 0.25) mod 0.5), the stepped chain that fits
// every measured grade (590.2 art 0.2 and F 1.2, 589.77 white 210 g,
// 590 at E 1.5) and the custom-caliper sweep on the same cut (150011).
const slug = 'mailer-box';
const seed = snapshot.products[slug] as BoxParams;
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const editorParams = newBoxParams(editorCatalogueMeasurement(seed, slug)!.params);

const overall = (stock: string, thickness: number, length = 315, width = 202, depth = 62) =>
    generateDieline(drawingForMaterial({ ...editorParams, length, width, depth, thickness }, stock));

it('150010 parametric overall follows L/W/D at E-flute', () => {
    for (const [length, width, depth, w, h] of [
        [315, 202, 62, 576, 590], [302, 202, 62, 563, 590], [302, 212, 62, 563, 610],
        [302, 212, 65, 575, 619], [300, 200, 60, 553, 580], [189, 101, 37, 350, 313],
        [630, 404, 124, 1139, 1180], [157.5, 151, 31, 294.5, 395],
    ]) {
        const sheet = overall('corrugated-e', 1.5, length, width, depth);
        expect(sheet.overallSize.width, `${length}x${width}x${depth}`).toBeCloseTo(w, 3);
        expect(sheet.overallSize.height, `${length}x${width}x${depth}`).toBeCloseTo(h, 3);
        expect(sheet.bleed).toBe(5);
    }
});

it('150010 custom paperboard mids step the height, width stays 566', () => {
    for (const stock of ['white-custom', 'kraft-custom']) {
        // Pacdora live 2026-12-31 mids: 0.25/0.34/0.45/0.6 included.
        for (const [t, h] of [[0.2, 590.2], [0.25, 589.75], [0.3, 589.8], [0.34, 589.84], [0.35, 589.85], [0.45, 589.95], [0.5, 590], [0.6, 590.1], [0.65, 590.15], [0.8, 589.8]]) {
            const sheet = overall(stock, t);
            expect(sheet.overallSize.width, `${stock} ${t}`).toBeCloseTo(566, 3);
            expect(sheet.overallSize.height, `${stock} ${t}`).toBeCloseTo(h, 3);
            expect(sheet.bleed).toBe(5);
        }
    }
    for (const [t, h] of [[0.2, 590.2], [0.35, 589.85], [0.5, 590]]) {
        const sheet = overall('art-custom', t);
        expect(sheet.overallSize.width).toBeCloseTo(566, 3);
        expect(sheet.overallSize.height).toBeCloseTo(h, 3);
    }
});

it('150010 custom corrugated mids keep the grade rim and inner', () => {
    for (const [t, w, h] of [
        // Pacdora live 2026-12-31: 0.8 is the paper shape (566, no
        // enclosed slots), 0.9 slots return at 572 x 589.9.
        [0.8, 566, 589.8], [0.9, 572, 589.9], [1, 573, 590], [1.2, 573, 590.2], [1.3, 576, 589.8],
        [1.5, 576, 590], [1.8, 577, 589.8], [2, 577, 590], [2.5, 585, 590],
        [3, 585, 590], [3.5, 591, 590], [4, 591, 590], [4.5, 597, 590], [5, 597, 590],
    ]) {
        const sheet = overall('corrugated-custom', t);
        expect(sheet.overallSize.width, `t ${t}`).toBeCloseTo(w, 3);
        expect(sheet.overallSize.height, `t ${t}`).toBeCloseTo(h, 3);
        expect(sheet.bleed).toBe(5);
    }
});

it('150010 custom axis every 0.1: paper width fixed, corrugated width steps by grade', () => {
    // Pacdora: custom paper width stays 566 while height steps
    // 589.75 + ((t - 0.25) mod 0.5); custom corrugated height keeps
    // that stepped chain and width steps only at grade boundaries
    // (rim 0/3/3.5/5/9/12/15, inner D+1.5 to t1.5 then D+2).
    const height = (t: number) => 589.75 + ((t - 0.25) % 0.5 + 0.5) % 0.5;
    for (const [stock, lo, hi] of [['white-custom', 2, 8], ['kraft-custom', 2, 8], ['art-custom', 2, 5]] as const) {
        for (let i = lo; i <= hi; i++) {
            const t = i / 10;
            const sheet = overall(stock, t);
            expect(sheet.overallSize.width, stock + ' t' + t).toBeCloseTo(566, 3);
            expect(sheet.overallSize.height, stock + ' t' + t).toBeCloseTo(height(t), 3);
        }
    }
    const rim = (t: number) => t <= 0.8 ? 0 : t < 1 ? 3 : t <= 1.2 ? 3.5 : t <= 2 ? 5 : t <= 3 ? 9 : t <= 4 ? 12 : 15;
    for (let i = 8; i <= 50; i++) {
        const t = i / 10;
        const sheet = overall('corrugated-custom', t);
        expect(sheet.overallSize.width, 'corr t' + t)
            .toBeCloseTo(315 + 2 * (62 + rim(t) + 62 + (t > 1.5 ? 2 : 1.5)), 3);
        expect(sheet.overallSize.height, 'corr t' + t).toBeCloseTo(height(t), 3);
    }
});

it('150010 enclosed slots disappear at paper calipers and return above 0.8', () => {
    const holes = (stock: string, t: number) =>
        overall(stock, t).panels.find(p => p.id === 'base')?.holes?.length ?? 0;
    expect(holes('white-custom', 0.5)).toBe(0);
    expect(holes('corrugated-custom', 0.8)).toBe(0);
    expect(holes('corrugated-n', 0.8)).toBe(0);
    expect(holes('corrugated-custom', 0.9)).toBe(4);
    expect(holes('corrugated-e', 1.5)).toBe(4);
});

it('150010 named flutes at a changed size keep grade widths', () => {
    for (const [stock, t, w] of [
        ['corrugated-n', 1, 573], ['corrugated-f', 1.2, 573], ['corrugated-e', 1.5, 576],
        ['corrugated-b', 3, 585], ['corrugated-c', 4, 591], ['corrugated-be', 4, 591],
        ['corrugated-a', 5, 597], ['kraft-350g', 0.46, 566],
    ] as const) {
        // Width 212 / depth 65 moves the sheet off the measured snapshot.
        const sheet = overall(stock, t, 302, 212, 65);
        expect(sheet.overallSize.width, stock).toBeCloseTo(w - 13 + 12, 3);
        expect(sheet.bleed).toBe(5);
    }
});

it('150010 flap defaults step by grade at custom mids', () => {
    const specs = (stock: string, thickness: number) =>
        mailerFlapSpecs(drawingForMaterial({ ...editorParams, width: 212, thickness }, stock));
    const e = specs('corrugated-custom', 1.8);
    expect(e.mailerInner.value).toBe(64);
    expect(e.mailerTabDepth.value).toBe(3.75);
    expect(e.mailerSlotWidth.value).toBe(5);
    expect(e.mailerLidSide.value).toBe(60.5);
    expect(e.mailerFront.value).toBe(52);
    expect(e.bleed.value).toBe(5);
    const paper = specs('white-custom', 0.65);
    expect(paper.mailerInner.value).toBe(63.5);
    expect(paper.mailerTabDepth.value).toBe(2.25);
    expect(paper.mailerSlotWidth.value).toBe(1.5);
    expect(paper.mailerFront.value).toBe(54);
});

it('150010 flap defaults follow Pacdora sweep widths and depth', () => {
    // Pacdora live 2026-12-31, E 1.5, L315 D62 unless noted:
    // W22 N10 M15 TRH12; W202 N81 K2; W400/W606 N124 K3;
    // D186 M101 TRH109. K tier boundary and TRH cap are fitted.
    const specs = (patch: Partial<BoxParams>) =>
        mailerFlapSpecs(drawingForMaterial({ ...editorParams, ...patch, thickness: 1.5 }, 'corrugated-e'));
    const small = specs({ width: 22 });
    expect([small.mailerCorner.value, small.mailerLidSide.value, small.mailerFront.value]).toEqual([10, 15, 12]);
    for (const width of [400, 606]) {
        const s = specs({ width });
        expect([s.mailerCorner.value, s.mailerLockCount.value], `W${width}`).toEqual([124, 3]);
        expect(overall('corrugated-e', 1.5, 315, width, 62).panels.find(p => p.id === 'base')?.holes).toHaveLength(6);
    }
    const deep = specs({ depth: 186 });
    expect([deep.mailerLidSide.value, deep.mailerFront.value]).toEqual([101, 109]);
});

it('150010 custom ranges and greyed grades', () => {
    expect(thicknessRange(editorParams, 'white-custom')).toMatchObject({ min: 0.2, max: 0.8 });
    expect(thicknessRange(editorParams, 'kraft-custom')).toMatchObject({ min: 0.2, max: 0.8 });
    expect(thicknessRange(editorParams, 'art-custom')).toMatchObject({ min: 0.2, max: 0.5 });
    expect(thicknessRange(editorParams, 'corrugated-custom')).toMatchObject({ min: 0.8, max: 5 });
    for (const greyed of ['white-210g', 'white-400g', 'art-200g', 'art-350g', 'kraft-120g',
        'corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
        expect(boxStock(editorParams, greyed), greyed).toBe('greyed');
    }
    for (const on of ['white-custom', 'kraft-190g', 'kraft-custom', 'art-custom',
        'corrugated-n', 'corrugated-a', 'corrugated-custom']) {
        expect(boxStock(editorParams, on), on).toBe('on');
    }
    // Re-inspection 2026-12-31: double/triple greyed below Custom
    // at every size incl. large; art 157g listed (greyed) for Mailer.
    const large = { ...editorParams, length: 1000, width: 650, depth: 200 };
    for (const greyed of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab',
        'corrugated-ac', 'corrugated-aaa', 'art-157g']) {
        expect(boxStock(large, greyed), greyed).toBe('greyed');
        expect(boxStock(editorParams, greyed), greyed).toBe('greyed');
    }
});

it('150010 small-D overall and lock count tiers', () => {
    // Pacdora sweep E1.5: H19 402x461, H30 448x494; re-inspection
    // small K1, default K2, large 1000x650x200 K3 1807x1900.
    expect(overall('corrugated-e', 1.5, 315, 202, 19).overallSize.width).toBeCloseTo(402, 3);
    expect(overall('corrugated-e', 1.5, 315, 202, 30).overallSize.width).toBeCloseTo(448, 3);
    const k = (width: number) => mailerFlapSpecs(drawingForMaterial(
        { ...editorParams, width, thickness: 1.5 }, 'corrugated-e')).mailerLockCount.value;
    expect([k(22), k(202), k(650)]).toEqual([1, 2, 3]);
    const big = overall('corrugated-e', 1.5, 1000, 650, 200);
    expect([big.overallSize.width, big.overallSize.height]).toEqual([1807, 1900]);
});
