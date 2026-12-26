import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline, newBoxParams } from './index';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';

/**
 * Custom-thickness audit fixes (2026-12-26, local evidence only):
 * - 106010 at the white-custom minimum (t = 0.2, and every t < 0.3) gave
 *   NaN dust-flap panels and a 0 x 0 overall size: pacdoraTuckBoard's dust
 *   relief radius is 0 there and autoLockDustFlap took asin(0 / 0).
 * - 157080 / 150083 / 151240 bled 5 mm on white-custom at its 0.8 mm top
 *   because bleed was guessed from thickness; paper bleeds 3, corrugated 5.
 * - 150040 bled 5 mm on paper because the construction flag stays
 *   'corrugated' after a paper pick; the selected stock decides bleed.
 * Pacdora values at these exact custom calipers remain unverified live.
 */
const fresh = (slug: string, seed: BoxParams) =>
    newBoxParams(catalogueMeasurement(JSON.parse(JSON.stringify(seed)), slug)?.params ?? seed);
const F = (style: BoxParams['style'], l: number, w: number, d: number, t: number, extra: Partial<BoxParams> = {}): BoxParams =>
    ({ style, length: l, width: w, depth: d, thickness: t, unit: 'mm', construction: 'folding', ...extra });
const at = (params: BoxParams, stock: string, thickness: number) =>
    generateDieline({ ...drawingForMaterial(params, stock), thickness });

describe('custom thickness audit fixes', () => {
    it('106010 stays finite at the white-custom minimum and below 0.3 mm', { timeout: 120_000 }, () => {
        const box = fresh('back-open-auto-lock', F('back-open-auto-lock', 120.6, 60.6, 161.6, .5));
        for (const t of [.2, .26, .27]) {
            const sheet = at(box, 'white-custom', t);
            expect(sheet.overallSize.width, `t=${t}`).toBeGreaterThan(300);
            expect(sheet.overallSize.height, `t=${t}`).toBeGreaterThan(200);
            expect(sheet.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y))), `t=${t}`).toBe(true);
            expect(sheet.cutPath).not.toContain('NaN');
            expect(sheet.bleed).toBe(3);
        }
        // The measured default is untouched.
        expect(at(box, 'white-350g', .5).overallSize).toEqual({ width: 377.9, height: 284.75 });
    });

    it.each([
        ['157080', 'packaging-renovate-box', F('flip-top-renovate', 150, 60, 60, .5)],
        ['150083', 'flip-top-rectangle-150083', F('flip-top-rectangle-150083', 150, 150, 80, .5)],
        ['151240', 'four-sided-corner-flip-top-box', F('four-sided-corner-flip-top', 120, 120, 120, .5)],
    ])('%s bleeds 3 on white-custom at 0.8 mm and 5 on corrugated', (_id, slug, seed) => {
        const box = fresh(slug, seed);
        expect(at(box, 'white-custom', .8).bleed).toBe(3);
        expect(at(box, 'white-custom', .5).bleed).toBe(3);
        expect(at(box, 'corrugated-n', .8).bleed).toBe(5);
    });

    // Live Pacdora white-custom overall sizes (2026-12-26) at the
    // custom minimum t=0.2 and the default t=0.5, catalogue defaults.
    // 106010 needed no geometry change after the NaN fix: its raw
    // 377.9 x 285.204 at t=0.2 already reads 377.9 x 285.2.
    it.each([
        ['112100', 'barbie-favor-box', F('barbie-favor-112100', 150, 93, 350, .5),
            { width: 501.5, height: 568.5 }, { width: 501.5, height: 568.5 }],
        ['156004', 'tuck-end-box-snap-lock', F('tuck-snap-lock', 162.5, 102, 82, .5),
            { width: 366.1, height: 495.7 }, { width: 365.6, height: 495.2 }],
        ['106010', 'back-open-auto-lock', F('back-open-auto-lock', 120.6, 60.6, 161.6, .5),
            { width: 377.9, height: 285.2 }, { width: 377.9, height: 284.75 }],
        ['150083', 'flip-top-rectangle-150083', F('flip-top-rectangle-150083', 150, 150, 80, .5),
            { width: 310, height: 487 }, { width: 310, height: 487.5 }],
        ['181220', 'variable-quantity-polygonal-box-with-lid', F('polygonal-lid-181220', 60, 60, 180, .5),
            { width: 457.24, height: 516.12 }, { width: 465.96, height: 518.8 }],
    ])('%s white-custom overall matches Pacdora live at t=0.2 and t=0.5', (_id, slug, seed, atMin, atDefault) => {
        const box = fresh(slug, seed);
        const round2 = (s: { width: number; height: number }) =>
            ({ width: Math.round(s.width * 100) / 100, height: Math.round(s.height * 100) / 100 });
        expect(round2(at(box, 'white-custom', .2).overallSize)).toEqual(atMin);
        expect(round2(at(box, 'white-custom', .5).overallSize)).toEqual(atDefault);
        expect(at(box, 'white-custom', .2).bleed).toBe(3);
    });

    it.each([
        ['112100', 'barbie-favor-box', F('barbie-favor-112100', 150, 93, 350, .5), 'corrugated-n', 1, { width: 501, height: 568.5 }],
        ['156004', 'tuck-end-box-snap-lock', F('tuck-snap-lock', 162.5, 102, 82, .5), 'corrugated-n', 1, { width: 364.5, height: 494.5 }],
        ['106010', 'back-open-auto-lock', F('back-open-auto-lock', 120.6, 60.6, 161.6, .5), 'corrugated-n', 1, { width: 377.4, height: 284.5 }],
        ['150083', 'flip-top-rectangle-150083', F('flip-top-rectangle-150083', 150, 150, 80, .5), 'corrugated-f', 1.2, { width: 310, height: 488 }],
        ['181220', 'variable-quantity-polygonal-box-with-lid', F('polygonal-lid-181220', 60, 60, 180, .5), 'corrugated-n', 1, { width: 479.99, height: 523.27 }],
    ])('%s flute overall is unchanged by the paper-thickness fix', (_id, slug, seed, stock, t, overall) => {
        const box = fresh(slug, seed);
        const s = at(box, stock, t).overallSize;
        expect({ width: Math.round(s.width * 100) / 100, height: Math.round(s.height * 100) / 100 }).toEqual(overall);
    });

    it('150040 bleeds by stock, not by the stale construction flag', () => {
        const box = fresh('fefco-0421-tray-hinged-lid',
            F('fefco-0421', 310, 203.5, 62, 1.5, { construction: 'corrugated' }));
        expect(at(box, 'white-custom', .5).bleed).toBe(3);
        expect(at(box, 'corrugated-e', 1.5).bleed).toBe(5);
        expect(at(box, 'corrugated-e', 1.5).overallSize).toEqual({ width: 588.5, height: 564 });
    });
});
