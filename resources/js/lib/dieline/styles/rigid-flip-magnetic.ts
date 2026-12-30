import type { BoxParams, ChipboardPiece, DielineResult } from '../../../types/design';
import { rect, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { isFlipMagnetic360110 } from '../flipMagnetic';
import { dims } from './parts';
import { generateRigidFlipMagnetic360110 } from './rigid-flip-magnetic-360110';
import {
    MAGNETIC_GIFT_PARTS,
    magneticCoverBoard,
    magneticCoverPaper,
    magneticCoverWrap,
    magneticMagnetXs,
    magneticPanelOf,
    magneticTrayBoard,
    magneticTrayWrap,
    type MagneticGiftSizes,
} from './rigid-magnetic-gift';
import { sheetGrid } from './sheetGrid';

/**
 * Flip-top magnetic perfume box (Pacdora 36101109), parametric rigid wrap.
 *
 * Measured from Pacdora DXF 36101109 (184 x 130 x 42.15 mm, board 2 mm, 6 sheets:
 * tray board 268.3x214.3, tray wrap 364.3x310.3, floor liner 179x125, cover board
 * 190x363.3 panels 44.65/135.5/47.65/135.5, cover wrap 254.6x427.9, cover liner
 * 174.6x202.45; wrap/liner bleed 3, boards no bleed). Unlike 36101102 the
 * cover wrap carries no oversize past the board and the tray wrap floor
 * oversize is 0.6, not 0.7 (both read off the fixture sheet bounds).
 *
 * Construction (same six sheets as 36101102, in Pacdora's order):
 * - Interior box: a tall one-piece board tray (floor + four walls, magnet seats in the
 *   front wall), its wrapping paper (turn-ins lining the walls, corner ears, glue edges)
 *   and the paper on its floor.
 * - Cover box: one V-grooved board strip — bottom under the tray, spine up the back,
 *   top over the rim, and a front magnetic flap that folds down the upper front wall
 *   and is held by the magnets — plus its wrap (turn-ins all round) and the inside paper
 *   over the flap and top, ending on the spine.
 *
 * Inputs L × W × D (default 184 × 130 × 40.15 mm inside depth; 42.15 with board),
 * like the other rigid boxes. `rigid.lidDepth` is the front flap (default 44.65 mm); `rigid.boardThickness`/`thickness` is the greyboard, `rigid.turnIn`
 * the cover wrap turn-in and `rigid.lidClearance` the play round the tray.
 */

/** Front flap drop when none is set (mm), and the magnet centre's distance from its free edge. */
export const FLIP_MAGNETIC_FLAP_MM = 44.65;
const MAGNET_FROM_FLAP_EDGE = 16;
/** The floor paper is this much smaller than the room for it (mm), as on 36101102. */
const FLOOR_PLAY = 1;

export type FlipMagneticSizes = MagneticGiftSizes & { flap: number };

/**
 * Square magnetic gift box (Pacdora 36012001), 180 x 180 x 180 mm
 * Manufacture, board 2 mm, five sheets in its DXFs (default/min 0.5/
 * max 4, captured 2026-12-28): tray board 540x540 (floor 180, walls
 * 180, magnet seats r7.5 centred 42.5/137.5 across the front wall,
 * 30 below its rim; plain cross, no corner waste), tray wrap
 * 585.9/582.9/589.9 square (floor + 0.7, wall + 0.5, rim t + 0.1,
 * lining 20 with rounds of radius = board, ears 20 tapered 5.36),
 * cover board 186/186/188 wide by 732.5/719.5/748.5 (half flap
 * 88/86/90, then top, spine and bottom 181.5 + 2t each, then the
 * second half flap; the two flaps meet at the front; grooves full
 * width, flap magnets r7.5 centred 55.85 from the edge), cover wrap
 * 246.3/246.3/248.3 by 774/761/790 (faces + 0.3, side turn-in 30,
 * end turn-in 20, rim t + 0.1) and cover liner
 * 180/180/182 by 352.9/351.9/352.9 (flap liners 85.85/85.35/85.85 round
 * a 181.2 top). No floor liner sheet in the DXF.
 * Non-proportional DXF probes 2026-12-29 (sess-3223050430, one side
 * +-10 at a time, board cycled max/min/mid) pinned the drivers the
 * proportional fit had wrong: the half flap is D/2 - 4 + ceil(board -
 * 0.5) (86 at t=0.5, 88 at t=2 and t=2.25, 90 at t=4; 81 at D=170
 * t=0.5, 93 at D=190 t=2.25), not scaled with D or interpolated in t.
 * The liner flap is flap - board - 0.15 round a W + 1.2 top (342.4
 * long at W=170 t=2.25, 341.9 at D=170 t=0.5, 362.4 at D=190 t=2.25).
 * Magnet seats sit at L/4 - 2.5 and 3L/4 + 2.5 across the floor
 * (40/130 at L=170, 45/145 at L=190), and the flap magnet semicircles
 * (r7.5, arc only in the DXF) centre flap - board - 30.15 from the
 * flap edge. Step positions between the measured boards and sizes
 * outside the probes are not Pacdora-verified.
 */
export function squareMagnetic36012001Sizes(params: BoxParams): FlipMagneticSizes {
    const { L, W, D, t } = dims(params);
    const mm = (v: number | undefined, fallback: number) =>
        v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit);
    const board = mm(params.rigid?.boardThickness, t || 2);
    const tray = { length: L, width: W, height: D };
    const flap = Math.max(5, D / 2 - 4 + Math.ceil(board - 0.5));
    const main = W + 1.5 + 2 * board;
    const cover = { length: L + 6 + Math.max(0, 2 * board - 6), flap, top: main, spine: D + 1.5 + 2 * board, bottom: main };
    const linerFlap = Math.max(5, flap - board - 0.15);
    return {
        board, tray, cover, flap,
        turn: 30,
        endTurn: 20,
        bottomFlap: flap,
        short: 20,
        magnetUp: Math.max(5, D - 30),
        magnetXs: [Math.max(10, L / 4 - 2.5), Math.min(L - 10, (3 * L) / 4 + 2.5)],
        magnetFromEdge: Math.max(0, Math.min(flap - board - 30.15, flap - 7.5)),
        coverLiner: { width: cover.length - 6, flap: linerFlap, top: W + 1.2 },
        noFloorLiner: true,
        noFrontCover: true,
        exactWrap: true,
        noCornerWaste: true,
        fullGrooves: true,
        wrapOversize: { trayFloor: 0.7, coverLength: 0.3, coverEnd: 0, spinePaper: 30, trayWall: 0.5, rimExtra: 0.1, face: 0.3 },
    };
}

