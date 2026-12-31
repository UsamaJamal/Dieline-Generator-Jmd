import type { Pt } from '../../../types/design';
import { pt } from '../geometry';
import { telescopeWrapFit } from './telescopeWrap';

/**
 * How Pacdora draws the open gift box 36011001 at a size and greyboard: read through its editor's knife data on
 * 2026-12-30 at 128 sizes and boards (0.5 to 5 mm), see fixtures/dielines/knife-36011001.json. All lengths are
 * millimetres; "straight" is the upright part of the cover's flap under its peak.
 */
export function openGiftSizes(L: number, W: number, D: number, t: number) {
    const coverL = L + Math.max(6, 2 * t);
    const face = W + 2 * t + 1;
    // The cover's flap is as high as the tray and a millimetre: half of it straight, in whole millimetres and 20 at
    // least, the rest a peak no higher than half the cover's face.
    const flap = D + 1;
    const peak = Math.min(flap - Math.max(20, Math.floor(flap / 2 + 0.5 + 1e-6)), face / 2);
    const small = Math.min(L, W);
    return {
        coverL, face, spine: D + 2 * t + 1, peak, straight: flap - peak,
        /** The tray wrap's glue flaps, and its turn-in under the board's own thickness. */
        glue: Math.min(L >= 200 - 1e-4 ? 20 : 15, Math.floor(Math.min(small, D) / 2 + 1e-4)),
        ear: Math.min(20, Math.floor(small / 3 + 0.5 + 1e-6)),
        /** The cover wrap's turn-in at its sides and bottom; round the peak it is always OPEN_GIFT_PEAK_TURN_IN. */
        coverTurnIn: Math.min(20, Math.floor(face / 2 + 1e-4)),
        linerTurnIn: Math.min(30, D + 1 + t),
        groove: t + 0.1,
    };
}

export const OPEN_GIFT_PEAK_TURN_IN = 20;

/** No magnets in a tray under this height: none at 34.7 mm, there at 36.3. The step itself lies between the two. */
export const OPEN_GIFT_MAGNET_HEIGHT = 35;

/**
 * How far above its crease the cover flap's magnet sits. 7.5 mm under the peak's foot, 17.5 to 25 mm; on a much
 * longer straight part, half way up. Read at 53 mm (25) and at 72.5 (36): where between them the last begins is not known.
 */
export const openGiftMagnetAt = (straight: number): number =>
    (straight > 60 ? Math.round(straight / 2) : Math.min(25, Math.max(17.5, straight - 7.5)));

/** The leg of the little step at the peak's foot: the board, but one tenth less at the boards where Pacdora loses it to rounding. */
export const openGiftFootStep = (t: number): number =>
    ([0.7, 1.9, 2.3, 2.9, 3.3, 4.1, 4.3].some((board) => Math.abs(board - t) < 1e-4) ? t - 0.1 : t);

/** The tray wrap's ears start this far under the wall's crease. */
export const openGiftEarStart = (t: number): number => (t >= 5 - 1e-4 ? 1.5 : telescopeWrapFit(t).turnInStep);

/**
 * Half of the slot between two turn-ins, from the free edge down to its round end. x is measured from the walls' crease and
 * y up from the turn-in's. The round end is a circle; the slanting side touches it, aimed at as far up from the end as the
 * slot is half wide, and changes course on the crease at `fold` for the slot's upright side. Pacdora draws the round as quadratics.
 */
export function openGiftSlot(t: number, fold: number) {
    const { slotHalf: w, reliefR: R, slotTip: tip } = telescopeWrapFit(t);
    const v = pt(w, w - R);
    const far = v.x ** 2 + v.y ** 2;
    const k = Math.sqrt(far - R * R);
    const touch = pt((R / far) * (R * v.x + k * v.y), tip + R + (R / far) * (R * v.y - k * v.x));
    const slope = touch.x / (tip + R - touch.y);
    const alongX = (y: number) => touch.x + (y - touch.y) / slope;
    const handle = alongX(tip);
    const round: Pt[] = Array.from({ length: 8 }, (_, i) => (i + 1) / 8)
        .map((u) => pt(touch.x * (1 - u) ** 2 + 2 * handle * u * (1 - u), touch.y * (1 - u) ** 2 + tip * (1 - (1 - u) ** 2)));
    const onFold = pt(alongX(fold), fold);
    return { half: w, tip, onFold, points: [pt(w, tip + 2 * R), onFold, touch, ...round] };
}
