import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { bounds, generateDieline } from './index';

// Tuck End Box Variations — Lid (Pacdora 110900), default size 120.6 x 80.6 x 161.1 mm.
// Measured on Pacdora with "Custom corrugated board" (the custom-thickness field clamps to >= 0.8 mm).
// The side/wall creases stay fixed in X across every caliper; only the fold-over top cover shortens,
// so the overall sheet height drops ~1 mm per mm of board above 0.8 mm while the width is unchanged.
// See docs/pacdora-reverse-engineering/tuck-lid-110900.md for the full capture.
const lid = (thickness: number): BoxParams => ({
    style: 'tuck-lid', length: 120.6, width: 80.6, depth: 161.1,
    thickness, unit: 'mm', construction: 'folding',
});

// generateDieline warps a reference template and is ~5 s per call, so build each caliper once.
const calipers = [0.5, 0.8, 1.0, 1.5, 3.0];
const out = Object.fromEntries(calipers.map((t) => [t, generateDieline(lid(t))]));
const extent = (t: number) => bounds(out[t].panels.map((p) => p.polygon));

describe('tuck end box variations — lid (Pacdora 110900)', () => {
    // [thickness, Pacdora overall height mm]. Width is a flat 417.4 on corrugated / 417.9 on the
    // 0.5 mm paperboard baseline; we keep the 417.9 net and only track the thickness-driven height.
    const pacdora: Array<[number, number]> = [
        [0.5, 316.25],
        [0.8, 316.2],
        [1.0, 316.0],
        [1.5, 315.5],
        [3.0, 314.0],
    ];

    it.each(pacdora)('matches Pacdora overall height at t=%smm', (t, height) => {
        expect(extent(t).height).toBeCloseTo(height, 0); // within ~0.5 mm (measured match is < 0.06 mm)
    });

    it('keeps the default 0.5 mm net unchanged', () => {
        const b = extent(0.5);
        expect(b.width).toBeCloseTo(417.9, 1);
        expect(b.height).toBeCloseTo(316.25, 1);
    });

    it('shrinks the cover as the board thickens (reacts to thickness)', () => {
        expect(extent(3.0).height).toBeLessThan(extent(0.5).height - 2);
        expect(extent(3.0).width).toBeCloseTo(extent(0.5).width, 1); // walls stay fixed
    });

    it('redraws the cut path when thickness changes', () => {
        expect(out[3.0].cutPath).not.toBe(out[0.5].cutPath);
    });
});
