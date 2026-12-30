import type { BoxParams, ChipboardPiece, DielineResult } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';
import { SHOULDER_PARTS, shoulderNeckBoard, shoulderNeckWrap, shoulderTrayBoard } from './rigid-shoulder';
import { sheetGrid } from './sheetGrid';
import { jewelry36018003, vslotCoverCorner, vslotCoverMm, vslotCoverQuarters, vslotCoverTick, type VslotCoverCorner } from './vslotCover';
import { trayWrap, WRAP_FACE, WRAP_WALL } from './vslotTrayWrap';

/**
 * Pacdora 36018006 "Square jewelry box", rebuilt edge-for-edge from the
 * signed-in DXF download at 55 x 55 x 27 mm Manufacture, rigid board
 * t = 1 mm (fixture: reference/square-jewelry-36018006-55x55x27-t1-reference.dxf,
 * captured 2026-12-28). The DXF carries eight sheets; in file order two
 * identical tray wraps, the two interior-frame wraps, two identical tray
 * boards and the two interior-frame boards. The editor grid shows them as
 * the shoulder family does (bottom / top / left frame / right frame rows,
 * board then wrap), with Pacdora's sheet names in full.
 *
 * Construction (all mm at the default, t = board):
 * - Bottom and top are identical V-grooved tray boards: 55 x 55 face, 27
 *   walls (the entered depth is each half's wall), corner chamfer 13.5
 *   (half the wall), waste nicks bridged 3..6 from each edge.
 * - Each tray wrap: face 55.7 x 55.7 (footprint + 0.7), walls 27.3
 *   (depth + 0.3), rim strip t + 1 = 2 over the board edge, turn-in 15.
 *   The front/back walls carry 20 mm corner ears whose top edge stops
 *   2.5 short of the face with a 45 degree diagonal to a point 0.15 inside
 *   the wall edge; a thin tail below the ear's rim fold (0.5 deep at the
 *   wall, 1.5 at 1.5 in, long diagonal back to the ear tip) folds over the
 *   rim. The side walls stop 0.5 short of the front/back walls with a
 *   0.5 x 0.5 chamfer offset 0.15 from the face corner. Front/back
 *   turn-ins are relieved at the corners by an r = t arc into the rim
 *   strip and a diagonal to a point rim + t past the rim fold; side
 *   turn-ins round the rim corner with the same r = t arc. Bleed 3.
 * - The interior frame stands on the bottom floor and bridges the two
 *   halves: two L boards (left notched over the middle half of each end,
 *   right carrying the matching tabs, key depth t + 0.5 = 1.5 — the
 *   V-slot joint), panels 50.9 (footprint - 2t - 2.1), height 51.3
 *   (2 x depth - t - 1.7, so 24.3 shows above the bottom rim and the top
 *   half, 27 deep, closes over it rim to rim). The V-groove stops 6 short
 *   of each edge with a 3 mm cut tick and a 3 mm uncut bridge.
 * - Frame wraps: left long wall board + 0.3, both short walls board - 0.5,
 *   right long wall the board's; rim strip t + 1, turn-in 20 inset 0.75
 *   with r0.75 relief arcs; the left wrap carries 20 mm end flaps tapered
 *   10 degrees. Bleed 3. Boards have no bleed.
 *
 * Only the default DXF was measured: how the allowances above move with
 * board thickness (Pacdora range seen live 0.5-1 mm, custom default 1)
 * and with L/W/D away from 55 x 55 x 27 is the parametric reading of the
 * formulas, not a Pacdora measurement. See
 * docs/pacdora-reverse-engineering/square-jewelry-36018006.md.
 */

/** Frame panel inset from the footprint beyond the two board walls (mm). */
const FRAME_CLEARANCE = 2.1;
/** Frame top clearance inside the closed top half beyond its board (mm). */
const FRAME_TOP_CLEARANCE = 1.7;
/** Frame wrap turn-in inset and relief radius (mm). */
const FRAME_RELIEF = 0.75;

export type VslotFrame36018006Sizes = {
    L: number; W: number; D: number; t: number;
    /** Rim strip over the board edge, tray and frame wraps (t + 1). */
    rim: number;
    /** Tray wrap turn-in (flap `vslotTurnIn`). */
    turnIn: number;
    /** Corner ear width on the front/back tray walls (flap `vslotEar`). */
    ear: number;
    /** Frame wrap turn-in (flap `vslotFrameTurnIn`). */
    frameTurnIn: number;
    /** Frame wrap end flap width (flap `vslotEndFlap`). */
    endFlap: number;
    /** Interior frame board panels and height. */
    frame: { long: number; short: number; height: number };
    /** The tray wraps' corners where they step with the board (36018003); 36018006 keeps its one measured set. */
    corner?: VslotCoverCorner;
    bleed: number;
};

