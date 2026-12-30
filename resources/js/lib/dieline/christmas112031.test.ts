import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import {
    generateChristmas112031, christmas112031Glue,
    christmas112031FlapDepth, christmas112031TopDepth,
    christmas112031BottomDepth, christmas112031WidthDeduction,
    christmas112031SelectableStocks, christmas112031GreyedStocks,
    christmas112031HasFlapDetails,
} from './styles/christmas-112031';
// In the project this file lives beside the other style tests and the
// import above becomes './styles/christmas-112031' (see README.md).

// Pacdora 112031: 80x80x120, 350g white t0.5, overall 335.5x280,
// inner 79.4, outer 80.4. DXF 2026-12-29 (cuts/folds/bleeds layers):
// glue 16, panels 80/80/80/79.5, heart top depth 100, bottom depth
// 60, cut length 2417.9303 (browser read 2415.96), crease 1271.4
// in 18 folds, bleed bounds 13..338.5 x -3..283 (glue excluded).
// Sweep (W=L square): L60 252.5x241, L100 415.5x317, H80 335.5x240,
// H160 335.5x320, t>=0.6 width 335 (deduction 1.0 vs 0.5 at t0.5).
const params = {
    style: 'tuck-auto-lock-bottom', construction: 'folding',
    length: 80, width: 80, depth: 120, thickness: 0.5, unit: 'mm',
    measuredEditorStock: 'white-350g',
} as unknown as BoxParams;

const pathLength = (d: string) => {
    const toks = [...d.matchAll(/([MLCAZ])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi)]
        .map((m) => m[1] ? m[1].toUpperCase() : parseFloat(m[2]));
    let i = 0, cur: number[] | null = null, start: number[] | null = null, len = 0;
    const dist = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (i < toks.length) {
        const cmd = toks[i++];
        if (cmd === 'M') { cur = [toks[i++] as number, toks[i++] as number]; start = cur; }
        else if (cmd === 'L') { const p = [toks[i++] as number, toks[i++] as number]; len += dist(cur!, p); cur = p; }
        else if (cmd === 'A') {
            const r = toks[i++] as number; i += 2;
            const large = toks[i++] as number; i++;
            const p = [toks[i++] as number, toks[i++] as number];
            let th = 2 * Math.asin(Math.min(dist(cur!, p) / (2 * r), 1));
            if (large) th = 2 * Math.PI - th;
            len += r * th; cur = p;
        } else if (cmd === 'Z') { len += dist(cur!, start!); cur = start; }
    }
    return len;
};

it('matches Pacdora default overall / glue / inner / outer exactly', () => {
    const r = generateChristmas112031(params);
    expect(r.overallSize.width).toBeCloseTo(335.5, 2);
    expect(r.overallSize.height).toBeCloseTo(280, 2);
    expect(christmas112031Glue(80, 80)).toBe(16);
    expect(r.sizes?.inner.length).toBeCloseTo(79.4, 5);
    expect(r.sizes?.outer.length).toBeCloseTo(80.4, 5);
    expect(r.bleed).toBe(3);
    expect(r.panels.map((p) => p.id)).toEqual(expect.arrayContaining(
        ['wall-1', 'wall-2', 'wall-3', 'wall-4', 'glue', 'heart-1', 'button-1']));
});

it('cut/crease lengths match the DXF segment sums at default', () => {
    const r = generateChristmas112031(params);
    expect(Math.abs(pathLength(r.cutPath) - 2417.9303)).toBeLessThan(0.01);
    const crease = r.creasePaths.reduce((s, p) => s + pathLength(p), 0);
    expect(Math.abs(crease - 1271.4)).toBeLessThan(0.001);
    expect(r.creasePaths).toHaveLength(18);
    // Bleed bounds exact (glue excluded); length within 5 of the
    // DXF spline offset 1490.1064 (ours is a polygon offset).
    const nums = (r.bleedPath.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)])
        .toEqual([13, 338.5, -3, 283]);
    expect(Math.abs(pathLength(r.bleedPath) - 1490.1064)).toBeLessThan(5);
});

it('materials: white/kraft/art + N/F/E/custom on, B/C/BE/A+double greyed, no flap details', () => {
    for (const s of ['white-350g', 'white-custom', 'kraft-custom', 'art-custom',
        'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom'])
        expect(christmas112031SelectableStocks).toContain(s);
    for (const s of ['corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a',
        'corrugated-bb', 'corrugated-bc', 'corrugated-ab'])
        expect(christmas112031GreyedStocks).toContain(s);
    expect(christmas112031HasFlapDetails).toBe(false);
});

it('sweep overall exact: W=L square, L60/L100/H80/H160', () => {
    for (const [L, H, w, h] of [
        [60, 120, 252.5, 241], [100, 120, 415.5, 317],
        [80, 80, 335.5, 240], [80, 160, 335.5, 320],
    ] as const) {
        const r = generateChristmas112031({ ...params, length: L, width: L, depth: H });
        expect(r.overallSize).toEqual({ width: w, height: h });
    }
    // W = L enforced: a non-square width input draws the square box.
    expect(generateChristmas112031({ ...params, width: 50 }).overallSize)
        .toEqual({ width: 335.5, height: 280 });
    // Glue from sweep widths + DXF; flap-depth totals measured,
    // top:bottom 5:3 split from the default DXF (see header).
    expect(christmas112031Glue(60, 60)).toBe(13);
    expect(christmas112031Glue(100, 100)).toBe(16);
    expect(christmas112031TopDepth(80)).toBe(100);
    expect(christmas112031BottomDepth(80)).toBe(60);
    expect(2 * christmas112031FlapDepth(60)).toBe(121);
    expect(2 * christmas112031FlapDepth(80)).toBe(160);
    expect(2 * christmas112031FlapDepth(100)).toBe(197);
});

it('t >= 0.6 overall width 335 (335.5 at t0.5), bleed 3 paper / 5 corrugated', () => {
    expect(christmas112031WidthDeduction(0.5)).toBe(0.5);
    expect(christmas112031WidthDeduction(0.6)).toBe(1);
    for (const [stock, t, bleed, width] of [
        ['white-custom', 0.3, 3, 335.5], ['white-custom', 0.6, 3, 335],
        ['kraft-custom', 0.8, 3, 335], ['art-custom', 0.2, 3, 335.5],
        ['corrugated-n', 1, 5, 335], ['corrugated-f', 1.2, 5, 335],
        ['corrugated-e', 1.5, 5, 335], ['corrugated-custom', 0.8, 5, 335],
    ] as const) {
        const r = generateChristmas112031({ ...params, thickness: t, measuredEditorStock: stock } as BoxParams);
        expect(r.bleed).toBe(bleed);
        expect(r.overallSize.width).toBe(width);
    }
    const base = generateChristmas112031(params);
    for (const change of [{ length: 120 }, { depth: 200 }, { thickness: 0.6 }]) {
        const r = generateChristmas112031({ ...params, ...change });
        expect(r.cutPath).not.toBe(base.cutPath);
    }
});
