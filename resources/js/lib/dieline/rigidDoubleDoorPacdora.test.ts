import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { bounds } from './geometry';
import { generateDieline } from './index';

/**
 * Pacdora's double door rigid gift box (model 362081), read off its .ai sheet at 4.8425 × 4.0551 × 1.6339 in
 * manufacture size: the tray board 123 × 103 × 41.5 mm, 1.5 mm thick. Our sizes are inside sizes.
 */
const box = (over: Partial<BoxParams> = {}, board = 1.5): BoxParams => ({
    ...{ style: 'rigid-double-door', length: 120, width: 100, depth: 40, thickness: board, unit: 'mm', construction: 'rigid' },
    rigid: { boardThickness: board, turnIn: 15, lidClearance: 1.4 },
    ...over,
});
const result = generateDieline(box());
const sheet = (...parts: string[]) => bounds(result.panels.filter((p) => parts.includes(p.part!)).map((p) => p.polygon));
const sizeOf = (b: { width: number; height: number }) => [b.width, b.height];
const near = (got: number[], want: number[], digits = 1) => got.forEach((v, i) => expect(v, `${got} vs ${want}`).toBeCloseTo(want[i], digits));
const length = (d: string) =>
    d.split('M').filter((s) => s.trim()).reduce((total, s) => {
        const n = s.replace(/[LZ]/g, ' ').trim().split(/[\s,]+/).map(Number);
        const pts = n.flatMap((v, i) => (i % 2 ? [] : [[v, n[i + 1]]]));
        if (s.includes('Z')) pts.push(pts[0]);
        return total + pts.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);
    }, 0);

describe('double door rigid gift box, matched to Pacdora 362081', () => {
    it('lays out the sheets in Pacdora order, each named', () => {
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of interior box',
            'Wrapping paper of interior box',
            'Hard board paper of exterior box',
            'Outside - Wrapping paper of exterior box',
            'Bottom hard board of exterior box',
            'Left - Connection paper',
            'Right - Connection paper',
        ]);
    });

    it('cuts every sheet to the size in the file', () => {
        near(sizeOf(sheet('base-board')), [206, 186]);
        near(sizeOf(sheet('base', 'liner')), [291.7, 380.8]);
        near(sizeOf(sheet('lid-board')), [216.2, 234.5]);
        near(sizeOf(sheet('lid')), [476.7, 230.6]);
        near(sizeOf(sheet('bottom-board')), [124.4, 107.1]);
        near(sizeOf(sheet('connect-left')), [60.4, 107.6]);
        near(sizeOf(sheet('connect-right')), [60.4, 107.6]);
    });

    it('has the same length of cuts and creases as the file', () => {
        // The file counts the line between the two doors' boards once, as we do.
        expect(Math.abs(length(result.cutPath) - 7124.03)).toBeLessThan(5);
        expect(Math.abs(result.creasePaths.reduce((t, d) => t + length(d), 0) - 5796.51)).toBeLessThan(1);
    });

    it('gives the board pieces to cut', () => {
        expect(result.chipboard?.map((c) => [c.width, c.height, c.quantity])).toEqual([
            [206, 186, 1],
            [108.1, 234.5, 2],
            [124.4, 107.1, 1],
        ]);
    });
});

