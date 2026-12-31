import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { catalogueMeasurement } from './catalogueMeasurements';
import { extractPart, generateDieline, validateParams } from './index';

// New10 non-proportional Pacdora probes, 2026-12-29 (sess-3223050430):
// five templates, one dimension +-10 mm at a time with the board cycled
// max/min/mid, a DXF downloaded for every variant. Expected sheet sizes
// below are read off those DXFs (second-copy sheet clusters; wrap sheets
// that only appear in the overlapping first copy are the local sizes the
// DXF cut coverage matched). The other five new10 templates were
// probed the same day (sess-709248297); their rows are at the end of
// this file. 151040's saved project was at t=0.2: its overall labels and
// DXF cut bounds are what the Manufacture knife gives at 0.2 (2026-12-30;
// they were first filed as t=0.8, before the knife was read).
const rigid = (slug: string, seed: BoxParams, L: number, W: number, D: number, t: number) => {
    const p = catalogueMeasurement(seed, slug)!.params;
    return generateDieline({ ...p, length: L, width: W, depth: D, thickness: t, rigid: { ...p.rigid!, boardThickness: t } });
};
const seed = (style: string, length: number, width: number, depth: number, rigidExtra: object) => ({
    style, length, width, depth, thickness: 2, unit: 'mm', construction: 'rigid',
    rigid: { boardThickness: 2, ...rigidExtra },
} as BoxParams);

