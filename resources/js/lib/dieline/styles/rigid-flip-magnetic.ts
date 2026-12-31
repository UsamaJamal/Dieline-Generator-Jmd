import type { BoxParams, ChipboardPiece, DielineResult } from '../../../types/design';
import { rect, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { isFlipMagnetic360110 } from '../flipMagnetic';
import { dims } from './parts';
import { generateRigidFlipMagnetic360110 } from './rigid-flip-magnetic-360110';
import {
    flipMagneticCorner,
    flipMagneticDrawnSize,
    flipMagneticMagnets,
    flipMagneticMarks,
    flipMagneticRound,
    flipMagneticSideInset,
    flipMagneticWrapWall,
} from './flipMagnetic36101109Rules';
import { isTallTray, tallTrayWrap } from './tallTrayWrap';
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

/** The front flap stored with every box as it opens (mm): it stands for Pacdora's own at the size and board. */
export const FLIP_MAGNETIC_FLAP_MM = 44.65;
/** The floor paper is this much smaller than the room for it (mm), as on 36101102. */
const FLOOR_PLAY = 1;

export type FlipMagneticSizes = MagneticGiftSizes & { flap: number };

/** 36012001's cover paper is cut this far off its corners (mm), by half millimetres of board up to 1, 1.5, 2 ... 5: read at every 0.1 mm. */
const MITRE = [5.6, 6.4, 7, 7.8, 8.5, 9.2, 10.2, 11, 11.8];
const squareMagneticMitre = (board: number) => MITRE[Math.min(MITRE.length - 1, Math.max(0, Math.ceil(2 * board - 1e-4) - 2))] * Math.SQRT1_2;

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
 * The rules below are read from Pacdora's knife data at 127 sizes and
 * boards (2026-12-30, fixtures/dielines/knife-36012001.json).
 */
export function squareMagnetic36012001Sizes(params: BoxParams): FlipMagneticSizes {
    const { L, W, D, t } = dims(params);
    const mm = (v: number | undefined, fallback: number) =>
        v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit);
    const board = mm(params.rigid?.boardThickness, t || 2);
    const tray = { length: L, width: W, height: D };
    // Whole millimetres: each front flap stops short of the middle of the front.
    const usual = Math.ceil(D / 2 + board - 4.7 - 1e-4);
    // Its magnets lie 30 mm under the rim, 14 on a low box (one was read, 54 mm high). Where the flap has no room for
    // them it goes on to the middle, and they lie as far down as they can.
    const low = D < 60;
    const sunk = low ? 14 : 30;
    const crowded = usual - board - 0.15 - sunk < 5.35 - 1e-4;
    const flap = crowded ? D / 2 : usual;
    const main = W + 1.5 + 2 * board;
    const cover = { length: L + 6 + Math.max(0, 2 * board - 6), flap, top: main, spine: D + 1.5 + 2 * board, bottom: main };
    const linerFlap = flap - board - 0.15;
    const magnetDown = Math.min(sunk, linerFlap - 5.35);
    return {
        board, tray, cover, flap,
        turn: Math.min(low ? 25 : 30, D / 2),
        endTurn: 20,
        bottomFlap: Math.min(usual, D - usual),
        short: L >= 200 - 1e-4 ? 30 : 20,
        magnetUp: D - magnetDown,
        // Two magnets half the length and 5 mm apart, in whole millimetres; one on a short box.
        magnetXs: L < 100 ? [L / 2] : [-1, 1].map((side) => L / 2 + (side * Math.floor(L / 2 + 5.5 + 1e-4)) / 2),
        magnetFromEdge: linerFlap - magnetDown,
        coverLiner: { width: cover.length - 6, flap: linerFlap, top: W + 1.2 },
        noFloorLiner: true,
        noFrontCover: true,
        exactWrap: { ear: Math.min(20, Math.max(10, Math.round(W / 6 + 1e-6))), mitre: squareMagneticMitre(board) },
        noCornerWaste: true,
        fullGrooves: true,
        wrapOversize: { trayFloor: 0.7, coverLength: 0.3, coverEnd: 0, spinePaper: 30, trayWall: 0.5, rimExtra: 0.1, face: 0.3 },
    };
}

