import { isFlipMagnetic360110 } from './flipMagnetic';
import type { BoxParams } from '../../types/design';
import { toMm } from './geometry';
import { deepSquareLid36018007, jewelry36018003 } from './styles/vslotCover';

/**
 * Rigid templates whose board-thickness range and outer dimensions were read
 * live on Pacdora (2026-12-26, default size, Manufacture dimensions, board
 * thickness changed and the Outer dimensions read back):
 *
 *   36021001  t=0.5 188.3x139.3x106.3   t=4 190.3x143.3x110.3
 *   36011001  t=0.5 190.3x109.3x47.3    t=4 192.3x113.3x51.3
 *   36601008  t=0.5 183.95x123.95x56.45 t=4 197.95x137.95x63.45 (knife data 2026-12-30, all boards)
 *   36018007  t=0.5 and t=5 both Outer 230.3x220.3x110.3
 *   36201105  t=0.5 171.8x130.8x35.8    t=4 175.3x130.8x35.8
 *   360210    t=0.5 307.3x90.3x90.3     t=4 309.3x94.3x94.3
 *   36601009  t=0.5 183.95x103.95x41.45 t=4 197.95x117.95x48.45
 *   36101109  t=0.5 190.3x135.3x47.6    t=3 190.3x137.3x49.6
 *
 * For four of them the t=0.5 outer is exactly the t=2 (default board) outer:
 * Pacdora's outer derivation floors the board at the 2 mm default there, so
 * the formulas below use max(t, 2) for those templates. 36201105, 36601008 and 36601009
 * shrink below the default, and 36018007's outer does not move with the
 * board at all. Sheet geometry below t=2 on the floored templates is not
 * live-verified; only the outer reading is.
 */
export type RigidTemplateId = 36021001 | 36011001 | 36601008 | 36018007 | 36201105 | 360210 | 36601009 | 36101109 | 36018006 | 36208001 | 36012001 | 36010101 | 36010102 | 36201104 | 36018003 | 36101101 | 360120;

export function rigidTemplateId(params: Pick<BoxParams, 'style' | 'rigidCoreProfile' | 'rigid'>): RigidTemplateId | null {
    switch (params.style) {
        case 'drawer-gift-36021001': return 36021001;
        case 'rigid-open-gift': return 36011001;
        case 'rigid-half-center-open': return 36208001;
        case 'rigid-lid-base': return params.rigidCoreProfile === 36601008 ? 36601008 : null;
        case 'rigid-shoulder': return params.rigidCoreProfile === 36018007 ? 36018007 : params.rigidCoreProfile === 360120 ? 360120 : null;
        case 'rigid-drawer': return params.rigidCoreProfile === 36201105 ? 36201105 : params.rigidCoreProfile === 36201104 ? 36201104 : null;
        case 'long-sleeve-drawer': return 360210;
        case 'lotion-lid-36601009': return 36601009;
        case 'rigid-flip-magnetic': return isFlipMagnetic360110(params) ? null : params.rigidCoreProfile === 36012001 ? 36012001 : params.rigidCoreProfile === 36101101 ? 36101101 : 36101109;
        case 'rigid-book': return params.rigidCoreProfile === 36010101 ? 36010101 : params.rigidCoreProfile === 36010102 ? 36010102 : null;
        case 'rigid-vslot-frame': return params.rigidCoreProfile === 36018003 ? 36018003 : 36018006;
        default: return null;
    }
}

/**
 * Board thickness Pacdora allows on the template, mm. The live sweep reached
 * 0.5 and 4 mm on most, 5 mm on 36018007 and at least 3 mm on 36101109
 * (above 3 there is unverified, so the range stops at the measured point).
 */
export function rigidThicknessRange(params: Pick<BoxParams, 'style' | 'rigidCoreProfile' | 'rigid'>): { min: number; max: number } | null {
    const id = rigidTemplateId(params);
    if (!id) return null;
    if (id === 36018007) return { min: 0.5, max: 5 };
    // 36018006: custom board seen live from 0.5 to 1 mm (default 1).
    if (id === 36018006) return { min: 0.5, max: 1 };
    if (id === 36101109) return { min: 0.5, max: 3 };
    // New10-A (2026-12-29): ranges inferred from the min/max DXF downloads
    // at 36012001 (0.5-4), 36010101 (0.5-3) and 36010102 (0.5-5); the live
    // Pacdora UI range was not confirmed for these three.
    if (id === 36010101) return { min: 0.5, max: 3 };
    if (id === 36010102) return { min: 0.5, max: 5 };
    // New10-B (2026-12-28): ranges inferred from the min/max DXF downloads
    // at 36201104 (0.5-5), 36018003 (0.5-3) and 36101101 (0.5-4); the live
    // Pacdora UI range was not confirmed for these three.
    if (id === 36201104) return { min: 0.5, max: 5 };
    if (id === 36018003) return { min: 0.5, max: 3 };
    // 360120: min/max DXFs downloaded at 0.5 and 5 mm board (2026-12-28);
    // the live UI range was not confirmed.
    if (id === 360120) return { min: 0.5, max: 5 };
    return { min: 0.5, max: 4 };
}

