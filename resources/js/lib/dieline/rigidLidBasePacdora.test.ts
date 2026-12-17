import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds } from './geometry';
import { generateDieline } from './index';

/**
 * Pacdora's rigid "box with lid" (model 366010, telescope lid & base), read off its dieline page at
 * its default 7.0866 × 3.937 × 1.5748 in manufacture size (the base board: floor 180 × 100 mm,
 * walls 40 mm) with 0.0787 in (2 mm) board. Our sizes are inside sizes: 180 × 100 × 38.
 * Measured from a screenshot, so to about 0.1 mm.
 */
const params: BoxParams = {
    style: 'rigid-lid-base',
    length: 180,
    width: 100,
    depth: 38,
    thickness: 2,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.5 },
};
const result = generateDieline(params);
const panel = (id: string) => {
    const p = result.panels.find((q) => q.id === id);
    if (!p) throw new Error(`no panel ${id}`);
    return p;
};
const size = (id: string) => {
    const b = bounds([panel(id).polygon]);
    return [b.width, b.height];
};
const near = (got: number[], want: number[], tol = 0.15) => got.forEach((v, i) => expect(Math.abs(v - want[i]), `${got} vs ${want}`).toBeLessThan(tol));

describe('rigid lid & base, matched to Pacdora 366010', () => {
    it('lays out four sheets in Pacdora order, each named', () => {
        expect(result.parts).toEqual(['base-board', 'base', 'lid-board', 'lid']);
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of bottom box',
            'Wrapping paper of bottom box',
            'Hard board paper of top box',
            'Wrapping paper of top box',
        ]);
    });

    it('cuts the boards to Pacdora size', () => {
        near(size('base-board-floor'), [180, 100]);
        near(size('base-board-back'), [184, 40]);
        near(size('base-board-left'), [40, 100]);
        near(size('lid-board-top'), [185.85, 105.9]);
        near(size('lid-board-back'), [189.9, 42]);
        near(size('lid-board-left'), [42, 105.85]);
    });

    it('wraps them as Pacdora does: bottom, wall, rim, turn-in', () => {
        near(size('base-bottom'), [184.07, 104.14]);
        near(size('base-back'), [184.07, 41.33]);
        // Rim 2.06 + turn-in 15.03, the slot ends set in from the corners.
        near(size('base-turnin-back'), [184.07, 17.09]);
        near(size('base-left'), [41.3, 104.14]);
        // Joined to the wall 1 mm in from the long walls; its far edge 1.45 mm in.
        near(size('base-turnin-left'), [17.1, 104.14 - 2]);
        const far = bounds([panel('base-turnin-left').polygon]);
        const farEdge = panel('base-turnin-left').polygon.filter((q) => Math.abs(q.x - far.minX) < 1e-6).map((q) => q.y);
        near([Math.max(...farEdge) - Math.min(...farEdge)], [104.14 - 2 * 1.45]);
        near(size('lid-top'), [190.01, 109.95]);
        near(size('lid-back'), [190.01, 43.3]);
        near(size('lid-turnin-back'), [190.01, 17.1]);
    });

    it('has Pacdora corner ears: 15 wide, dropping 7.5 to a round relief, a shorter turn-in of their own', () => {
        const bottom = bounds([panel('base-bottom').polygon]);
        const ear = bounds([panel('base-ear-back-left').polygon]);
        near([bottom.minX - ear.minX], [15.01]);
        const tab = bounds([panel('base-ear-back-left-tab').polygon]);
        // Main turn-in reaches 58.43 above the bottom's crease, the ear's 56.33.
        near([bottom.minY - tab.minY], [56.33]);
        near([bottom.minY - bounds([panel('base-turnin-back').polygon]).minY], [58.43]);
        // Its outer edge comes down to 7.5 above the bottom's crease, then runs in to the relief.
        const outer = panel('base-ear-back-left').polygon.filter((q) => Math.abs(q.x - ear.minX) < 1e-6).map((q) => bottom.minY - q.y);
        near([Math.min(...outer)], [7.5]);
        // The slot between the ear's turn-in and the wall's is 4 mm wide, on the corner line.
        const turnIn = bounds([panel('base-turnin-back').polygon]);
        const topEdge = panel('base-turnin-back').polygon.filter((q) => Math.abs(q.y - turnIn.minY) < 1e-6).map((q) => q.x - bottom.minX);
        near([Math.min(...topEdge)], [2]);
        const tabTop = panel('base-ear-back-left-tab').polygon.filter((q) => Math.abs(q.y - tab.minY) < 1e-6).map((q) => q.x - bottom.minX);
        near([Math.max(...tabTop)], [-2.03]);
    });

    it('marks the inside size on the base board', async () => {
        const { pickBasicDimensions } = await import('../../components/editor/dielineAnnotations');
        expect(pickBasicDimensions(result, 'outside', params).map((d) => +d.valueMm.toFixed(2))).toEqual([180, 100, 38]);
    });

});
