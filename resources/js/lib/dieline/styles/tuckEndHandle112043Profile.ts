import type { BoxParams } from '@/types/design';
import { dims } from './parts';
import { tuckEndHandleRules, type TuckEndHandleBoard } from './tuckEndHandleDrawing';

/**
 * The thickness Pacdora 112043 sets when one of these stocks is picked: its three corrugated
 * stocks all read 1 mm, and a custom paper opens at the value its menu showed (23 December 2026).
 */
export const TUCK_END_HANDLE_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1, 'corrugated-custom': 1, 'white-custom': .5, 'kraft-custom': .5, 'art-custom': .2,
};

const half = (v: number) => Math.round(v * 2 + 1e-9) / 2;

/**
 * The allowances a board draws with, read off Pacdora's DXF exports of 112043 on its 16 stocks
 * (23 December 2026). Paper: the ridge is two boards, the glue flap's stop and the slit's nicks are
 * the caliper to the nearest half millimetre (none at 0.2 mm). N and F flute draw alike; custom
 * corrugated board has wider reliefs and flap insets.
 */
export function tuckEndHandleBoard(t: number, stock?: string): TuckEndHandleBoard {
    const flute = stock ? stock.startsWith('corrugated-') : t > .8;
    const wide = stock === 'corrugated-custom';
    // Flute: half a board goes to the tenth of a millimetre in one place and not in the next, so at an odd tenth the
    // inset is 0.05 more and the relief 0.05 rounder and shallower (N-flute 300 x 150 x 250: inset 0.5 at 0.8 and
    // 1 mm, 0.55 at 0.9 mm; relief 0.5 cutting 0.2 at 0.8 and 1 mm, 0.55 cutting 0.15 at 0.9 mm; 25 December 2026).
    const odd = flute ? Math.floor(t * 5 + .5 + 1e-9) / 10 - t / 2 : 0;
    return {
        t, ridge: 2 * t, last: flute ? 1 : .5, inset: (wide ? 1 : .5) + odd, glueStop: half(t),
        relief: wide ? { r: 1 + odd, h: .3 - odd } : { r: .5 + odd, h: .2 - odd }, fit: t / 2, slitPlay: .5, slitNick: half(t),
        bleedMm: flute ? 5 : 3,
    };
}

export function tuckEndHandle112043Board(p: BoxParams): TuckEndHandleBoard {
    const { t } = dims(p);
    return tuckEndHandleBoard(t, p.measuredEditorStock);
}

/**
 * Pacdora's Info panel for 112043 at the default size, 16 stocks (23 December 2026): the inside is the
 * Manufacture size less `room`, the outside is the inside plus two walls `wall` thick, and the height
 * two boards more for the bottom's two layers. Paperboard: room 1.2 t to 0.1 mm, wall t. The three
 * corrugated stocks were read at 1 mm only: N as paperboard with a room of 1, F with a 1.2 mm wall,
 * the custom board with a room of 2 and a 1.5 mm wall; at another thickness they are the same rule in t, not a reading.
 */
export function tuckEndHandle112043Sizes(L: number, W: number, H: number, t: number, stock?: string) {
    const flute = stock ? stock.startsWith('corrugated-') : t > .8;
    const room = stock === 'corrugated-custom' ? 2 * t : flute ? Math.round(1.2 * t) : Math.round(12 * t + 1e-9) / 10;
    const wall = stock === 'corrugated-custom' ? 1.5 * t : stock === 'corrugated-f' ? 1.2 * t : t;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    return {
        inner: size(L - room, W - room, H - room),
        knife: size(L, W, H),
        outer: size(L - room + 2 * wall, W - room + 2 * wall, H - room + 2 * wall + 2 * t),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}
const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;

/**
 * The box's own sizes as Pacdora's Details panel names them, each one out of the drawing's rules.
 * At the default (120.6 x 60.6 x 200.6 mm, 0.5 mm) they are the panel's numbers of 23 December 2026:
 * glue 16 (GT 15), snap-lock 16 (S1 0, K3 15.8, MT 15, MR 4, MR1 0, BR 0.5, RY 0.3), gable top 67
 * (T 5, R 13, SD 1), thumb cut 22 (Y 11, SP 13), handle 72.5 (SW 17, R1 5.5, SP1 33.5), bleed 3.
 * The panel was read at that size and board only.
 */
export function tuckEndHandle112043Details(p: BoxParams) {
    const { L, D: H, ...size } = dims(p);
    // Pacdora draws a width above the length as the length.
    const W = Math.min(size.W, L);
    const board = tuckEndHandle112043Board(p), rules = tuckEndHandleRules(L, W, H, board);
    const clean = (v: number) => Math.round(v * 1e4) / 1e4;
    return {
        L, W, H, board, rules,
        values: {
            glue: rules.glue, glueAngle: 15,
            // K3: how far a dust flap reaches below the ear of lock flap 1 that it lies on.
            notchDepth: rules.lock, shoulder: 0, sideTab: clean(rules.dust - rules.ears[0]), autoAngle: 15, sideTabRadius: rules.lockR, tongueRadius: 0,
            baseRadius: board.relief.r, baseRaise: clean(board.relief.r - board.relief.h),
            roof: rules.roof, tuckAngle: 5, tuckRadius: rules.tuckR, ridge: board.ridge,
            thumbWidth: 2 * rules.thumbR, thumbDepth: rules.thumbR, lockOffset: rules.thumbDrop,
            // SP1: the slot's foot above the roof crease, less the ridge.
            handleWidth: rules.slotW, handleHeight: rules.slotH, handleRadius: rules.slotR, handleTop: clean(rules.notch - board.ridge),
            bleed: board.bleedMm,
        },
    };
}
