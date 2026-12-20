import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds } from './geometry';
import { generateDieline } from './index';

/**
 * Pacdora's "window box" 100242 is actually the Double Tray 100010: a plain tuck TOP with a
 * crash / auto-lock BOTTOM (two opposite walls carry a deep hooked lock panel, the other two a
 * shallow trapezoid). Measured on Pacdora at 120.6 × 120.6 × 301.1 mm, 0.5 mm board:
 *   overall cut 497.9 × 537.5; body 301.1; bottom closure depth 96.3 (537.5 − 441.2); top 140.1.
 *
 * The double-tray bottom is gated behind options.doubleTray so no other reverse-tuck box changes.
 * What this file locks: the gate produces an auto-lock bottom (hooked lock panels) while the top
 * stays a tuck, the body stays D, the bottom closure depth matches Pacdora (~96 mm), and the
 * overall extents are within tolerance. The remaining ~5 mm on overall height is the shared plain
 * top-tuck depth at large W (tracked separately), not the bottom.
 */

const dtray: BoxParams = {
    style: 'reverse-tuck', length: 120.6, width: 120.6, depth: 301.1, unit: 'mm', thickness: 0.5,
    construction: 'folding', options: { window: true, doubleTray: true } as never,
};
const plain: BoxParams = {
    style: 'reverse-tuck', length: 120.6, width: 120.6, depth: 301.1, unit: 'mm', thickness: 0.5,
    construction: 'folding', options: { window: true } as never,
};

describe('double-tray bottom (Pacdora 100242 / 100010)', () => {
    const d = generateDieline(dtray);
    const ids = d.panels.map((p) => p.id);

    it('uses an auto-lock (crash-lock) bottom, not a tuck bottom', () => {
        expect(ids).toContain('bottom-back');
        expect(ids).toContain('bottom-front');
        expect(ids.some((i) => i.includes('hook'))).toBe(true);
        expect(ids).not.toContain('bottom-tuck');
    });

    it('keeps a plain tuck top and body = D', () => {
        expect(ids).toContain('top-tuck');
        expect(ids).toContain('top-lid');
        const back = d.panels.find((p) => p.id === 'back')!;
        expect(bounds([back.polygon]).height).toBeCloseTo(301.1, 1); // body = D
    });

    it('bottom closure depth matches Pacdora (~96 mm)', () => {
        const body = d.panels.find((p) => p.id === 'back')!;
        const bodyBottom = bounds([body.polygon]).maxY;
        const sheetBottom = bounds(d.panels.map((p) => p.polygon)).maxY;
        expect(sheetBottom - bodyBottom).toBeGreaterThan(90);
        expect(sheetBottom - bodyBottom).toBeLessThan(100);
    });

    it('overall width within 1 mm of Pacdora 497.9', () => {
        expect(d.overallSize.width).toBeGreaterThan(496.9);
        expect(d.overallSize.width).toBeLessThan(498.9);
    });

    it('is gated: without doubleTray the box keeps its tuck bottom', () => {
        const ids2 = generateDieline(plain).panels.map((p) => p.id);
        expect(ids2).toContain('bottom-tuck');
        expect(ids2).not.toContain('bottom-back');
    });
});