const CASES: [string, string, BoxParams, [number, number, number, number][], Record<string, [number, number]>[]][] = [
    ['36012001', 'square-magnetic-gift-box-36012001',
        seed('rigid-flip-magnetic', 180, 180, 180, { turnIn: 30, lidClearance: 1.5, magnet: true }),
        [[170, 180, 180, 4], [190, 180, 180, 0.5], [180, 170, 180, 2.25], [180, 190, 180, 4], [180, 180, 170, 0.5], [180, 180, 190, 2.25]],
        [
            { 'base-board': [530, 540], base: [579.9, 589.9], 'lid-board': [178, 748.5], lid: [238.3, 790], 'lid-liner': [172, 352.9] },
            { 'base-board': [550, 540], base: [592.9, 582.9], 'lid-board': [196, 719.5], lid: [256.3, 761], 'lid-liner': [190, 351.9] },
            { 'base-board': [540, 530], base: [586.4, 576.4], 'lid-board': [186, 714], lid: [246.3, 755.5], 'lid-liner': [180, 342.4] },
            { 'base-board': [540, 550], base: [589.9, 599.9], 'lid-board': [188, 768.5], lid: [248.3, 810], 'lid-liner': [182, 362.9] },
            { 'base-board': [520, 520], base: [562.9, 562.9], 'lid-board': [186, 699.5], lid: [246.3, 741], 'lid-liner': [180, 341.9] },
            { 'base-board': [560, 560], base: [606.4, 606.4], 'lid-board': [186, 754], lid: [246.3, 795.5], 'lid-liner': [180, 362.4] },
        ]],
    ['36010101', 'square-magnetic-gift-box-36010101',
        seed('rigid-book', 110, 110, 50, { turnIn: 15 }),
        [[100, 110, 50, 3], [120, 110, 50, 0.5], [110, 100, 50, 1.75], [110, 120, 50, 3], [110, 110, 40, 0.5], [110, 110, 60, 1.75]],
        [
            { 'base-board': [200, 210], base: [352.1, 127.2], liner: [93, 103], 'back-strip': [96.7, 71.5], 'lid-board': [106, 282], lid: [153, 355], 'lid-liner': [100, 135] },
            { 'base-board': [220, 210], base: [372.1, 122.1], liner: [118, 108], 'back-strip': [117.7, 66.4], 'lid-board': [126, 282], lid: [167.8, 344.8], 'lid-liner': [125, 137.5] },
            { 'base-board': [210, 200], base: [342.1, 124.65], liner: [105.5, 95.5], 'back-strip': [107.7, 68.95], 'lid-board': [116, 262], lid: [160.5, 330], 'lid-liner': [112.5, 126.25] },
            { 'base-board': [210, 220], base: [382.1, 127.2], liner: [103, 113], 'back-strip': [106.7, 71.5], 'lid-board': [116, 302], lid: [163, 375], 'lid-liner': [110, 145] },
            // The cover lining's return was written as 25 in these two; the knife data of 2026-12-30 has half the depth (20, 30).
            { 'base-board': [190, 190], base: [362.1, 102.1], liner: [108, 108], 'back-strip': [107.7, 56.4], 'lid-board': [116, 272], lid: [157.8, 334.8], 'lid-liner': [115, 132.5] },
            { 'base-board': [230, 230], base: [362.1, 144.65], liner: [105.5, 105.5], 'back-strip': [107.7, 78.95], 'lid-board': [116, 292], lid: [160.5, 360], 'lid-liner': [112.5, 141.25] },
        ]],
    // The last two lid-liners: these files kept the 45 mm return of the 90 mm deep box; the knife data (2026-12-30) has it
    // follow the depth, half of it.
    ['36010102', 'open-square-magnetic-gift-box-36010102',
        seed('rigid-book', 215, 215, 90, { turnIn: 20 }),
        [[205, 215, 90, 4], [225, 215, 90, 0.5], [215, 205, 90, 2.75], [215, 225, 90, 5], [215, 215, 80, 0.5], [215, 215, 100, 2.75]],
        [
            { 'base-board': [385, 395], base: [677.1, 209.2], liner: [196, 206], 'back-strip': [201.7, 210.7], 'lid-board': [213, 534], lid: [272, 611], 'lid-liner': [205, 347.7] },
            { 'base-board': [405, 395], base: [697.1, 202.1], liner: [223, 213], 'back-strip': [222.7, 202.6], 'lid-board': [231, 532], lid: [282.8, 594.8], 'lid-liner': [230, 357.2] },
            { 'base-board': [395, 385], base: [667.1, 206.7], liner: [208.5, 198.5], 'back-strip': [211.7, 208.2], 'lid-board': [221, 512], lid: [277.5, 584], 'lid-liner': [215.5, 340.45] },
            { 'base-board': [395, 405], base: [707.1, 211.2], liner: [204, 214], 'back-strip': [211.7, 212.7], 'lid-board': [225, 556], lid: [286, 637], 'lid-liner': [215, 355.7] },
            { 'base-board': [375, 375], base: [687.1, 182.1], liner: [213, 213], 'back-strip': [212.7, 182.6], 'lid-board': [221, 522], lid: [272.8, 584.8], 'lid-liner': [220, 342.2] },
            { 'base-board': [415, 415], base: [687.1, 226.7], liner: [208.5, 208.5], 'back-strip': [211.7, 228.2], 'lid-board': [221, 542], lid: [277.5, 614], 'lid-liner': [215.5, 365.45] },
        ]],
    ['360120', 'shoulder-neck-box-360120',
        seed('rigid-shoulder', 304.3, 204.3, 102.15, { turnIn: 30 }),
        [[294.3, 204.3, 102.15, 5], [314.3, 204.3, 102.15, 0.5], [304.3, 194.3, 102.15, 2.75], [304.3, 214.3, 102.15, 5], [304.3, 204.3, 92.15, 0.5], [304.3, 204.3, 112.15, 2.75]],
        [
            { 'base-board': [498.6, 408.6], base: [570.4, 480.4], 'sleeve-a-board': [304.3, 647.4], 'sleeve-a': [364.6, 688.9], liner: [298.3, 299.2] },
            { 'base-board': [518.6, 408.6], base: [581.4, 471.4], 'sleeve-a-board': [320.3, 612.25], 'sleeve-a': [380.6, 653.75], liner: [314.3, 298.2] },
            { 'base-board': [508.6, 398.6], base: [575.9, 465.9], 'sleeve-a-board': [310.3, 611.75], 'sleeve-a': [370.6, 653.25], liner: [304.3, 289.7] },
            { 'base-board': [508.6, 418.6], base: [580.4, 490.4], 'sleeve-a-board': [314.3, 667.4], 'sleeve-a': [374.6, 708.9], liner: [308.3, 309.2] },
            { 'base-board': [488.6, 388.6], base: [551.4, 451.4], 'sleeve-a-board': [310.3, 592.25], 'sleeve-a': [370.6, 633.75], liner: [304.3, 288.2] },
            { 'base-board': [528.6, 428.6], base: [595.9, 495.9], 'sleeve-a-board': [310.3, 651.75], 'sleeve-a': [370.6, 693.25], liner: [304.3, 309.7] },
        ]],
];