describe('double door rigid gift box follows the board thickness like Pacdora 362081', () => {
    // Read off Pacdora 362081's sheets at 123 × 103 × 41.5 mm manufacture size, typing each board thickness
    // (docs/pacdora-reverse-engineering/double-door-rigid-gift-362081.md): [tray wrap with its floor paper, door board, door wrap, bottom board, connection paper].
    const measured: [number, number[][]][] = [
        [0.5, [[291.7, 382.8], [212.2, 230.5], [467.3, 224.6], [124.4, 105.1], [58.7, 105.6]]],
        [1, [[291.7, 381.8], [214.2, 232.5], [472.1, 227.6], [124.4, 106.1], [59.6, 106.6]]],
        [1.2, [[291.7, 381.4], [215, 233.3], [473.9, 228.8], [124.4, 106.5], [59.9, 107]]],
        [1.5, [[291.7, 380.8], [216.2, 234.5], [476.7, 230.6], [124.4, 107.1], [60.4, 107.6]]],
        [1.8, [[291.7, 380.2], [217.4, 235.7], [479.7, 232.4], [124.4, 107.7], [61, 108.2]]],
        [1.9, [[291.7, 380], [217.8, 236.1], [480.5, 233], [124.4, 107.9], [61.1, 108.4]]],
        [2, [[293.1, 381.2], [218.2, 236.5], [481.5, 233.6], [124.4, 108.1], [61.3, 108.6]]],
        [2.2, [[293.1, 380.8], [219, 237.3], [483.3, 234.8], [124.4, 108.5], [61.6, 109]]],
        [2.5, [[293.1, 380.2], [220.2, 238.5], [486.1, 236.6], [124.4, 109.1], [62.1, 109.6]]],
        [2.9, [[293.1, 379.4], [221.8, 240.1], [489.9, 239], [124.4, 109.9], [62.8, 110.4]]],
        [3, [[294, 380.1], [222.2, 240.5], [490.9, 239.6], [124.4, 110.1], [63, 110.6]]],
    ];
    const groups = [['base', 'liner'], ['lid-board'], ['lid'], ['bottom-board'], ['connect-left']];

    it.each(measured)('cuts every sheet to Pacdora\'s size with %s mm board', (t, sheets) => {
        // The same manufacture size at another board: our inputs are the inside size.
        const flat = generateDieline(box({ length: 123 - 2 * t, width: 103 - 2 * t, depth: 41.5 - t }, t));
        const size = (...parts: string[]) => sizeOf(bounds(flat.panels.filter((p) => parts.includes(p.part!)).map((p) => p.polygon)));
        near(size('base-board'), [206, 186]);
        groups.forEach((parts, i) => size(...parts).forEach((v, k) => expect(v, `${parts} at ${t} mm`).toBeCloseTo(sheets[i][k], 1)));
        near(size('connect-right'), sheets[4]);
    }, 60_000);

    it('changes the dieline with the board', () => {
        const at = (t: number) => generateDieline(box({ length: 123 - 2 * t, width: 103 - 2 * t, depth: 41.5 - t }, t));
        expect(at(2).cutPath).not.toEqual(at(1.5).cutPath);
        expect(at(3).creasePaths).not.toEqual(at(2).creasePaths);
    }, 60_000);
});

describe('double door rigid gift box in 3D', () => {
    const world = (params: BoxParams, p: number) => {
        const board = params.rigid!.boardThickness;
        const pieces = buildAssembly(params.style, generateDieline(params), p, board);
        /** Where the panels of a piece are, by their fold lines. */
        const part = (key: string, only: RegExp = /./) => {
            const piece = pieces.find((q) => q.key === key)!;
            const keep = new Set(piece.result.panels.filter((panel) => only.test(panel.id)).map((panel) => panel.id));
            const all = piece.result.panels;
            // Bounds of one branch: the panels it hangs from, without their own faces.
            const panels = all.map((panel) => (keep.has(panel.id) || !panel.hinge ? panel : { ...panel, polygon: [panel.hinge.a, panel.hinge.b, panel.hinge.b] }));
            return foldedBounds(panels, 1, piece.orientation).translate(new Vector3(...piece.position));
        };
        return { pieces, part };
    };
    const width = (b: Box3) => b.max.x - b.min.x;

    for (const board of [1.5, 2, 3]) {
        it(`closes without a gap, with ${board} mm board`, () => {
            const params = box({}, board);
            const { pieces, part } = world(params, 1);
            const lid = part('lid');
            expect(lid.min.y).toBeCloseTo(0, 2);
            // The doors stand on the bottom board…
            const flat = generateDieline(params);
            const side = bounds([flat.panels.find((p) => p.id === 'lid-side-right')!.polygon]);
            expect(lid.max.y).toBeCloseTo(board + side.width, 2);
            // …and their tops, each half the box wide, meet in the middle.
            const top = bounds([flat.panels.find((p) => p.id === 'lid-top-right')!.polygon]);
            expect(width(lid)).toBeCloseTo(2 * top.width, 2);
            expect(pieces.find((p) => p.key === 'lid')!.seam).toBeDefined();
            // The tray is inside them.
            const tray = part('base');
            expect(tray.max.y).toBeLessThan(lid.max.y - board);
            expect(width(tray)).toBeLessThan(width(lid) - 2 * board);
            expect(tray.max.z).toBeLessThan(lid.max.z - board);
        });
    }

    it('turns both doors outwards until they lie on their sides, the tray staying where it is', () => {
        const [open, half, closed] = [0, 0.5, 1].map((p) => world(box(), p));
        expect(open.part('base')).toEqual(closed.part('base'));
        const at = open.part('lid');
        // Bottom, then each side wall flat beside it with the half top standing at its end.
        expect(width(at)).toBeCloseTo(124.9 + 2 * (Math.hypot(1.5, 1.75) + 44.9), 1);
        expect(at.max.y).toBeCloseTo(64.2, 1);
        for (const view of [open, half, closed]) {
            const lid = view.part('lid');
            expect(lid.min.x).toBeCloseTo(-lid.max.x, 2);
        }
        expect(open.pieces.find((p) => p.key === 'lid')!.seam).toBeUndefined();
    });
});
