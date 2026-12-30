import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateTuck110430 } from './styles/tuck-110430';

// Pacdora 110430 defaults measured from .ai: L89 W89 H237 t0.5 (350g white),
// single piece cut/design 371.5 x 407.25 mm.
const params = {
    style: 'tuck-auto-lock-bottom', tuckBottle110430: true, construction: 'folding', length: 89, width: 89, depth: 237,
    thickness: 0.5, unit: 'mm',
} as unknown as BoxParams;

it('matches exact default cut/design extents', () => {
    const r = generateTuck110430(params);
    expect(r.overallSize.width).toBeCloseTo(371.5, 2);
    expect(r.overallSize.height).toBeCloseTo(407.25, 2);
    expect(r.sizes?.inner).toEqual({ length: 88.4, width: 88.4, depth: 235.9 });
    expect(r.sizes?.outer.length).toBeCloseTo(89.4, 5);
    expect(r.sizes?.outer.depth).toBeCloseTo(237.9, 5);
    // neck hole dia 33 + 12 slits present in cut path
    expect(r.cutPath).toContain('C');
    expect(r.panels.map((p) => p.id)).toContain('holder');
});

it('design 371.5 paper, 371 x 407.25 all flutes (Pacdora 2026-12-24)', () => {
    for (const t of [0.14, 0.27, 0.55]) {
        const r = generateTuck110430({ ...params, thickness: t });
        expect(r.overallSize.width).toBeCloseTo(371.5, 2);
        expect(r.overallSize.height).toBeCloseTo(407.25, 2);
    }
    const n = generateTuck110430({ ...params, thickness: 1, measuredEditorStock: 'corrugated-n' } as BoxParams);
    expect(n.overallSize.width).toBeCloseTo(371, 2);
    expect(n.overallSize.height).toBeCloseTo(407.25, 2);
    expect(n.bleed).toBe(5);
    expect(n.sizes?.inner).toEqual({ length: 88, width: 88, depth: 235 });
    expect(n.sizes?.outer).toEqual({ length: 90, width: 90, depth: 239 });
    expect(n.cutPath).toContain('M16 108.75'); // body top moves with allowance
    expect(n.bleedPath).toContain('L11 103.75'); // glue bleed x11
    const fe = generateTuck110430({ ...params, thickness: 1.2, measuredEditorStock: 'corrugated-f' } as BoxParams);
    expect(fe.overallSize.width).toBeCloseTo(371, 2);
    expect(fe.overallSize.height).toBeCloseTo(407.25, 2);
    expect(fe.sizes?.inner.depth).toBeCloseTo(234.8, 5);
    expect(fe.sizes?.outer.length).toBeCloseTo(90.4, 5);
    expect(fe.creasePaths).toContain('M285.2 18.25L293.2 18.25'); // F/E tick identical (sweep)
    const ee = generateTuck110430({ ...params, thickness: 1.2, measuredEditorStock: 'corrugated-e' } as BoxParams);
    expect(ee.sizes?.inner).toEqual({ length: 87, width: 87, depth: 233.8 });
    expect(ee.sizes?.outer).toEqual({ length: 90, width: 90, depth: 239.2 });
    expect(ee.creasePaths).toContain('M285.2 18.25L293.2 18.25');
});

it('inner/outer at t0.27 match Pacdora Info', () => {
    const r = generateTuck110430({ ...params, thickness: 0.27 });
    expect(r.sizes?.inner.length).toBeCloseTo(88.74, 2);
    expect(r.sizes?.outer.length).toBeCloseTo(89.14, 2);
    expect(r.sizes?.inner.depth).toBeCloseTo(236.46, 2);
    expect(r.sizes?.outer.depth).toBeCloseTo(237.46, 2);
});

it('is parametric in L/W/H', () => {
    const base = generateTuck110430(params).cutPath;
    for (const change of [{ length: 140 }, { width: 50 }, { depth: 150 }]) {
        expect(generateTuck110430({ ...params, ...change }).cutPath).not.toBe(base);
    }
});