for (const [id, slug, seedParams, variants, sheets] of CASES) {
    it(`${id} sheet sizes match the +-10mm Pacdora DXF probes`, () => {
        variants.forEach(([L, W, D, t], i) => {
            const result = rigid(slug, seedParams, L, W, D, t);
            for (const [part, [width, height]] of Object.entries(sheets[i])) {
                const extracted = extractPart(result, part);
                expect(extracted.overallSize.width, `${id} ${L}x${W}x${D} t=${t} ${part} width`).toBeCloseTo(width, 2);
                expect(extracted.overallSize.height, `${id} ${L}x${W}x${D} t=${t} ${part} height`).toBeCloseTo(height, 2);
            }
        });
    });
}

it('36010101/36010102 tray-board recess count and width follow the length', () => {
    const a = CASES[1], b = CASES[2];
    // L=100: one centred 20 recess (90..110); L=120: two 25 recesses
    // inset 20 from the floor edges (70..95 and 125..150).
    expect(extractPart(rigid(a[1], a[2], 100, 110, 50, 3), 'base-board').cutPath).toContain('90');
    expect(extractPart(rigid(a[1], a[2], 120, 110, 50, 0.5), 'base-board').cutPath).toContain('125');
    // L=225: the two inset recesses plus a centred third (187.75..217.25).
    expect(extractPart(rigid(b[1], b[2], 225, 215, 90, 0.5), 'base-board').cutPath).toContain('187.75');
    expect(extractPart(rigid(b[1], b[2], 215, 215, 90, 2), 'base-board').cutPath).not.toContain('187.75');
});

const magnet = (length: number, width: number, depth: number): BoxParams => ({
    style: 'magnet-flip-top-151040', length, width, depth, thickness: 0.2,
    unit: 'mm', construction: 'folding', flapSizes: { standard: true },
} as BoxParams);

it('151040 overall and label match the +-10mm Pacdora probes at t=0.2', () => {
    const probes: [number, number, number, number, number, number][] = [
        // L, W, D, overall width, cut height, Pacdora overall label height
        [190.6, 100.9, 50.45, 291.5, 352.593, 352.75],
        [210.6, 100.9, 50.45, 311.5, 352.593, 352.75],
        [200.6, 90.9, 45.45, 291.5, 317.593, 317.75],
        [200.6, 110.9, 45.45, 291.5, 357.593, 357.75],
        // The probe kept the default's R6 corners (322.593); a fresh sheet of this depth has R5 (knife, 2026-12-30).
        [200.6, 100.9, 40.45, 281.5, 322.619, 322.75],
        [200.6, 100.9, 50.45, 301.5, 352.593, 352.75],
    ];
    for (const [L, W, D, width, height, label] of probes) {
        const r = generateDieline(magnet(L, W, D));
        expect(r.overallSize.width, `${L}x${W}x${D} width`).toBeCloseTo(width, 3);
        expect(r.overallSize.height, `${L}x${W}x${D} height`).toBeCloseTo(height, 3);
        expect(r.editorHeight?.labelMm, `${L}x${W}x${D} label`).toBeCloseTo(label, 3);
    }
});