/**
 * Flip top square magnetic box (Pacdora 36101101), 200 x 200 x 100 mm Manufacture, board 2 mm, six sheets.
 *
 * Pacdora draws it by the rules of 36101109 (flipMagnetic36101109Rules.ts), only its stored depth is the whole height of
 * the tray and not a board less: read through its knife data on 2026-12-30 (fixtures/dielines/knife-36101101.json). The
 * front flap is the full front, D + 0.5 + board, and is derived, never read from rigid.lidDepth: a seeded 102.5 froze it
 * when the board or the depth changed.
 */
export function flipTopSquare36101101Sizes(params: BoxParams): FlipMagneticSizes {
    return flipCoveredSizes(params, dims(params).D, undefined);
}

export function flipMagneticSizes(params: BoxParams): FlipMagneticSizes {
    if (params.rigidCoreProfile === 36012001) return squareMagnetic36012001Sizes(params);
    if (params.rigidCoreProfile === 36101101) return flipTopSquare36101101Sizes(params);
    const { D, t } = dims(params);
    const board = params.rigid?.boardThickness === undefined ? t || 2 : toMm(params.rigid.boardThickness, params.unit);
    // The stored depth is the inside one: a board less than Pacdora's Manufacture height.
    return flipCoveredSizes(params, Math.round((D + board) * 1e4) / 1e4, params.rigid?.lidDepth);
}

/** The flip-top magnetic boxes 36101109 and 36101101, by the tray board's height outside and the front flap the user set. */
function flipCoveredSizes(params: BoxParams, height: number, lidDepth: number | undefined): FlipMagneticSizes {
    const { L: length, W: width, t } = dims(params);
    const mm = (v: number | undefined, fallback: number) =>
        v === undefined || v === null || Number.isNaN(Number(v)) ? fallback : toMm(Number(v), params.unit);
    /** A setting stored with every box as it opens stands for Pacdora's own value at the size and board. */
    const own = (v: number | undefined, stored: number) => (v === undefined || Math.abs(mm(v, stored) - stored) < 0.01 ? undefined : mm(v, stored));
    const board = mm(params.rigid?.boardThickness, t || 2);
    const { L, W, H } = flipMagneticDrawnSize(length, width, height);
    const tray = { length: L, width: W, height: H };
    const play = own(params.rigid?.lidClearance, 1.5) ?? 1.5;
    const flap = Math.max(5, own(lidDepth, FLIP_MAGNETIC_FLAP_MM) ?? H + 0.5 + board);
    const top = W + play + 2 * board;
    const cover = { length: L + 4.5 + play, flap, top, spine: H + play + 2 * board, bottom: top };
    const radius = flipMagneticRound(board);
    // Up to the middle of the cover; the ends' stop 0.8 mm past the tray's height.
    const turn = Math.min(board + (own(params.rigid?.turnIn, 30.3) ?? 30), (cover.length + 0.6) / 2);
    return {
        board,
        tray,
        cover,
        flap,
        turn,
        endTurn: Math.min(turn, H + 0.8, flap),
        magnetUp: Math.min(22.5, H / 2),
        magnetXs: flipMagneticMagnets(L),
        coverMarkXs: flipMagneticMarks(L, cover.length),
        magnetFromEdge: Math.min(22.5, H / 2) - 8.5,
        bridge: Math.min(4, 2 * board),
        reliefRadius: radius,
        sideInset: flipMagneticSideInset(board),
        earTabDepth: board,
        corner: flipMagneticCorner(H, board),
        // Pacdora prints the wrap's floor to a tenth, as binary numbers round it.
        wrapOversize: { trayFloor: 0.7, trayFloorWidth: Number((W + 0.7).toFixed(1)) - W, trayWall: flipMagneticWrapWall(H) - H, coverLength: 0.6, coverEnd: 0.3, spinePaper: Math.min(30, cover.spine - board) },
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
            [square36012001 ? 'Wrapping paper of interior box' : 'Outside - Wrapping paper of interior box', s.corner && isTallTray(tray.length, tray.width, tray.height) ? tallTrayWrap({ L: tray.length, W: tray.width, H: tray.height, board }) : magneticTrayWrap(s)],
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
