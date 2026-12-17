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
