import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds } from './geometry';
import { generateDieline } from './index';

/**
 * Pacdora "Square Double opening perfume box" (36001004), 230 × 220 × 60 mm, Manufacture dimensions.
 * Each row was read from Pacdora's own dieline on 2026-12-20 with the "Custom thickness" field
 * (allowed range 0.5–4 mm) set to that board; see
 * docs/pacdora-reverse-engineering/square-double-opening-perfume-36001004.md.
 *
 * [board, base wrap sheet W, lid board top L, lid board sheet W, lid wrap face L, lid wrap sheet W]
 * (every sheet's height is its width less 10 mm: L - W). The base board is 230 × 220 with 60 mm
 * walls (350 × 340 sheet) at every board.
 */
const pacdora: [number, number, number, number, number, number][] = [
    [0.5, 392.5, 233.3, 354.3, 234, 397.2],
    [0.7, 392.9, 233.7, 355.1, 234.4, 398.4],
    [1, 393.5, 234.3, 356.3, 235, 400.2],
    [1.5, 394.5, 235.3, 358.3, 236, 403.2],
    [2, 395.5, 236.3, 360.3, 237, 406.2],
    [2.5, 396.5, 237.3, 362.3, 238, 409.2],
    [3, 397.5, 238.3, 364.3, 239, 412.2],
    [3.5, 398.5, 239.3, 366.3, 240, 415.2],
    [4, 399.5, 240.3, 368.3, 241, 418.2],
];

const at = (board: number) => {
    const params: BoxParams = {
        style: 'rigid-lid-base',
        length: 230,
        width: 220,
        depth: 60,
        thickness: board,
        unit: 'mm',
        construction: 'rigid',
        rigid: { boardThickness: board, turnIn: 20, lidClearance: 1.9, reference: 'square-double-opening-perfume' },
    };
    const result = generateDieline(params);
    const panel = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
    const sheet = (part: string) => bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
    const rim = (id: string) => {
        const p = result.panels.find((q) => q.id === id)!;
        return bounds([p.polygon]).maxX - p.creases![0].a.x;
    };
    return { result, panel, sheet, rim };
};

describe('square double opening perfume box, matched to Pacdora 36001004', () => {
    it.each(pacdora)('follows Pacdora at %s mm board', (board, baseWrapW, lidTopL, lidBoardW, lidFaceL, lidWrapW) => {
        const { panel, sheet, rim } = at(board);
        // Base board: never moves.
        expect(panel('base-board-floor').width).toBeCloseTo(230, 2);
        expect(panel('base-board-floor').height).toBeCloseTo(220, 2);
        expect(panel('base-board-left').width).toBeCloseTo(60, 2);
        expect(sheet('base-board').width).toBeCloseTo(350, 2);
        expect(sheet('base-board').height).toBeCloseTo(340, 2);
        // Base wrap: face 230.7 × 220.7, wall 60.3, rim strip board + 0.1, turn-in 20.
        expect(panel('base-bottom').width).toBeCloseTo(230.7, 2);
        expect(panel('base-bottom').height).toBeCloseTo(220.7, 2);
        expect(panel('base-left').width).toBeCloseTo(60.3, 2);
        expect(rim('base-turnin-left')).toBeCloseTo(board + 0.1, 2);
        expect(panel('base-turnin-left').width).toBeCloseTo(20 + board + 0.1, 2);
        expect(sheet('base').width).toBeCloseTo(baseWrapW, 2);
        expect(sheet('base').height).toBeCloseTo(baseWrapW - 10, 2);
        // Lid board: top L + 2 × board + 2.3, walls D + board.
        expect(panel('lid-board-top').width).toBeCloseTo(lidTopL, 2);
        expect(panel('lid-board-top').height).toBeCloseTo(lidTopL - 10, 2);
        expect(panel('lid-board-left').width).toBeCloseTo(60 + board, 2);
        expect(sheet('lid-board').width).toBeCloseTo(lidBoardW, 2);
        expect(sheet('lid-board').height).toBeCloseTo(lidBoardW - 10, 2);
        // Lid wrap: face = board top + 0.7, wall D + board + 0.5, rim strip board + 0.1, turn-in 20.
        expect(panel('lid-top').width).toBeCloseTo(lidFaceL, 2);
        expect(panel('lid-left').width).toBeCloseTo(60 + board + 0.5, 2);
        expect(rim('lid-turnin-left')).toBeCloseTo(board + 0.1, 2);
        expect(sheet('lid').width).toBeCloseTo(lidWrapW, 2);
        expect(sheet('lid').height).toBeCloseTo(lidWrapW - 10, 2);
    });

    it('redraws the cut and crease lines when the board changes', () => {
        const a = at(2).result;
        const b = at(3).result;
        const c = at(1).result;
        expect(b.cutPath).not.toBe(a.cutPath);
        expect(c.cutPath).not.toBe(a.cutPath);
        expect(b.creasePaths.join(' ')).not.toBe(a.creasePaths.join(' '));
    });
});