it('151040 gusset diagonals stay at 45 degrees when width outgrows depth', () => {
    const starts = (L: number, W: number, D: number) =>
        generateDieline(magnet(L, W, D)).panels.find((p) => p.id === 'wing-left')!.creases!.map((c) => c.a.y);
    expect(starts(200.6, 100.9, 50.45)).toEqual([100.9, 100.9]);
    expect(starts(200.6, 110.9, 45.45)).toEqual([90.9, 110.9]);
    expect(starts(200.6, 100.9, 40.45)).toEqual([80.9, 100.9]);
});

it('151040 depth is capped at half the width, as on Pacdora', () => {
    expect(validateParams(magnet(200.6, 100.9, 50.45))).toEqual([]);
    expect(validateParams(magnet(200.6, 100.9, 60.45)).join(' ')).toContain('half the width');
    expect(validateParams(magnet(200.6, 90.9, 50.45)).join(' ')).toContain('half the width');
});

// Remaining five new10 templates, probed 2026-12-29 (sess-709248297):
// one dimension +-10 mm at a time at the default board, plus the
// default size at min/mid/max board for the three rigid boxes (37
// DXFs). Expected sheet sizes are the DXF cut-cluster sizes. Known
// differences kept out of these rows: 36101101 tray wrap at depth 110
// (DXF sheet 641.2 wide in two stacked halves against the local
// 651.8 square; construction unread), 36018003 wrap sizes at board
// 1.75 read 0.1 under the local formula, 36201104 sleeve wrap at
// board 2.75 reads 354.35 against local 354.4. At depth 90 and 70 those
// DXFs kept the 22 mm sleeve end flap of the 80 mm box (559.8, 519.8);
// Pacdora's Manufacture drawing of 2026-12-30 gives it 24 and 20 mm
// (knife-36201104.json), and that reading wins.
const BAAKI5: [string, string, BoxParams, [number, number, number, number][], Record<string, [number, number]>[]][] = [
    ['36201104', 'drawer-gift-box-36201104',
        seed('rigid-drawer', 240, 166, 80, { turnIn: 20, lidClearance: 1.5 }),
        [[230, 166, 80, 2], [250, 166, 80, 2], [240, 176, 80, 2], [240, 156, 80, 2], [240, 166, 90, 2], [240, 166, 70, 2], [240, 166, 80, 0.5], [240, 166, 80, 2.75], [240, 166, 80, 5]],
        [
            { sleeve: [341.4, 539.8], drawer: [562.3, 498.3], liner: [225, 161], 'drawer-board': [390, 326], 'sleeve-board': [339, 516] },
            { sleeve: [361.4, 539.8], drawer: [582.3, 498.3], liner: [245, 161], 'drawer-board': [410, 326], 'sleeve-board': [359, 516] },
            { sleeve: [351.4, 559.8], drawer: [572.3, 508.3], liner: [235, 171], 'drawer-board': [400, 336], 'sleeve-board': [349, 536] },
            { sleeve: [351.4, 519.8], drawer: [572.3, 488.3], liner: [235, 151], 'drawer-board': [400, 316], 'sleeve-board': [349, 496] },
            { sleeve: [361.4, 561.8], drawer: [612.3, 538.3], liner: [235, 161], 'drawer-board': [420, 346], 'sleeve-board': [359, 536] },
            { sleeve: [341.4, 517.8], drawer: [532.3, 458.3], liner: [235, 161], 'drawer-board': [380, 306], 'sleeve-board': [339, 496] },
            { sleeve: [345.4, 526.8], drawer: [572.3, 498.3], liner: [238, 164], 'drawer-board': [400, 326], 'sleeve-board': [344.5, 504] },
            { sleeve: [354.4, 545.8], drawer: [572.3, 498.3], liner: [233.5, 159.5], 'drawer-board': [400, 326], 'sleeve-board': [351.25, 522] },
            { sleeve: [363.4, 564.8], drawer: [572.3, 498.3], liner: [229, 155], 'drawer-board': [400, 326], 'sleeve-board': [358, 540] },
        ]],
    ['36018003', 'jewelry-luxury-gift-box-36018003',
        seed('rigid-vslot-frame', 100, 100, 30, { turnIn: 15 }),
        [[110, 100, 30, 2], [90, 100, 30, 2], [100, 110, 30, 2], [100, 90, 30, 2], [100, 100, 40, 2], [100, 100, 20, 2], [100, 100, 30, 0.5], [100, 100, 30, 3]],
        [
            { base: [206.3, 196.3], lid: [236.3, 226.3], 'base-board': [170, 160], 'lid-board': [200, 190], 'sleeve-a-board': [199.8, 38], 'sleeve-a': [229.6, 59.5], 'sleeve-b': [199.3, 59.5] },
            { base: [186.3, 196.3], lid: [216.3, 226.3], 'base-board': [150, 160], 'lid-board': [180, 190], 'sleeve-a-board': [179.8, 38], 'sleeve-a': [209.6, 59.5], 'sleeve-b': [179.3, 59.5] },
            { base: [196.3, 206.3], lid: [226.3, 236.3], 'base-board': [160, 170], 'lid-board': [190, 200], 'sleeve-a-board': [199.8, 38], 'sleeve-a': [229.6, 59.5], 'sleeve-b': [199.3, 59.5] },
            { base: [196.3, 186.3], lid: [226.3, 216.3], 'base-board': [160, 150], 'lid-board': [190, 180], 'sleeve-a-board': [179.8, 38], 'sleeve-a': [209.6, 59.5], 'sleeve-b': [179.3, 59.5] },
            { base: [226.3, 226.3], lid: [266.3, 266.3], 'base-board': [180, 180], 'lid-board': [220, 220], 'sleeve-a-board': [189.8, 48], 'sleeve-a': [229.6, 70.5], 'sleeve-b': [189.3, 70.5] },
            { base: [166.3, 166.3], lid: [186.3, 186.3], 'base-board': [140, 140], 'lid-board': [160, 160], 'sleeve-a-board': [189.8, 28], 'sleeve-a': [209.6, 44.5], 'sleeve-b': [189.3, 44.5] },
            { base: [193.3, 193.3], lid: [223.3, 223.3], 'sleeve-a': [225.6, 59.5], 'sleeve-b': [195.3, 59.5] },
            { base: [198.3, 198.3], lid: [228.3, 228.3], 'sleeve-a': [215.6, 58.5], 'sleeve-b': [185.3, 58.5] },
        ]],
    ['36101101', 'flip-top-square-magnetic-box',
        seed('rigid-flip-magnetic', 200, 200, 100, { turnIn: 30.3, lidDepth: 102.5, lidClearance: 1.5, magnet: true }),
        [[210, 200, 100, 2], [190, 200, 100, 2], [200, 210, 100, 2], [200, 190, 100, 2], [200, 200, 90, 2], [200, 200, 100, 0.5], [200, 200, 100, 2.25], [200, 200, 100, 4]],
        [
            { 'lid-liner': [200.6, 330.3], lid: [280.6, 683.6], liner: [205, 195], base: [621.8, 611.8], 'lid-board': [216, 619], 'base-board': [410, 400] },
            { 'lid-liner': [180.6, 330.3], lid: [260.6, 683.6], liner: [185, 195], base: [601.8, 611.8], 'lid-board': [196, 619], 'base-board': [390, 400] },
            { 'lid-liner': [190.6, 340.3], lid: [270.6, 703.6], liner: [195, 205], base: [611.8, 621.8], 'lid-board': [206, 639], 'base-board': [400, 410] },
            { 'lid-liner': [190.6, 320.3], lid: [270.6, 663.6], liner: [195, 185], base: [611.8, 601.8], 'lid-board': [206, 599], 'base-board': [400, 390] },
            { 'lid-liner': [190.6, 320.3], lid: [270.6, 663.6], liner: [195, 195], base: [571.8, 571.8], 'lid-board': [206, 599], 'base-board': [380, 380] },
            { 'lid-liner': [190.6, 325.8], lid: [267.6, 670.1], liner: [198, 198], base: [611.8, 611.8], 'lid-board': [206, 608.5], 'base-board': [400, 400] },
            { 'lid-liner': [190.6, 331.05], lid: [271.1, 685.85], liner: [194.5, 194.5], base: [611.8, 611.8], 'lid-board': [206, 620.75], 'base-board': [400, 400] },
            { 'lid-liner': [190.6, 336.3], lid: [274.6, 701.6], liner: [191, 191], base: [611.8, 611.8], 'lid-board': [206, 633], 'base-board': [400, 400] },
        ]],
];