// Pacdora 110430 live SVG, Manufacture mode, 350g white (0.5 mm).
// The rounded lock lip extends 0.354 mm beyond the nominal design height.
it.each([
    [189, 89, 237, 574.5, 410.75, 'L163.5 392.75'],
    [189, 60, 237, 513.5, 368.5, 'L175 356.5'],
    [189, 60, 150, 513.5, 281.5, 'L175 269.5'],
    [89, 60, 150, 313.5, 265.5, 'L75 253.5'],
    [65, 60, 100, 262.5, 215.5, 'L48 203.5'],
    [65, 47, 100, 236.5, 193.5, 'L54.5 184'],
    [65, 47, 300, 236.5, 405, 'L54.5 395.5'],
] as const)('matches measured resize landmarks at %i × %i × %i', (length, width, depth, sheetWidth, sheetHeight, foldEnd) => {
    const result = generateTuck110430({ ...params, length, width, depth, measuredEditorStock: 'white-350g' } as BoxParams);
    expect(result.overallSize).toMatchObject({ width: sheetWidth, height: sheetHeight });
    expect(result.creasePaths[14].endsWith(foldEnd)).toBe(true);
    expect(result.cutPath).toContain(String(sheetHeight + .354));
});

it('matches the square and narrow lock crease starts measured in the reference', () => {
    const square = generateTuck110430({ ...params, length: 60, width: 60, depth: 100 });
    expect(square.overallSize).toMatchObject({ width: 252.5, height: 215.5 });
    expect(square.creasePaths[14]).toBe('M67.343 179.157L43 203.5');
    const narrow = generateTuck110430({ ...params, length: 65, width: 47, depth: 300 });
    expect(narrow.creasePaths[14]).toBe('M73.934 376.419L54.5 395.5');
});

it('matches .ai landmarks with a smooth crease circle at default', () => {
    const r = generateTuck110430(params);
    const count = (paths: string | string[]) =>
        (Array.isArray(paths) ? paths.join('') : paths).match(/[LCZ]/g)?.length ?? 0;
    expect(count(r.cutPath)).toBe(100); // 99 segments + Z close, incl. hole + 12 slits
    expect(r.creasePaths).toHaveLength(19); // 18 straight folds + one continuous circle
    const ring = r.creasePaths[18];
    expect(ring.match(/C/g)).toHaveLength(4);
    expect(ring.startsWith('M149.5 15.5C')).toBe(true);
    for (const end of ['176 42C', '149.5 68.5C', '123 42C']) expect(ring).toContain(end);
    expect(ring.endsWith('149.5 15.5')).toBe(true);
    expect(count(r.bleedPath)).toBe(67);
    // exact .ai landmarks
    for (const s of [
        'M16 108.25', '24.539 68.25L95.094 68.25', // dust flap top y68.25
        'L178.5 0', 'C178.5 8.284 185.216 15 193.5 15', // holder r15 corner
        'L283.9 10.75', 'C283.9 5.779 287.929 1.75 292.9 1.75', // tuck r9 corner
        'C371.5 369.551 351.801 389.25 327.5 389.25', // auto-lock curved diagonal
        'C7.163 344.75 0 337.587 0 328.75', // glue radius
        'M149.5 25.5', 'M176 42L166 42', // neck hole + slit
    ]) expect(r.cutPath).toContain(s);
    for (const s of [
        'M105.5 107.75L193.5 107.75', 'M283.5 19.75L371.5 19.75',
        'M99.343 350.407L60.5 389.25', 'M277.343 350.407L238.5 389.25',
        'M283.9 18.25L291.9 18.25',
    ]) expect(r.creasePaths).toContain(s);
    for (const s of ['L13 105.25', '374.5 345.25L', '362.1 -1.25L', 'L102.5 -3'])
        expect(r.bleedPath).toContain(s);
});

it('flap details defaults match Pacdora and changing values changes geometry', async () => {
    const { tuck110430FlapDefaults } = await import('./styles/tuck-110430');
    expect(tuck110430FlapDefaults(89, 89, 237, 0.5)).toMatchObject({
        glue: 16, bottleGT: 10, bottleC: 18, bottleE: 8, bottleCR: 9, bottleCX: 0.4,
        bottleB1: 18, bottleBT4: 50, bottleD1: 23.75, bottleW2: 84, bottleR1: 16.5,
        bottleA: 40, bottleATT: 5, bottleAR: 5, bleed: 3,
    });
    expect(tuck110430FlapDefaults(120, 89, 237, 0.5)).toMatchObject(
        { bottleC: 20, bottleCR: 10, bottleA: 55, bottleAR: 7 });
    expect(tuck110430FlapDefaults(89, 89, 300, 0.5).bottleD1).toBe(30);
    const base = generateTuck110430(params);
    for (const flapSizes of [{ glue: 20 }, { bottleC: 24 }, { bottleR1: 12 },
        { bottleA: 30 }, { bottleBT4: 40 }, { bleed: 5 }]) {
        const r = generateTuck110430({ ...params, flapSizes });
        expect(r.cutPath + r.bleedPath).not.toBe(base.cutPath + base.bleedPath);
    }
});