/**
 * Flip top square magnetic box (Pacdora 36101101), 200 x 200 x 100 mm
 * Manufacture, board 2 mm, six sheets in its DXFs (default/min 0.5/max 4,
 * captured 2026-12-28, read block by block): tray board 400x400
 * (walls 100), tray wrap 611.8x611.8 at every board, floor liner
 * 195/198/191, cover board 206 x 619/608.5/633 (panels flap
 * 102.5/101/104.5, top and bottom 205.5/202.5/209.5, spine
 * 105.5/102.5/109.5), cover wrap 270.6x683.6 at the default
 * (267.6x670.1 / 274.6x701.6 at board 0.5/4; face 206.6 wide, 0.3
 * past each board end, turn-in 29.6 past a board + 0.4 rim) and
 * cover liner 190.6x330.3 at the default (325.8 / 336.3 long at
 * board 0.5/4). Magnet seats r7.5 at 27.5/100/172.5 across the tray
 * front, 22.5 above its floor; the cover flap marks sit at
 * 27.5/103/178.5 across the cover. Board waste bridges and groove
 * stops are min(4, 2 x board); the tray wrap relief radius is
 * board - 0.5 (0.5 floor, 3 cap). Formulas below are the parametric
 * reading of those three DXFs; sizes between the measured boards
 * are interpolation, not a Pacdora measurement.
 */
export function flipTopSquare36101101Sizes(params: BoxParams): FlipMagneticSizes {
    const { L, W, D, t } = dims(params);
    const mm = (v: number | undefined, fallback: number) =>
        v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit);
    const board = mm(params.rigid?.boardThickness, t || 2);
    const tray = { length: L, width: W, height: D };
    // The flap is the full front: D + 0.5 + board at every measured
    // board (101 / 102.5 / 104.5 at board 0.5 / 2 / 4). It is derived,
    // never read from rigid.lidDepth: the seeded 102.5 froze the flap
    // when the board or depth changed (cover board 610 / 631 long at
    // board 0.5 / 4 against the DXF's 608.5 / 633), the same
    // saved-value leak as the 2026-12-29 flapSizes.standard fixes.
    // Pacdora flap Details presence for this template was not
    // captured, so no editable flap is offered locally either.
    const flap = Math.max(5, D + 0.5 + board);
    const top = W + 1.5 + 2 * board;
    const cover = { length: L + 6, flap, top, spine: D + 1.5 + 2 * board, bottom: top };
    const turnIn = Math.max(6, mm(params.rigid?.turnIn, 30.3));
    return {
        board, tray, cover, flap,
        // The seeded turn-in 30.3 carries the 0.3 end oversize; the wrap
        // itself turns in 30 past the board edge (29.6 past the rim).
        turn: board + Math.min(turnIn - 0.3, cover.length * 0.45, cover.top * 0.45),
        magnetUp: Math.min(22.5, tray.height / 2),
        magnetXs: [27.5, 100, 172.5].map((x) => (x * tray.length) / 200),
        coverMarkXs: [27.5, 103, 178.5].map((x) => (x * cover.length) / 206),
        bridge: Math.min(4, 2 * board),
        reliefRadius: Math.min(3, Math.max(0.5, board - 0.5)),
        sideInset: Math.min(1, Math.max(0, (board - 1) / 2)),
        earTabDepth: board,
        wrapOversize: { trayFloor: 0.7, coverLength: 0.6, coverEnd: 0.3, spinePaper: 30 },
    };
}