export function vslotFrame36018006Sizes(params: BoxParams): VslotFrame36018006Sizes {
    const { L, W, D } = dims(params);
    const t = params.rigid?.boardThickness !== undefined
        ? (params.unit === 'in' ? params.rigid.boardThickness * 25.4 : params.rigid.boardThickness)
        : dims(params).t;
    if (!(L > 0 && W > 0 && D > 0 && t > 0)) {
        throw new RangeError(`36018006 needs positive length/width/depth/thickness, got ${L}x${W}x${D} t=${t}`);
    }
    const f = resolveFlaps(params);
    if (params.rigidCoreProfile === 36018003) {
        // Jewelry luxury gift box (Pacdora 36018003), 100 x 100 x 30 mm
        // Manufacture, board 2 mm. Its rules are in vslotCover.ts, read at
        // boards 0.5-4 mm and other sizes on 2026-12-30.
        const corner = vslotCoverCorner(t);
        return {
            L, W, D: vslotCoverMm(D), t,
            rim: corner.rim,
            turnIn: f.vslotTurnIn,
            ear: f.vslotEar,
            frameTurnIn: f.vslotFrameTurnIn,
            endFlap: f.vslotEndFlap,
            frame: {
                long: Math.max(5, L - 1.1 - 2 * t),
                short: Math.max(5, W - 1.1 - 2 * t),
                height: Math.max(5, jewelry36018003(D, t).frameHeight),
            },
            corner,
            bleed: f.bleed,
        };
    }
    return {
        L, W, D, t,
        rim: t + 1,
        turnIn: f.vslotTurnIn,
        ear: f.vslotEar,
        frameTurnIn: f.vslotFrameTurnIn,
        endFlap: f.vslotEndFlap,
        frame: {
            long: Math.max(5, L - 2 * t - FRAME_CLEARANCE),
            short: Math.max(5, W - 2 * t - FRAME_CLEARANCE),
            height: Math.max(5, 2 * D - t - FRAME_TOP_CLEARANCE),
        },
        bleed: f.bleed,
    };
}

