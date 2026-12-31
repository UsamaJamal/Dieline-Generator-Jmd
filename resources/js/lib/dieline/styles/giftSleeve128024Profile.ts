import type { BoxParams, FlapKey } from '@/types/design';
import { GIFT_SLEEVE_ANGLE, giftSleeve128024Board, giftSleeve128024Rules } from './giftSleeve128024Drawing';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';

/** Pacdora 128024 as its editor opens it: Manufacture size, 350 g white paperboard (read 30 December 2026). */
export const giftSleeve128024 = { length: 200.6, width: 110.6, depth: 50.6, thickness: .5, unit: 'mm' as const };

/** The board a stock of its own weight or a freshly picked custom stock is drawn with. Read: custom corrugated opens at 1.5 mm. */
export const GIFT_SLEEVE_128024_CALIPER: Record<string, number> = { 'corrugated-custom': 1.5 };

/**
 * The smallest and largest typed size (Pacdora's own form, 1 and 9999 typed in each field): 60, 40 and 20 and the board's
 * room (read at 0.2, 0.5, 1 and 1.5 mm: 60.2 x 40.2 x 20.2 to 62 x 42 x 22), and 2000 each way (read at 0.5 and 2 mm). The width is never drawn above the length, nor the height above the width.
 */
export const GIFT_SLEEVE_128024_LEAST = { length: 60, width: 40, depth: 20 };
export const GIFT_SLEEVE_128024_MOST = 2000;

/** What the boards add to the outside beside the sleeve's room: 0.2, 0.4 and 1 mm on 0.2, 0.5 and 1 or 1.5 mm. */
export const giftSleeve128024Over = (own: number) => 2 * own - lidFit(own);
/**
 * As Outer a length or width typed is taken down to its least and that, to the tenth of a millimetre: 40.2 and 60.2 on 0.27 mm paper, 40.3 and 60.3 on
 * 0.42, 40.4 and 60.4 on 0.5 and 0.55, 41.4 on F-flute (31 December 2026). Rounded, not cut off: 40.3 and 60.3 on 0.33 mm kraft, the one board where that is another number.
 */
export const giftSleeve128024LeastOver = (own: number) => Math.round(giftSleeve128024Over(own) * 10) / 10;

/** What a typed size breaks of Pacdora's side-to-side limits, as messages for the customer. */
export function giftSleeve128024Limits(p: BoxParams): string[] {
    const { L, W, D } = dims(p), near = 0.005, out: string[] = [];
    if (W > L + near) out.push('For this box the width must not be greater than the length.');
    if (D > W + near) out.push('For this box the height must not be greater than the width.');
    return out;
}

/** A box of this length or less is cut in 1 mm board whatever thicker one is picked. Only the Outer mode goes down to it (read on E- and F-flute: 60 and 60.1 to 61 mm, 31 December 2026). */
const THIN_LENGTH = 60;

/**
 * The size, the board and the drawing's own rules, with every number of Pacdora's Details panel. `own` is the thickness of the board
 * picked, of which a very short box keeps the room.
 */
export function giftSleeve128024Details(p: BoxParams) {
    const { L, W, D: H, t: own } = dims(p), t = L <= THIN_LENGTH + 1e-6 ? Math.min(own, 1) : own;
    const board = giftSleeve128024Board(W, t, p.measuredEditorStock, own), rules = giftSleeve128024Rules(L, W, H, board);
    return {
        L, W, H, own, board, rules,
        values: {
            dust: rules.dust, dustNX: board.cornerGap, dustR: board.cornerRadius,
            wing: rules.arm, hookRadius: rules.tip, hookLength: rules.slot, hookTopRadius: rules.footRadius, hookHeight: rules.hook, slotRadius: rules.hookRadius,
            outerLength: L + board.play + t, outerWidth: W + board.play, outerHeight: H + board.play, tabStep: board.play,
            glue: rules.glue, glueAngle: GIFT_SLEEVE_ANGLE,
            lock: rules.lock, lockNotch: rules.lockDepth, lockRadius: rules.lockRadius, slotDepth: board.slotDepth,
            tab: board.tab, shoulder: board.rim, foldOffset: t, bleed: board.bleedMm,
        },
    };
}

/**
 * Inner, Manufacture and outer size as the Info tab gives them: 180 x 90 x 50 and 203.5 x 113 x 53 mm at the default
 * size, a board's room (`fit`) less than the tray inside and two boards less that room more than the sleeve outside.
 * `held`: what stands in Details. The inside goes by its Inner side panel width (15 mm held on 0.5 mm paper, 10 on E-flute) and the outside by its
 * SD1, the room round the tray (1, 1.5, 2 and 2.5 at two sizes on paper and on E-flute): as Outer the sleeve stays and the tray moves (31 December 2026).
 */
export function giftSleeve128024Sizes(p: BoxParams, held?: Partial<Record<FlapKey, number>>) {
    const { L, W, H, own, board, values: v } = giftSleeve128024Details(p), { t, fit } = board, rim = held?.shoulder ?? board.rim;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    const over = giftSleeve128024Over(own) + (held?.tabStep ?? v.tabStep) - v.tabStep;
    return {
        inner: size(L - 2 * rim - fit, W - 2 * rim - fit, H - fit),
        knife: size(L, W, H),
        outer: size(v.outerLength + over, v.outerWidth + over, v.outerHeight + over),
        foldOffset: t,
    };
}
const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;