export function flipMagneticSizes(params: BoxParams): FlipMagneticSizes {
    if (params.rigidCoreProfile === 36012001) return squareMagnetic36012001Sizes(params);
    if (params.rigidCoreProfile === 36101101) return flipTopSquare36101101Sizes(params);
    const { L, W, D, t } = dims(params);
    const mm = (v: number | undefined, fallback: number) =>
        v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit);
    const board = mm(params.rigid?.boardThickness, t || 2);
    const play = Math.max(0.3, mm(params.rigid?.lidClearance, 1.5));
    // Manufacture height is D + the 2 mm default board: a thicker board eats
    // into the inside depth instead of raising the tray (live outer height
    // grows by two boards, the cover's, not three).
    const tray = { length: L, width: W, height: D + 2 };
    // The flap covers the upper front only: never so short the magnets miss the wall,
    // never the whole front (that is the 36101102 gift cover).
    const flap = Math.max(5, mm(params.rigid?.lidDepth, FLIP_MAGNETIC_FLAP_MM));
    const top = tray.width + 2 * board + play;
    const cover = {
        // Pacdora live outer (2026-12-26): the cover strip width does not move
        // with the board (outer length 190.3 at t=0.5 and t=3), and the spine
        // grows by two boards, not three (outer height 47.6 at t=2, 49.6 at
        // t=3). Both formulas are anchored on the t=2 DXF sizes.
        length: tray.length + play + 4.5,
        flap,
        top,
        spine: D + 2 + play + 2 * board,
        bottom: top,
    };
    const turnIn = Math.max(6, mm(params.rigid?.turnIn, 30.3));
    return {
        board,
        tray,
        cover,
        flap,
        turn: board + Math.min(turnIn, cover.length * 0.45, cover.top * 0.45),
        // Closed, the flap's free edge sits `flap` below the cover top, which rests one
        // board over the tray rim: seat the tray magnets opposite the flap's magnet marks.
        magnetUp: tray.height + board - flap + MAGNET_FROM_FLAP_EDGE,
        magnetXs: [27.5, 92, 156.5].map((x) => (x * tray.length) / 184),
        wrapOversize: { trayFloor: 0.6, coverLength: 0, coverEnd: 0, spinePaper: 30 },
    };
}

export function generateRigidFlipMagnetic(params: BoxParams): DielineResult {
    if (isFlipMagnetic360110(params)) return generateRigidFlipMagnetic360110(params);
    const s = flipMagneticSizes(params);
    const { board, tray, cover } = s;
    const inside = (v: number) => Math.max(5, v - 2 * board - FLOOR_PLAY);
    // Pacdora 36012001 lays the cover row out hard board, inside
    // wrapping, outside wrapping, and names the interior wrap without
    // the "Outside -" prefix (user screenshot 2026-12-29); the other
    // templates sharing this generator keep their measured order.
    const square36012001 = params.rigidCoreProfile === 36012001;
    const coverRow: [string, ReturnType<typeof magneticCoverBoard>][] = square36012001
        ? [
            ['Hard board paper of cover box', magneticCoverBoard(s)],
            ['Inside - Wrapping paper of cover box', magneticCoverPaper(s)],
            ['Outside - Wrapping paper of cover box', magneticCoverWrap(s)],
        ]
        : [
            ['Hard board paper of cover box', magneticCoverBoard(s)],
            ['Outside - Wrapping paper of cover box', magneticCoverWrap(s)],
            ['Inside - Wrapping paper of cover box', magneticCoverPaper(s)],
        ];
    const { panels, labels } = sheetGrid([
        [
            ['Hard board paper of interior box', magneticTrayBoard(s)],
            [square36012001 ? 'Wrapping paper of interior box' : 'Outside - Wrapping paper of interior box', magneticTrayWrap(s)],
            ...(s.noFloorLiner ? [] : [['Inside - Wrapping paper of interior box', [magneticPanelOf('liner', 'liner-floor', 'Tray Floor lining', rect(0, 0, inside(tray.length), inside(tray.width)))]] as [string, ReturnType<typeof magneticPanelOf>[]]]),
        ],
        coverRow,
    ], 30, { packRows: square36012001 });
    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: r(width), height: r(height), quantity: 1 });
    const chipboard = [
        piece('base-board', 'Tray board (one piece, V-grooved)', tray.length + 2 * tray.height, tray.width + 2 * tray.height),
        piece('lid-board', 'Cover board (one piece, V-grooved)', cover.length, cover.flap + cover.top + cover.spine + cover.bottom + (s.bottomFlap ?? 0)),
    ];
    return { ...buildDielineResult(panels, { parts: MAGNETIC_GIFT_PARTS.filter((part) => !s.noFloorLiner || part !== 'liner'), combinedSheet: true, sheetLabels: labels, bleed: 3 }), chipboard, dxfBleed: true };
}