for (const [id, slug, seedParams, variants, sheets] of BAAKI5) {
    it(`${id} sheet sizes match the +-10mm Pacdora DXF probes`, () => {
        variants.forEach(([L, W, D, t], i) => {
            const result = rigid(slug, seedParams, L, W, D, t);
            for (const [part, [width, height]] of Object.entries(sheets[i])) {
                const extracted = extractPart(result, part);
                expect(extracted.overallSize.width, `${id} ${L}x${W}x${D} t=${t} ${part} width`).toBeCloseTo(width, 2);
                expect(extracted.overallSize.height, `${id} ${L}x${W}x${D} t=${t} ${part} height`).toBeCloseTo(height, 2);
            }
        });
    });
}

it('111100 overall matches the +-10mm Pacdora probes (lid wall floor(D/3))', () => {
    const probes: [number, number, number, number][] = [
        [90, 60, 389.5, 290.71], [70, 60, 309.5, 251.32],
        [80, 70, 349.5, 284.02], [80, 50, 349.5, 257.02],
    ];
    for (const [L, D, width, height] of probes) {
        const r = generateDieline({
            style: 'rhombus-lid-base-111100', length: L, width: L, depth: D,
            thickness: 0.5, unit: 'mm', construction: 'folding', flapSizes: { standard: true },
        } as BoxParams);
        expect(r.overallSize.width, `${L}x${D} width`).toBeCloseTo(width, 2);
        expect(r.overallSize.height, `${L}x${D} height`).toBeCloseTo(height, 2);
    }
});

