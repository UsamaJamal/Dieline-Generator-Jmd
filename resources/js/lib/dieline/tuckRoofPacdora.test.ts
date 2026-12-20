import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { bounds, generateDieline } from './index';

// Tuck End Box Variations — Roof-type (Pacdora 110890), default size 120.6 x 60.6 x 160.6 mm.
// Measured on Pacdora with "Custom corrugated board". Unlike the Lid, the roof's two slanted roof
// panels get TALLER as the board thickens, so the overall sheet height grows ~2 mm per mm of board
// while the body depth and the wall creases stay fixed. Linear across the whole 0.5–3 mm range:
// H = 295.66 + 2t. See docs/pacdora-reverse-engineering/tuck-roof-type-110890.md.
const roof = (thickness: number): BoxParams => ({
    style: 'tuck-roof-type', length: 120.6, width: 60.6, depth: 160.6,
    thickness, unit: 'mm', construction: 'folding',
});

const calipers = [0.5, 0.8, 1.2, 1.5, 2.0, 2.5, 3.0];
const out = Object.fromEntries(calipers.map((t) => [t, generateDieline(roof(t))]));
const extent = (t: number) => bounds(out[t].panels.map((p) => p.polygon));

describe('tuck end box variations — roof-type (Pacdora 110890)', () => {
    // [thickness, Pacdora overall height mm]. Width is a flat 377.4 on corrugated / 377.9 on the
    // 0.5 mm paperboard baseline; we keep the 377.9 net and only track the thickness-driven height.
    const pacdora: Array<[number, number]> = [
        [0.5, 296.66],
        [0.8, 297.26],
        [1.2, 298.06],
        [1.5, 298.66],
        [2.0, 299.66],
        [2.5, 300.66],
        [3.0, 301.66],
    ];

    it.each(pacdora)('matches Pacdora overall height at t=%smm', (t, height) => {
        expect(extent(t).height).toBeCloseTo(height, 1); // measured match is 0.00 mm at every caliper
    });

    it('keeps the default 0.5 mm net unchanged', () => {
        const b = extent(0.5);
        expect(b.width).toBeCloseTo(377.9, 1);
        expect(b.height).toBeCloseTo(296.66, 1);
    });

    it('grows the roof panels as the board thickens (reacts to thickness)', () => {
        expect(extent(3.0).height).toBeGreaterThan(extent(0.5).height + 4);
        expect(extent(3.0).width).toBeCloseTo(extent(0.5).width, 1); // walls stay fixed
    });

    it('redraws the cut path when thickness changes', () => {
        expect(out[3.0].cutPath).not.toBe(out[0.5].cutPath);
    });
});
