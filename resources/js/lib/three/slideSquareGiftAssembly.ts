import { Quaternion, Vector3 } from 'three';
import type { DielineResult } from '../../types/design';
import { SLIDE_SQUARE_GIFT_STEPS } from '../dieline/styles/slide-square-gift';
import type { AssemblyPiece } from './assembly';
import { foldedBounds } from './foldShape';

/**
 * The slider of the slide square gift box (Pacdora 16302001), as Pacdora's own 3D view shows it (looked at on
 * 25 December 2026 at 69 x 69 x 138 and 100 x 100 x 138): the cross-shaped piece is a lid. Closed, the scalloped piece
 * stands on the ground as a square box with its walls' petals upright, and the lid is down over it, its top on the
 * petals' tips, so that the box shows under the lid's rim (a lid of 105 over a box of 138 leaves 33). Opening, the lid
 * slides straight up off it; the box stands with its petals up for most of the slider and falls open flat at the end.
 * Pacdora's view shows no lid from about three quarters down; ours keeps it above the box.
 */
export const SLIDE_SQUARE_GIFT_SHOW = {
    /** Slider share over which the flat scalloped piece becomes the standing box. */
    box: 0.3,
    /** Slider share over which the lid comes down over it: a quarter of the way up at 0.87, seated from 0.95. */
    lid: [0.7, 0.95] as const,
    /** How far the lid's rim hovers above the petals' tips when it is off, mm. */
    hover: 10,
};
/** The scalloped piece's own fold as a standing box: walls up, fans pleated and laid on the walls, their petals turned in, the walls' petals upright. */
export const SLIDE_SQUARE_GIFT_STANDING = SLIDE_SQUARE_GIFT_STEPS.fanPetals[1];

const pieces = new WeakMap<DielineResult, Record<string, DielineResult>>();
/** A piece of the sheet, its panels where they are on it (the artwork is the whole sheet's). */
function piece(result: DielineResult, part: string): DielineResult {
    let own = pieces.get(result);
    if (!own) pieces.set(result, (own = {}));
    return (own[part] ??= { ...result, panels: result.panels.filter((panel) => panel.part === part) });
}

/** The scalloped piece's own fold for a slider position. */
export function slideSquareGiftFold(p: number): number {
    return SLIDE_SQUARE_GIFT_STANDING * Math.min(1, Math.max(0, p) / SLIDE_SQUARE_GIFT_SHOW.box);
}

export function slideSquareGiftAssembly(result: DielineResult, p: number, board: number): AssemblyPiece[] {
    const none = new Quaternion();
    // The lid is the tray turned over: its floor on top, its walls hanging down.
    const over = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
    const lid = piece(result, 'tray'), box = piece(result, 'insert');
    const standing = foldedBounds(box.panels, SLIDE_SQUARE_GIFT_STANDING, none), middle = standing.getCenter(new Vector3());
    const boxAt: [number, number, number] = [-middle.x, board - standing.min.y, -middle.z];
    const tips = boxAt[1] + standing.max.y;
    const turned = foldedBounds(lid.panels, 1, over), centre = turned.getCenter(new Vector3());
    const smooth = (v: number) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
    const [from, to] = SLIDE_SQUARE_GIFT_SHOW.lid;
    // Off, its rim is clear of the petals' tips; down, its floor lies on them.
    const lift = (1 - smooth((p - from) / (to - from))) * (turned.max.y - turned.min.y + SLIDE_SQUARE_GIFT_SHOW.hover);
    return [
        { key: 'tray', surface: 'main', result: lid, fold: 1, orientation: over, position: [-centre.x, tips + board + 0.3 - turned.max.y + lift, -centre.z] },
        { key: 'insert', surface: 'main', result: box, fold: slideSquareGiftFold(p), orientation: none, position: boxAt },
    ];
}