it('dimension behaviour matches Pacdora L120 / W60 / H150 / H300', async () => {
    const { tuck110430FlapDefaults } = await import('./styles/tuck-110430');
    const cases = [
        [{ length: 120 }, 433.5, 407.5],
        [{ width: 60 }, 313.5, 357.75],
        [{ depth: 150 }, 371.5, 315],
        [{ depth: 300 }, 371.5, 476.5],
        [{}, 371.5, 407.25],
    ] as const;
    for (const [change, w, h] of cases) {
        const r = generateTuck110430({ ...params, ...change });
        expect(r.overallSize.width).toBeCloseTo(w, 2);
        expect(r.overallSize.height).toBeCloseTo(h, 2);
    }
    expect(tuck110430FlapDefaults(120, 89, 237, 0.5)).toMatchObject({ bottleC: 20, bottleA: 55 });
    expect(tuck110430FlapDefaults(89, 60, 237, 0.5)).toMatchObject({ bottleB1: 12, bottleA: 40 });
    expect(tuck110430FlapDefaults(89, 89, 150, 0.5)).toMatchObject({ bottleC: 14.5, bottleD1: 15 });
    expect(tuck110430FlapDefaults(89, 89, 300, 0.5).bottleD1).toBe(30);
});

it('flute bleed matches Pacdora N/F/E .ai segment-for-segment (67)', () => {
    const count = (p: string) => p.match(/[MLCZ]/g)?.length ?? 0;
    const n = generateTuck110430({ ...params, thickness: 1, measuredEditorStock: 'corrugated-n' } as BoxParams);
    expect(count(n.bleedPath)).toBe(67);
    for (const s of ['M15.036 72.878', 'L11 103.75', 'L11 349.75', 'L376 19.97',
        'L375.2 17.47', 'C368.366 -0.883 365.066 -2.25 361.2 -2.25',
        'L204.819 63.75', 'L198 10', 'L183 -5', 'L101 -5', 'L24.998 63.75'])
        expect(n.bleedPath).toContain(s);
    const f = generateTuck110430({ ...params, thickness: 1.2, measuredEditorStock: 'corrugated-f' } as BoxParams);
    expect(count(f.bleedPath)).toBe(67);
    for (const s of ['M15.219 73.078', 'L11 103.95', 'L376 20.363', 'L375 17.264',
        'C368.166 -0.483 364.866 -1.85 361 -1.85', 'L204.819 63.95', 'L182.8 -5'])
        expect(f.bleedPath).toContain(s);
    const e = generateTuck110430({ ...params, thickness: 1.2, measuredEditorStock: 'corrugated-e' } as BoxParams);
    expect(count(e.bleedPath)).toBe(67);
    // E differs from F only in tuck-tick bleed y
    expect(e.bleedPath).toContain('L376 20.312');
    expect(e.bleedPath).toContain('L375 17.412');
    expect(e.bleedPath).not.toBe(f.bleedPath);
    // paper bleed unchanged
    expect(count(generateTuck110430(params).bleedPath)).toBe(68);
});

