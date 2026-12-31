import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline, newBoxParams } from './index';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { boxStock } from '../three/boxStock';
import { greyboardsFor, materialGroupsFor, thicknessRange } from '../three/materials';

/**
 * Group D parity audit (2026-12-27): 150083 / 150040 / 112060 / 360210 /
 * 181220, every material category at custom thickness min/default/max,
 * against the known live Pacdora values. Fixes pinned here:
 * - 150040 multiwall grades were hidden ('none') although the verified
 *   2026-12-24 sweep has them shown greyed.
 * - 150040 custom stocks had no start caliper, so picking one from the
 *   E-flute default clamped white-custom to its 0.8 top and art-custom
 *   to its 0.5 top instead of the category defaults (0.5 / 0.2 / 1.5).
 */
const F = (style: BoxParams['style'], l: number, w: number, d: number, t: number, extra: Partial<BoxParams> = {}): BoxParams =>
    ({ style, length: l, width: w, depth: d, thickness: t, unit: 'mm', construction: 'folding', ...extra });
const fresh = (slug: string, seed: BoxParams) =>
    newBoxParams(catalogueMeasurement(JSON.parse(JSON.stringify(seed)), slug)?.params ?? seed);
const at = (params: BoxParams, stock: string, thickness: number) =>
    generateDieline({ ...drawingForMaterial(params, stock), thickness });
const overall = (params: BoxParams, stock: string, thickness: number) => {
    const s = at(params, stock, thickness);
    return { width: Math.round(s.overallSize.width * 100) / 100, height: Math.round(s.overallSize.height * 100) / 100, bleed: s.bleed };
};
const enabled = (params: BoxParams, group: string) =>
    materialGroupsFor(params).find((g) => g.group === group)?.items.filter((i) => !i.disabled).map((i) => i.value) ?? [];
const greyed = (params: BoxParams, group: string) =>
    materialGroupsFor(params).find((g) => g.group === group)?.items.filter((i) => i.disabled).map((i) => i.value) ?? [];

