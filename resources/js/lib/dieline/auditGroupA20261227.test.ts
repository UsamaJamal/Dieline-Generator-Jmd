import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline, newBoxParams } from './index';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { materialGroupsFor, thicknessRange } from '../three/materials';

/**
 * Group A parity audit 2026-12-27 (181600/110080/157080/110090/163020),
 * local sweep at catalogue defaults; full table in
 * ~/workspace/proactivity/audit-2026-12-27-groupA.md. Every enabled stock
 * was generated at custom-thickness min/default/max: no NaN/0 overall,
 * bleed paper 3 / corrugated 5 (181600 bleed 5 on every material and its
 * geometry is thickness-invariant, as on Pacdora), greyed stocks stay
 * disabled in the picker. Live Pacdora values at these exact custom
 * calipers remain unverified (parent checks live separately).
 */
const F = (style: BoxParams['style'], l: number, w: number, d: number): BoxParams =>
    ({ style, length: l, width: w, depth: d, thickness: .5, unit: 'mm', construction: 'folding' });

const MULTI = ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa',
    'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa'];

// [id, slug, seed, default overall, greyed, editable ranges {stock: [min, max]}]
const BOXES: [string, string, BoxParams, [number, number], string[], Record<string, [number, number]>][] = [
    ['181600', 'tree-shaped-holiday-box', F('tree-holiday', 180, 200, 60), [715.24, 628],
        ['kraft-120g', 'art-200g', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', ...MULTI],
        { 'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5], 'corrugated-n': [.8, .8], 'corrugated-custom': [.8, .8] }],
    ['110080', 'tuck-round-lock', F('tuck-round-lock', 230, 10, 310), [488, 469.25],
        ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a', ...MULTI],
        { 'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5], 'corrugated-n': [.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.1, 2], 'corrugated-b': [2.5, 3], 'corrugated-custom': [.8, 3] }],
    ['157080', 'packaging-renovate-box', F('flip-top-renovate', 150, 60, 60), [385, 399.35],
        ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a', ...MULTI],
        { 'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5], 'corrugated-n': [.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.1, 2], 'corrugated-b': [2.5, 3], 'corrugated-custom': [.8, 3] }],
    ['110090', 'tuck-lid-110090', F('tuck-lid-110090', 164, 164, 270), [680.5, 529],
        ['kraft-120g', 'corrugated-a', ...MULTI],
        { 'white-custom': [.2, .8], 'kraft-custom': [.2, .8], 'art-custom': [.2, .5], 'corrugated-n': [.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.1, 2], 'corrugated-b': [2.5, 3], 'corrugated-c': [3.5, 4], 'corrugated-be': [4, 4], 'corrugated-custom': [.8, 4] }],
    ['163020', 'boxes-with-lid-flower-types', F('flower-lid-base', 100.6, 100.6, 100.6), [818.8, 497],
        ['white-400g', 'corrugated-custom', 'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', ...MULTI],
        { 'white-custom': [.1, .5], 'kraft-custom': [.1, .5], 'art-custom': [.1, .5] }],
];

describe('group A audit 2026-12-27', () => {
    it.each(BOXES)('%s greyed list, ranges, bleed, finite regen at min/max', (id, slug, seed, overall, greyed, ranges) => {
        const params = newBoxParams(catalogueMeasurement(JSON.parse(JSON.stringify(seed)), slug)?.params ?? seed);
        const items = materialGroupsFor(params).flatMap((g) => g.items);
        expect(items.filter((i) => i.disabled).map((i) => i.value).sort(), `${id} greyed`).toEqual([...greyed].sort());
        for (const stock of greyed) expect(items.find((i) => i.value === stock)?.disabled, `${id} ${stock}`).toBe(true);

        const at = (stock: string, t: number) => generateDieline(drawingForMaterial({ ...params, thickness: t }, stock));
        const def = at('white-350g', .5);
        expect([Math.round(def.overallSize.width * 100) / 100, Math.round(def.overallSize.height * 100) / 100], `${id} default overall`).toEqual(overall);

        for (const [stock, [min, max]] of Object.entries(ranges)) {
            expect(thicknessRange(params, stock), `${id} ${stock} range`).toMatchObject({ min, max });
            const lo = at(stock, min);
            const hi = at(stock, max);
            for (const [t, s] of [[min, lo], [max, hi]] as const) {
                expect(s.overallSize.width, `${id} ${stock} t=${t} width`).toBeGreaterThan(0);
                expect(s.overallSize.height, `${id} ${stock} t=${t} height`).toBeGreaterThan(0);
                expect(s.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y))), `${id} ${stock} t=${t} finite`).toBe(true);
                expect(s.cutPath, `${id} ${stock} t=${t} cut`).not.toContain('NaN');
                expect(s.bleed, `${id} ${stock} t=${t} bleed`).toBe(id === '181600' || stock.startsWith('corrugated-') ? 5 : 3);
            }
            const geom = (s: typeof lo) => `${s.cutPath}|${s.creasePaths.join('|')}`;
            if (id === '181600') {
                // Pacdora: 181600 geometry does not move with thickness/material.
                expect(geom(hi), `${id} ${stock} geometry invariant`).toBe(geom(lo));
                expect(hi.overallSize).toEqual(lo.overallSize);
            } else if (min < max) {
                expect(geom(hi), `${id} ${stock} regenerates`).not.toBe(geom(lo));
            }
        }
    }, 300_000);
});