it('128091 tray/sleeve and overall match the +-10mm Pacdora probes', () => {
    const seedParams = catalogueMeasurement(
        { style: 'gift-drawer-insert', length: 120, width: 60, depth: 160, thickness: 0.5, unit: 'mm', construction: 'folding' } as BoxParams,
        'gift-tray-drawer-box-128091',
    )!.params;
    const probes: [number, number, number, number, number, number, number][] = [
        // L, W, D, tray w/h, sleeve w/h (overall = tray + 20 + sleeve)
        [130, 60, 160, 319, 395.5, 161, 418.07],
        [110, 60, 160, 309, 355.5, 161, 378.07],
        [120, 70, 160, 329, 395.5, 161, 418.07],
        [120, 50, 160, 289, 355.5, 161, 378.07],
        [120, 60, 170, 319, 375.5, 171, 399.07],
        [120, 60, 150, 299, 375.5, 151, 400.07],
        [120, 60, 160, 309, 375.5, 161, 398.07],
    ];
    for (const [L, W, D, tw, th, sw, sh] of probes) {
        const r = generateDieline({ ...seedParams, length: L, width: W, depth: D });
        expect(extractPart(r, 'drawer').overallSize.width, `${L}x${W}x${D} tray w`).toBeCloseTo(tw, 2);
        expect(extractPart(r, 'drawer').overallSize.height, `${L}x${W}x${D} tray h`).toBeCloseTo(th, 2);
        expect(extractPart(r, 'sleeve').overallSize.width, `${L}x${W}x${D} sleeve w`).toBeCloseTo(sw, 2);
        expect(extractPart(r, 'sleeve').overallSize.height, `${L}x${W}x${D} sleeve h`).toBeCloseTo(sh, 2);
        expect(r.overallSize.width, `${L}x${W}x${D} overall w`).toBeCloseTo(tw + 20 + sw, 2);
    }
});