describe('group D audit 2026-12-27', () => {
    it('150083: art t0.2/t0.5 live overall, corrugated only N/F + custom on', { timeout: 120_000 }, () => {
        const box = fresh('flip-top-rectangle-150083', F('flip-top-rectangle-150083', 150, 150, 80, .5));
        expect(overall(box, 'art-custom', .2)).toEqual({ width: 310, height: 487, bleed: 3 });
        expect(overall(box, 'art-custom', .5)).toEqual({ width: 310, height: 487.5, bleed: 3 });
        expect(enabled(box, 'Corrugated Board')).toEqual(['corrugated-n', 'corrugated-f', 'corrugated-custom']);
        expect(greyed(box, 'Corrugated Board')).toContain('corrugated-e');
        expect(thicknessRange(box, 'corrugated-n')).toEqual({ min: .8, max: 1, fixed: false });
        expect(thicknessRange(box, 'corrugated-f')).toEqual({ min: 1, max: 1.2, fixed: false });
        expect(thicknessRange(box, 'white-custom')).toEqual({ min: .2, max: .8, fixed: false });
        expect(thicknessRange(box, 'art-custom')).toEqual({ min: .2, max: .5, fixed: false });
        // Geometry regenerates with thickness even where overall caps at 488.
        expect(at(box, 'corrugated-n', .8).cutPath).not.toBe(at(box, 'corrugated-f', 1.2).cutPath);
        expect(overall(box, 'corrugated-f', 1.2)).toEqual({ width: 310, height: 488, bleed: 5 });
    });

    it('150040: E-flute live overall at t1.1/t2, multiwall greyed, custom starts', { timeout: 120_000 }, () => {
        const box = fresh('fefco-0421-tray-hinged-lid', F('fefco-0421', 310, 203.5, 62, 1.5, { construction: 'corrugated' }));
        expect(overall(box, 'corrugated-e', 1.1)).toEqual({ width: 589.8, height: 563.4, bleed: 5 });
        expect(overall(box, 'corrugated-e', 1.5)).toEqual({ width: 588.5, height: 564, bleed: 5 });
        expect(overall(box, 'corrugated-e', 2)).toEqual({ width: 587, height: 566, bleed: 5 });
        expect(enabled(box, 'Corrugated Board')).toEqual([
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
            'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom',
        ]);
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa']) {
            expect(boxStock(box, slug), slug).toBe('greyed');
        }
        expect(greyed(box, 'Corrugated Board')).toEqual(expect.arrayContaining(['corrugated-bb', 'corrugated-aa']));
        expect(catalogueCaliper(box, 'white-custom')).toBe(.5);
        expect(catalogueCaliper(box, 'kraft-custom')).toBe(.5);
        expect(catalogueCaliper(box, 'art-custom')).toBe(.2);
        expect(catalogueCaliper(box, 'corrugated-custom')).toBe(1.5);
        // Paper bleed 3 by stock even though construction stays corrugated.
        expect(overall(box, 'white-custom', .5).bleed).toBe(3);
        expect(thicknessRange(box, 'corrugated-custom')).toEqual({ min: .8, max: 5, fixed: false });
    });

    it('112060: overall fixed 495.5x321 on paper/art (495 from 0.6 mm), 495x321 corrugated N/F/E/B', { timeout: 120_000 }, () => {
        const box = fresh('christmas-heart-112060', F('christmas-heart-112060', 120, 120, 120, .5));
        for (const [stock, t] of [['art-custom', .2], ['art-custom', .5], ['white-custom', .2], ['white-custom', .8], ['kraft-custom', .5]] as const) {
            // Pacdora takes 1 mm off the last panel from 0.6 mm board on, not 0.5 (read at 0.6, 0.7 and 0.8: knife-112060).
            expect(overall(box, stock, t), `${stock} t${t}`).toEqual({ width: t < 0.6 ? 495.5 : 495, height: 321, bleed: 3 });
        }
        expect(enabled(box, 'Corrugated Board')).toEqual([
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom',
        ]);
        expect(greyed(box, 'Corrugated Board')).toContain('corrugated-c');
        for (const [stock, t] of [['corrugated-n', .8], ['corrugated-f', 1.2], ['corrugated-e', 1.5], ['corrugated-b', 3]] as const) {
            expect(overall(box, stock, t), `${stock} t${t}`).toEqual({ width: 495, height: 321, bleed: 5 });
        }
        // Cut geometry still regenerates with thickness under the fixed overall.
        expect(at(box, 'white-custom', .2).cutPath).not.toBe(at(box, 'white-custom', .8).cutPath);
        expect(thicknessRange(box, 'corrugated-custom')).toEqual({ min: .8, max: 3, fixed: false });
    });

    it('360210: rigid board range 0.5-4, greyboard grades, sheet regenerates', { timeout: 120_000 }, () => {
        const box = fresh('long-sleeve-drawer-gift-box', F('long-sleeve-drawer', 304, 84, 84, 2, { construction: 'rigid' }));
        expect(thicknessRange(box, 'wrap-paper')).toEqual({ min: .5, max: 4, fixed: false });
        expect(greyboardsFor(box).map((g) => g.thicknessMm)).toEqual([.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]);
        const sheetAt = (t: number) => generateDieline({ ...box, thickness: t, rigid: { ...(box.rigid ?? {}), boardThickness: t } });
        const sizes = [.5, 2, 4].map((t) => sheetAt(t).overallSize);
        expect(sizes[0].width).toBeLessThan(sizes[1].width);
        expect(sizes[1].width).toBeLessThan(sizes[2].width);
        expect(sizes[0].height).toBeLessThan(sizes[2].height);
        expect(sheetAt(.5).cutPath).not.toBe(sheetAt(4).cutPath);
        expect(sheetAt(2).bleed).toBe(3);
    });

    it('181220: art t0.2/t0.5 live overall, corrugated only N/F + custom on', { timeout: 120_000 }, () => {
        const box = fresh('variable-quantity-polygonal-box-with-lid', F('polygonal-lid-181220', 60, 60, 180, .5));
        expect(overall(box, 'art-custom', .2)).toEqual({ width: 457.24, height: 516.12, bleed: 3 });
        expect(overall(box, 'art-custom', .5)).toEqual({ width: 465.96, height: 518.8, bleed: 3 });
        expect(enabled(box, 'Corrugated Board')).toEqual(['corrugated-n', 'corrugated-f', 'corrugated-custom']);
        expect(greyed(box, 'Corrugated Board')).toContain('corrugated-e');
        expect(thicknessRange(box, 'corrugated-n')).toEqual({ min: .8, max: 1, fixed: false });
        expect(thicknessRange(box, 'corrugated-custom')).toEqual({ min: .8, max: 1, fixed: false });
        expect(overall(box, 'corrugated-n', 1)).toEqual({ width: 479.99, height: 523.27, bleed: 5 });
    });
});
