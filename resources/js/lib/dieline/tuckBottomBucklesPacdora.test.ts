import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { bounds, generateDieline } from './index';

// Tuck End Box Variations — Bottom Buckles (Pacdora 111070), default 200.6 x 120.6 x 250.3 mm.
// Measured on Pacdora with Custom corrugated board: the overall extent is thickness-INVARIANT across
// 0.8–3.0 mm (only the 0.5 mm paperboard→corrugated width step differs). The static generator output
// is therefore already correct for the extent; this test locks that in so a future gift-tuck change
// does not accidentally make this variation react to thickness.
// See docs/pacdora-reverse-engineering/tuck-bottom-variations-111070-111080-110810.md.
const box = (thickness: number): BoxParams => ({
    style: 'tuck-bottom-buckles', length: 200.6, width: 120.6, depth: 250.3,
    thickness, unit: 'mm', construction: 'folding',
});

const calipers = [0.5, 0.8, 1.5, 3.0];
const out = Object.fromEntries(calipers.map((t) => [t, generateDieline(box(t))]));
const extent = (t: number) => bounds(out[t].panels.map((p) => p.polygon));

describe('tuck end box variations — bottom buckles (Pacdora 111070)', () => {
    it('matches the Pacdora default extent', () => {
        expect(extent(0.5).width).toBeCloseTo(666.9, 1);
        expect(extent(0.5).height).toBeCloseTo(434.6, 1);
    });

    it('keeps the overall extent invariant with thickness (as Pacdora does)', () => {
        for (const t of calipers) {
            expect(extent(t).width).toBeCloseTo(666.9, 1);
            expect(extent(t).height).toBeCloseTo(434.6, 1);
        }
    });
});
