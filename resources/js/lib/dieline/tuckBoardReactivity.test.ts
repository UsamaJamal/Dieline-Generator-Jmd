import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';

/**
 * Plain reverse- and straight-tuck boxes (no flapSizes) must follow the board the way Pacdora does.
 *
 * Measured on Pacdora's Tuck End Boxes with Window 100242 (100 × 60 × 140 mm, manufacture mode,
 * Custom corrugated board) by reading its on-screen dieline SVG at 0.5, 0.8, 1, 1.5 and 2 mm board:
 *
 *   t(mm)  overall height(mm)  top crease y(mm)
 *   0.5    537.5               140.1
 *   0.8    537.2               139.8
 *   1.0    537.0               139.6
 *   1.5    536.5               139.1
 *   2.0    536.0               138.6
 *
 * i.e. the overall sheet height drops exactly 1 mm per mm of board from the 0.5 mm sheet. The
 * 2.5–3 mm reads were dropped because Pacdora's SVG lagged the input, but they fit the same line
 * and the earlier 3 mm reference (535.0 = 537.5 − 2.5) sits on it. Our generator's absolute outline
 * differs from Pacdora's (a pre-existing flap-size gap, tracked separately); what this file locks is
 * the board *reactivity*: the height delta, and that 0.5 mm board keeps today's geometry.
 *
 * See docs/pacdora-reverse-engineering/tuck-window-100242.md.
 */

const REF = 0.5; // the 0.5 mm board sheet these boxes were drawn at

const window100242: BoxParams = {
    style: 'reverse-tuck', length: 100, width: 60, depth: 140, unit: 'mm', thickness: REF,
    construction: 'folding', options: { window: true },
};
const straightTuck: BoxParams = {
    style: 'straight-tuck', length: 90, width: 50, depth: 120, unit: 'mm', thickness: REF, construction: 'folding',
};
const plainReverse: BoxParams = {
    style: 'reverse-tuck', length: 80, width: 40, depth: 110, unit: 'mm', thickness: REF, construction: 'folding',
};

const at = (p: BoxParams, t: number) => generateDieline({ ...p, thickness: t }).overallSize;

describe('plain tuck boxes follow the board (Pacdora 100242)', () => {
    it.each([
        ['reverse-tuck window 100242', window100242],
        ['straight-tuck', straightTuck],
        ['plain reverse-tuck', plainReverse],
    ])('%s: overall height drops 1 mm per mm of board, width holds', (_name, box) => {
        const zero = at(box, REF);
        for (const t of [0.8, 1.0, 1.5, 2.0, 3.0]) {
            const got = at(box, t);
            // Pacdora's measured rule: height shrinks exactly (t − 0.5) mm.
            expect(got.height).toBeCloseTo(zero.height - (t - REF), 5);
            // The overall width does not move (the last-wall 0.5 mm trim is not applied — see tuck.ts).
            expect(got.width).toBeCloseTo(zero.width, 5);
        }
    });

    it('0.5 mm board keeps today geometry: paper calipers do not shrink the sheet', () => {
        // At/below 0.5 mm the plain-board offset is zero, so the sheet is unchanged.
        for (const box of [window100242, straightTuck, plainReverse]) {
            expect(at(box, 0.3).height).toBeCloseTo(at(box, REF).height, 5);
            expect(at(box, 0.3).width).toBeCloseTo(at(box, REF).width, 5);
        }
    });
});

describe('boxes with their own board rule are left untouched', () => {
    it('auto-lock-bottom, hang-tab and macaron do not pick up the plain-board shrink', () => {
        const autoLock: BoxParams = { ...window100242, options: { window: true, bottom: 'auto-lock' } };
        const hang: BoxParams = { ...window100242, options: { window: true, hangTab: true } };
        const macaron: BoxParams = { style: 'macaron', length: 50, width: 50, depth: 25, unit: 'mm', thickness: REF, construction: 'folding' };
        for (const box of [autoLock, hang, macaron]) {
            // These own their own (or no) board behaviour; the plain-board shrink must not apply.
            expect(at(box, 2.0).height).toBeCloseTo(at(box, REF).height, 5);
        }
    });
});