export type RigidOuter = { length: number; width: number; depth: number };

/** Outer dimensions in mm for the template at its entered size and board. */
export function rigidOuterDimensions(params: BoxParams): RigidOuter | null {
    const id = rigidTemplateId(params);
    if (!id) return null;
    const L = toMm(params.length, params.unit);
    const W = toMm(params.width, params.unit);
    const D = toMm(params.depth, params.unit);
    const board = toMm(params.rigid?.boardThickness ?? params.thickness, params.unit);
    const clearance = params.rigid?.lidClearance === undefined ? undefined : toMm(params.rigid.lidClearance, params.unit);
    // Templates whose outer reading floors the board at the 2 mm default.
    const floored = Math.max(board, 2);
    const r = (v: number) => Math.round(v * 100) / 100;
    const outer = (length: number, width: number, depth: number): RigidOuter =>
        ({ length: r(length), width: r(width), depth: r(depth) });
    switch (id) {
        // Drawer case: one board in the length, two across width and height.
        case 36021001: return outer(L + 1.3 + floored, W + 2.3 + 2 * floored, D + 2.3 + 2 * floored);
        // Cover strip: one board in the length, two across face and spine.
        case 36011001: return outer(L + 4.3 + floored, W + 1.3 + 2 * floored, D + 1.3 + 2 * floored);
        // Telescopic lid & base: base walls, clearance and lid walls across
        // length/width; floor and lid boards in the height.
        case 36601008:
        case 36601009: {
            const c = (clearance ?? 1.4) + 0.55;
            return outer(L + c + 4 * board, W + c + 4 * board, D + 0.45 + 2 * board);
        }
        // Shoulder box: the outer is the entered footprint plus wrap, and the
        // full stacked height; neither moves with the board. 25 mm, stored with
        // every box, stands for Pacdora's own lid depth.
        case 36018007: {
            const stored = params.rigid?.lidDepth === undefined ? 25 : toMm(params.rigid.lidDepth, params.unit);
            const lidDepth = Math.abs(stored - 25) < 0.01 ? deepSquareLid36018007(D) : stored;
            const shoulder = params.rigid?.shoulderHeight === undefined ? 23 : toMm(params.rigid.shoulderHeight, params.unit);
            return outer(L + 0.3, W + 0.3, D + lidDepth + shoulder + 2.3);
        }
        // Sleeve drawer: sleeve cross-section is fixed by the entered size;
        // only the drawer front board adds to the length.
        case 36201105: return outer(L + 1.3 + board, W + 0.8, D + 0.8);
        // Long sleeve drawer: drawer end board in the length, sleeve walls
        // across width and height.
        case 360210: return outer(L + 1.3 + floored, W + 2.3 + 2 * floored, D + 2.3 + 2 * floored);
        // Flip magnetic cover: strip width fixed, face and spine grow with
        // two boards.
        case 36101109: return outer(L + 6.3, W + 1.3 + 2 * floored, D + 3.45 + 2 * floored);
        // Square jewelry: two identical halves close rim to rim over the
        // interior frame; the outer is the wrap face across and two wrap
        // walls high. Read off the DXF construction, not a live reading.
        case 36018006: return outer(L + 0.7, W + 0.7, 2 * (D + 0.3));
        // Half-center-open doors (36208001): outer read at the 2 mm default
        // board only (134.3 x 104.3 x 49.3 at 130 x 100 x 45); other boards
        // follow the two-boards-plus-wrap formula, unverified live. The
        // thickness range is the rigid pattern, also unverified live.
        case 36208001: return outer(L + 0.3 + 2 * board, W + 0.3 + 2 * board, D + 0.3 + 2 * board);
        // New10-A outer readings are inferred from the DXF sheet geometry,
        // not live Pacdora readings (see the new10-a doc).
        case 36012001: return outer(L + 6 + Math.max(0, 2 * board - 6), W + 1.5 + 2 * board, D + 1.5 + 2 * board);
        case 36010101:
        case 36010102: return outer(Math.max(L + 6, L + 2 * board), W + 3 + Math.max(0, 2 * board - 8), D + 6);
        // New10-B outer readings are inferred from the DXF sheet geometry,
        // not live Pacdora readings (see the new10-b doc).
        case 36201104: return outer(L + 3.6 + (board - 2), W + 6.3 + 2 * (board - 2), D + 6.3 + 2 * (board - 2));
        case 36101101: return outer(L + 6, W + 1.5 + 2 * board, D + 1.5 + 2 * board);
        // Read from Pacdora's knife data 2026-12-30 (34 sizes and boards).
        case 36018003: return outer(L + 0.3, W + 0.3, D + jewelry36018003(D, board).lidDepth + 10.3);
        // 360120 shoulder/neck: outer inferred from the DXF wrap face
        // (entered footprint + 0.7 wrap) and the full-depth tray wall;
        // not a live Pacdora Info reading.
        case 360120: return outer(L + 0.7, W + 0.7, D + 0.45);
    }
}
