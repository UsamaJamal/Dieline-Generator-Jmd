import type { BoxParams, ChipboardPiece, DielineResult } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';
import { SHOULDER_PARTS, shoulderNeckBoard, shoulderNeckWrap, shoulderTrayBoard } from './rigid-shoulder';
import { sheetGrid } from './sheetGrid';
import { jewelry36018003, squareJewelry36018006, vslotCoverCorner, vslotCoverMm, vslotCoverQuarters, vslotCoverTick, vslotCoverWrapWall, type VslotCoverCorner } from './vslotCover';
import { trayWrap, WRAP_FACE, WRAP_WALL } from './vslotTrayWrap';

/**
 * Pacdora 36018006 "Square jewelry box" and 36018003 "Jewelry luxury gift box": two V-grooved trays over an interior
 * frame of two L boards, each board with its wrap. Eight sheets in Pacdora's grid, named as on the shoulder family:
 * bottom / top / left frame / right frame, board then wrap. The entered depth is the bottom tray's wall; 36018006's top
 * tray is as deep, 36018003's half as deep again. Every size and board step is in vslotCover.ts, read from Pacdora's
 * knife data on 2026-12-30 (fixtures/dielines/knife-36018006.json: 108 sizes and boards from 0.5 to 5 mm, all matched).
 *
 * The signed-in DXF of 2026-12-28 (reference/square-jewelry-36018006-55x55x27-t1-reference.dxf) was filed as a 1 mm
 * board, but it is Pacdora's 1.5 mm drawing: that is the board its editor opens this box with.
 */

export type VslotFrame36018006Sizes = {
    L: number; W: number; D: number; t: number;
    /** Rim strip over the board edge, tray and frame wraps. */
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
    /** The top tray's wall. */
    lidDepth: number;
    /** The tray wraps' corners, which step with the board. */
    corner: VslotCoverCorner;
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
    const corner = vslotCoverCorner(t);
    const { frameHeight, lidDepth } = params.rigidCoreProfile === 36018003 ? jewelry36018003(D, t) : squareJewelry36018006(D, t);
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
            height: Math.max(5, frameHeight),
        },
        lidDepth,
        corner,
        bleed: f.bleed,
    };
}

export function generateRigidVslotFrame36018006(params: BoxParams): DielineResult {
    const s = vslotFrame36018006Sizes(params);
    const { frame, lidDepth } = s;
    const luxury = params.rigidCoreProfile === 36018003;
    // The groove stops twice its tick from each edge, the frame's joint is a board deep and the frame wraps' reliefs are
    // rounds of half a board; only the left frame wrap has end flaps.
    const tick = vslotCoverTick(s.t);
    // 36018006's two trays are one sheet drawn twice.
    const tray = luxury ? s : { ...s, wrapWall: vslotCoverWrapWall('base', s.D) };
    const groove = { stop: 2 * tick, tick, quarters: vslotCoverQuarters(frame.height) };
    const { panels, labels } = sheetGrid([
        [
            ['Hard board paper of bottom box', shoulderTrayBoard('base', s.L, s.W, s.D, tick)],
            ['Wrapping paper of bottom box', trayWrap('base', tray, s.D)],
        ],
        [
            ['Hard board paper of top box', shoulderTrayBoard('lid', s.L, s.W, lidDepth, tick)],
            ['Wrapping paper of top box', trayWrap('lid', tray, lidDepth)],
        ],
        [
            ['Left - Hard board paper of interior frame',
                shoulderNeckBoard('a', frame.long, frame.short, frame.height, s.t, true, groove)],
            ['Left - wrapping paper of interior frame',
                shoulderNeckWrap('a', frame.long + 0.3, frame.short - 0.5, frame.height, s.rim, s.frameTurnIn, s.endFlap, s.t / 2)],
        ],
        [
            ['Right - Hard board paper of interior frame',
                shoulderNeckBoard('b', frame.long, frame.short, frame.height, s.t, true, groove)],
            ['Right - wrapping paper of interior frame',
                shoulderNeckWrap('b', frame.long, frame.short - 0.5, frame.height, s.rim, s.frameTurnIn, 0, s.t / 2)],
        ],
    ]);

    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece =>
        ({ part, name, width: r(width), height: r(height), quantity: 1 });
    const chipboard: ChipboardPiece[] = [
        piece('base-board', 'Base board (one piece, V-grooved)', s.L + 2 * s.D, s.W + 2 * s.D),
        piece('lid-board', 'Lid board (one piece, V-grooved)', s.L + 2 * lidDepth, s.W + 2 * lidDepth),
        piece('sleeve-a-board', 'Frame board left (L-shaped, notched ends)', frame.long + frame.short, frame.height),
        piece('sleeve-b-board', 'Frame board right (L-shaped, tabbed ends)', frame.long + frame.short, frame.height),
    ];
    const result = buildDielineResult(panels, {
        parts: [...SHOULDER_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: s.bleed,
        sizes: {
            inner: luxury
                ? { length: round(s.L - 0.6 - 4 * s.t), width: round(s.W - 0.6 - 4 * s.t), depth: round(s.D + lidDepth + 10 - 2 * s.t) }
                // Inside the bottom half; the frame bridges into the top half.
                : { length: round(s.L - 2 * s.t), width: round(s.W - 2 * s.t), depth: round(2 * s.D - 2 * s.t) },
            knife: { length: round(s.L), width: round(s.W), depth: round(s.D) },
            outer: luxury
                // Pacdora's own, read 2026-12-30.
                ? { length: round(s.L + 0.3), width: round(s.W + 0.3), depth: round(s.D + lidDepth + 10.3) }
                // Shut rim to rim: wrap face across, two wrap walls high. From the drawing: Pacdora gives the entered size back.
                : { length: round(s.L + WRAP_FACE), width: round(s.W + WRAP_FACE), depth: round(2 * (s.D + WRAP_WALL)) },
            foldOffset: round(s.rim),
        },
    });
    return { ...result, chipboard, dxfBleed: true, ...(luxury ? {} : { previewTemplate: 36018006 as const }) };
}