it('large sizes match Pacdora overall + Details (generic tiers/caps)', async () => {
    const { tuck110430FlapDefaults } = await import('./styles/tuck-110430');
    const cases = [
        [{ length: 189 }, 574.5, 410.75],
        [{ length: 189, width: 189 }, 790.5, 580.75],
        [{ length: 189, width: 189, depth: 137 }, 790.5, 472],
        [{ length: 189, thickness: 1.2, measuredEditorStock: 'corrugated-f' }, 574, 408.65],
        [{ length: 189, width: 189, thickness: 1.2, measuredEditorStock: 'corrugated-f' }, 790, 578.65],
        [{ length: 189, width: 189, depth: 137, thickness: 1.2, measuredEditorStock: 'corrugated-f' }, 790, 469.9],
    ] as const;
    for (const [change, w, h] of cases) {
        const r = generateTuck110430({ ...params, ...change } as BoxParams);
        expect(r.overallSize.width).toBeCloseTo(w, 2);
        expect(r.overallSize.height).toBeCloseTo(h, 2);
        // bleed bounds: overall + bleed (glue side inset handled in path)
        const nums = (r.bleedPath.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
        const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
        if (r.bleed === undefined) throw new Error('Missing bottle bleed');
        expect(Math.min(...ys)).toBeCloseTo(-r.bleed, 2);
        expect(Math.max(...xs)).toBeCloseTo(w + r.bleed, 2);
        expect(Math.max(...ys)).toBeCloseTo(h + r.bleed, 2);
    }
    expect(tuck110430FlapDefaults(189, 89, 237, 0.5)).toMatchObject({
        glue: 19, bottleC: 23.25, bottleCR: 12, bottleA: 90, bottleAR: 11,
        bottleD1: 23.75, bottleW2: 84, bottleB1: 18, bottleBT2: 30, bottleBT4: 50 });
    expect(tuck110430FlapDefaults(189, 189, 237, 0.5)).toMatchObject({
        glue: 35, bottleB1: 38, bottleW2: 184, bottleBT2: 30, bottleBT4: 50 });
    expect(tuck110430FlapDefaults(189, 189, 137, 0.5)).toMatchObject({
        bottleC: 14.5, bottleCR: 7, bottleD1: 15 });
    expect(tuck110430FlapDefaults(189, 89, 237, 1.2)).toMatchObject({
        bottleC: 22.55, bottleCR: 11 });
    expect(tuck110430FlapDefaults(189, 189, 137, 1.2)).toMatchObject({
        bottleC: 13.8, bottleCR: 7 });
});

// Pacdora sweep 2026-12-28 (fixture reference/tuck-110430-sweep-2026-12-28.json):
// overall + bleed exact all rows. Cut/crease improved by panel rotation +
// fixed landmarks (max cut err 38.0 at 60x60, max crease err 37.0) — not asserted.
it('sweep 2026-12-28 overall/bleed exact (W<=L clamp, custom thickness)', () => {
    const rows = [
        [60, 89, 237, 0.5, 'white-350g', 252.5, 357.75, 3],
        [150, 89, 237, 0.5, 'white-350g', 493.5, 407.5, 3],
        [240, 89, 237, 0.5, 'white-350g', 682.5, 414, 3],
        [89, 89, 360, 0.5, 'white-350g', 371.5, 542.5, 3],
        [69.5, 47, 83, 0.5, 'white-350g', 245.5, 176.5, 3],
        [89, 89, 237, 0.3, 'white-custom', 371.5, 407.25, 3],
        [89, 89, 237, 0.8, 'corrugated-custom', 371, 407.25, 5],
        [189, 89, 237, 0.3, 'white-custom', 574.5, 411.35, 3],
        [189, 89, 237, 0.8, 'kraft-custom', 574, 409.85, 3],
        [189, 89, 237, 0.8, 'corrugated-custom', 574, 409.85, 5],
        [189, 89, 237, 1, 'corrugated-n', 574, 409.25, 5],
        [189, 89, 237, 1.1, 'corrugated-custom', 574, 408.95, 5],
    ] as const;
    for (const [length, width, depth, thickness, stock, w, h, bleed] of rows) {
        const r = generateTuck110430({ ...params, length, width, depth, thickness,
            measuredEditorStock: stock } as BoxParams);
        expect(r.overallSize.width).toBeCloseTo(w, 2);
        expect(r.overallSize.height).toBeCloseTo(h, 2);
        expect(r.bleed).toBe(bleed);
    }
    // Saved bleed override must not pin custom white/kraft to 5.
    const pinned = generateTuck110430({ ...params, thickness: 0.8,
        measuredEditorStock: 'kraft-custom', flapSizes: { bleed: 5 } } as BoxParams);
    expect(pinned.bleed).toBe(3);
    expect(pinned.overallSize).toMatchObject({ width: 371, height: 407.25 });
    // Standard (unedited) flap sizes saved at default must not pin overall:
    // custom white/kraft thickness still moves it at 189x89.
    for (const stock of ['white-custom', 'kraft-custom'] as const) {
        const flapSizes = { standard: true, bottleC: 18, bottleD1: 23.75, bleed: 5 };
        const thin = generateTuck110430({ ...params, length: 189, thickness: 0.2,
            measuredEditorStock: stock, flapSizes } as unknown as BoxParams);
        const thick = generateTuck110430({ ...params, length: 189, thickness: 0.8,
            measuredEditorStock: stock, flapSizes } as unknown as BoxParams);
        expect(thin.overallSize).toMatchObject({ width: 574.5, height: 411.65 });
        expect(thick.overallSize).toMatchObject({ width: 574, height: 409.85 });
    }
});

// Panel widths always [L,W,L,W]; square dust/holder/dust/tuck, rectangular
// Rectangular top flaps rotate independently of the bottom lock.
it('panel order rotates square vs rectangular', () => {
    const sq = generateTuck110430({ ...params } as BoxParams);
    expect(sq.panels.map((p) => p.id)).toContain('dust-1');
    expect(sq.panels.find((p) => p.id === 'holder')?.parentId).toBe('wall-2');
    expect(sq.panels.find((p) => p.id === 'tuck')?.parentId).toBe('wall-4');
    for (const [length, width] of [[89, 50], [240, 89]] as const) {
        const r = generateTuck110430({ ...params, length, width } as BoxParams);
        expect(r.panels.find((p) => p.id === 'tuck')?.parentId).toBe('wall-1');
        expect(r.panels.find((p) => p.id === 'holder')?.parentId).toBe('wall-3');
        expect(r.panels.map((p) => p.id)).toContain('dust-2');
        expect(r.panels.map((p) => p.id)).toContain('dust-4');
        expect(r.panels.map((p) => p.id)).toContain('bottom-major-1');
        expect(r.panels.map((p) => p.id)).toContain('bottom-major-3');
        const wallW = [1, 2, 3, 4].map((i) => {
            const p = r.panels.find((q) => q.id === `wall-${i}`)!.polygon;
            return Math.max(...p.map((q) => q.x)) - Math.min(...p.map((q) => q.x));
        });
        expect(wallW[0]).toBeCloseTo(length, 2);
        expect(wallW[1]).toBeCloseTo(width, 2);
        expect(wallW[2]).toBeCloseTo(length, 2);
        expect(wallW[3]).toBeCloseTo(width - 0.5, 2); // last-panel deduction
    }
    // Endpoints measured in the live 189 × 89 × 237 reference on 0.8 mm kraft.
    const r = generateTuck110430({ ...params, length: 189, thickness: .8, measuredEditorStock: 'kraft-custom' } as BoxParams);
    expect(r.creasePaths[14]).toMatch(/L163\.5 391\.85$/);
    expect(r.creasePaths[15]).toMatch(/L441\.5 391\.85$/);
});

// Pacdora 110430, 2026-12-28, baseline 9227934, standard flaps, manufacture mm.
// https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-bottled-dieline-110430
// Menu caliper, rendered wall arc, Info design width. The tuck fold uses raw caliper.
it.each([
    ['white-210g', .27, .25, 236.5], ['white-250g', .35, .35, 236.5],
    ['white-300g', .42, .4, 236.5], ['white-350g', .5, .5, 236.5],
    ['white-400g', .55, .55, 236.5], ['kraft-190g', .26, .25, 236.5],
    ['kraft-250g', .33, .35, 236.5], ['kraft-350g', .46, .45, 236.5],
    ['art-200g', .2, .2, 236.5], ['art-350g', .32, .3, 236.5],
    ['corrugated-custom', .8, .8, 236], ['corrugated-f', 1.2, 1.2, 236],
    ['corrugated-e', 1.2, 1.2, 236],
] as const)('checks narrow bottle stock %s at %f mm', (stock, thickness, allowance, width) => {
    const r = generateTuck110430({ ...params, length: 65, width: 47, depth: 300,
        thickness, measuredEditorStock: stock } as BoxParams);
    expect(r.overallSize).toMatchObject({ width, height: 405 });
    expect(r.panels[0].polygon[0].y).toBeCloseTo(72 + allowance, 3);
    expect(r.creasePaths[13]).toContain('M' + (13 + allowance) + ' ' + (25 + 2 * thickness));
});

// User-supplied Pacdora 110430 screenshots, 200 g art paper, manufacture mm.
// The screenshot widths refer to 0.2 mm. At 0.7 mm use the 1 mm deduction
// measured in the 2026-12-29 custom stock sweep from 0.6 mm onward.
it.each([
    [89, 237, 574.5, 411.65, 410.15],
    [189, 237, 790.5, 581.65, 580.15],
    [89, 137, 574.5, 302.9, 301.4],
])('compares bottle sheet sizes at 189 × %i × %i', (width, depth, sheetWidth, artHeight, thickerHeight) => {
    for (const [measuredEditorStock, thickness, height] of [
        ['art-200g', 0.2, artHeight],
        ['white-custom', 0.2, artHeight],
        ['white-custom', 0.7, thickerHeight],
    ] as const) {
        const r = generateTuck110430({ ...params, length: 189, width, depth, thickness, measuredEditorStock });
        expect(r.overallSize).toMatchObject({ width: thickness >= .6 ? sheetWidth - .5 : sheetWidth, height });
    }
});