export function generateRigidVslotFrame36018006(params: BoxParams): DielineResult {
    const s = vslotFrame36018006Sizes(params);
    const { frame } = s;
    if (params.rigidCoreProfile === 36018003) {
        // 36018003: bottom walls are the entered depth, the top half is
        // 1.5x as deep, and the frame wraps have end flaps on the left
        // piece and none on the right (its wrap is the two frame walls
        // less 0.5). The groove stops twice its tick from each edge, the
        // frame notch depth is the board and the frame wrap relief radius
        // half the board.
        const lidWall = jewelry36018003(s.D, s.t).lidDepth;
        const frameTurn = s.frameTurnIn;
        const bridge = vslotCoverTick(s.t);
        const groove = { stop: 2 * bridge, tick: bridge, quarters: vslotCoverQuarters(frame.height) };
        const { panels, labels } = sheetGrid([
            [
                ['Hard board paper of bottom box', shoulderTrayBoard('base', s.L, s.W, s.D, bridge)],
                ['Wrapping paper of bottom box', trayWrap('base', s, s.D)],
            ],
            [
                ['Hard board paper of top box', shoulderTrayBoard('lid', s.L, s.W, lidWall, bridge)],
                ['Wrapping paper of top box', trayWrap('lid', s, lidWall)],
            ],
            [
                ['Left - Hard board paper of interior frame',
                    shoulderNeckBoard('a', frame.long, frame.short, frame.height, s.t, true, groove)],
                ['Left - wrapping paper of interior frame',
                    shoulderNeckWrap('a', frame.long + 0.3, frame.short - 0.5, frame.height, s.rim, frameTurn, s.endFlap, s.t / 2)],
            ],
            [
                ['Right - Hard board paper of interior frame',
                    shoulderNeckBoard('b', frame.long, frame.short, frame.height, s.t, true, groove)],
                ['Right - wrapping paper of interior frame',
                    shoulderNeckWrap('b', frame.long, frame.short - 0.5, frame.height, s.rim, frameTurn, 0, s.t / 2)],
            ],
        ]);
        const r = (v: number) => round(v, 1);
        const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece =>
            ({ part, name, width: r(width), height: r(height), quantity: 1 });
        const chipboard: ChipboardPiece[] = [
            piece('base-board', 'Base board (one piece, V-grooved)', s.L + 2 * s.D, s.W + 2 * s.D),
            piece('lid-board', 'Lid board (one piece, V-grooved)', s.L + 2 * lidWall, s.W + 2 * lidWall),
            piece('sleeve-a-board', 'Frame board left (L-shaped, notched ends)', frame.long + frame.short, frame.height),
            piece('sleeve-b-board', 'Frame board right (L-shaped, tabbed ends)', frame.long + frame.short, frame.height),
        ];
        const result = buildDielineResult(panels, {
            parts: [...SHOULDER_PARTS],
            combinedSheet: true,
            sheetLabels: labels,
            bleed: s.bleed,
            sizes: {
                inner: { length: round(s.L - 0.6 - 4 * s.t), width: round(s.W - 0.6 - 4 * s.t), depth: round(s.D + lidWall + 10 - 2 * s.t) },
                knife: { length: round(s.L), width: round(s.W), depth: round(s.D) },
                // Pacdora's own, read 2026-12-30.
                outer: { length: round(s.L + 0.3), width: round(s.W + 0.3), depth: round(s.D + lidWall + 10.3) },
                foldOffset: round(s.rim),
            },
        });
        return { ...result, chipboard, dxfBleed: true };
    }

    // Eight sheets in Pacdora's grid, named in full as on the shoulder
    // family: bottom / top / left frame / right frame, board then wrap.
    const { panels, labels } = sheetGrid([
        [
            ['Hard board paper of bottom box', shoulderTrayBoard('base', s.L, s.W, s.D, 3)],
            ['Wrapping paper of bottom box', trayWrap('base', s)],
        ],
        [
            ['Hard board paper of top box', shoulderTrayBoard('lid', s.L, s.W, s.D, 3)],
            ['Wrapping paper of top box', trayWrap('lid', s)],
        ],
        [
            ['Left - Hard board paper of interior frame',
                shoulderNeckBoard('a', frame.long, frame.short, frame.height, s.t + 0.5, true, { stop: 6, tick: 3 })],
            ['Left - wrapping paper of interior frame',
                shoulderNeckWrap('a', frame.long + 0.3, frame.short - 0.5, frame.height, s.rim, s.frameTurnIn, s.endFlap, FRAME_RELIEF)],
        ],
        [
            ['Right - Hard board paper of interior frame',
                shoulderNeckBoard('b', frame.long, frame.short, frame.height, s.t + 0.5, true, { stop: 6, tick: 3 })],
            ['Right - wrapping paper of interior frame',
                shoulderNeckWrap('b', frame.long, frame.short - 0.5, frame.height, s.rim, s.frameTurnIn, 0, FRAME_RELIEF)],
        ],
    ]);

    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece =>
        ({ part, name, width: r(width), height: r(height), quantity: 1 });
    const chipboard: ChipboardPiece[] = [
        piece('base-board', 'Base board (one piece, V-grooved)', s.L + 2 * s.D, s.W + 2 * s.D),
        piece('lid-board', 'Lid board (one piece, V-grooved)', s.L + 2 * s.D, s.W + 2 * s.D),
        piece('sleeve-a-board', 'Frame board left (L-shaped, notched ends)', frame.long + frame.short, frame.height),
        piece('sleeve-b-board', 'Frame board right (L-shaped, tabbed ends)', frame.long + frame.short, frame.height),
    ];

    const result = buildDielineResult(panels, {
        parts: [...SHOULDER_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: s.bleed,
        sizes: {
            // Inside the bottom half; the frame bridges into the top half.
            inner: { length: round(s.L - 2 * s.t), width: round(s.W - 2 * s.t), depth: round(2 * s.D - 2 * s.t) },
            knife: { length: round(s.L), width: round(s.W), depth: round(s.D) },
            // Closed rim to rim: wrap face across, two wrap walls high.
            // Inferred from the DXF construction, not a live Pacdora reading.
            outer: {
                length: round(s.L + WRAP_FACE),
                width: round(s.W + WRAP_FACE),
                depth: round(2 * (s.D + WRAP_WALL)),
            },
            foldOffset: round(s.rim),
        },
    });
    return { ...result, chipboard, dxfBleed: true, previewTemplate: 36018006 as const };
}
