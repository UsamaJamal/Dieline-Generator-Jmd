import type { BoxParams } from '@/types/design';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';
import { tuckEndHandleRules, type TuckEndHandleBoard } from './tuckEndHandleDrawing';

/**
 * The thickness Pacdora 112043 sets when one of these stocks is picked: its three corrugated
 * stocks all read 1 mm, and a custom paper opens at the value its menu showed (23 December 2026).
 */
export const TUCK_END_HANDLE_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1, 'corrugated-custom': 1, 'white-custom': .5, 'kraft-custom': .5, 'art-custom': .2,
};

/** The size the page opens at, and the one its stocks' DXF files were exported at (mm). */
const DEFAULT_SIZE = [120.6, 60.6, 200.6];
/**
 * Custom corrugated board of 1 mm has wider reliefs, room and walls only on the drawing Pacdora shows when it is picked:
 * once its thickness or a size is typed it is the N-flute drawing (120.6 x 60.6 x 200.6 after 0.98 mm, 300 x 150 x 250;
 * the material field itself turns to N-flute at a new size), 29 December 2026. So it is its own drawing at the default
 * size, as exported, and N-flute's at every other, like F-flute and this board on 11208301.
 */
const drawnWide = (stock: string | undefined, t: number, size: number[]) =>
    stock === 'corrugated-custom' && Math.abs(t - 1) < .0013 && size.every((v, i) => Math.abs(v - DEFAULT_SIZE[i]) < .006);

const half = (v: number) => Math.round(v * 2 + 1e-9) / 2;

/**
 * The allowances a board draws with, read off Pacdora's DXF exports of 112043 on its 16 stocks
 * (23 December 2026). Paper: the ridge is two boards, the glue flap's stop and the slit's nicks are
 * the caliper to the nearest half millimetre (none at 0.2 mm). N and F flute draw alike; custom
 * corrugated board has wider reliefs and flap insets at the default size (see drawnWide).
 */
export function tuckEndHandleBoard(t: number, stock?: string, wide = false): TuckEndHandleBoard {
    const flute = stock ? stock.startsWith('corrugated-') : t > .8;
    // Flute: a flap's inset and a relief's radius are half of Pacdora's room for the board: 0.5 at 0.8 and 0.81 mm, 0.55 at
    // 0.84, 0.85, 0.86, 0.89 and 0.9, and 0.5 again at 0.91, 0.92, 0.94, 0.95, 0.96, 0.99 and 1 mm (25 x 25 x 25 and
    // 300 x 150 x 250; 25 and 28 December 2026). The relief cuts 0.2 into the wall, 0.15 where its radius is 0.55.
    const odd = flute && t <= .9 + 1e-9 ? Number(Math.max(0, lidFit(t) / 2 - .5).toFixed(6)) : 0;
    // Custom white paperboard at 0.2 to 0.8 mm (120.6 x 60.6 x 200.6 and 300 x 150 x 250, 28 December 2026): wall 4 is 0.5
    // narrower up to 0.59 mm and 1 from 0.6, as on Pacdora 11208301.
    return {
        t, ridge: 2 * t, last: flute || t >= .6 - 1e-9 ? 1 : .5, inset: (wide ? 1 : .5) + odd, glueStop: half(t),
        relief: wide ? { r: 1 + odd, h: .3 - odd } : { r: .5 + odd, h: .2 - odd }, fit: t / 2, slitPlay: .5, slitNick: half(t),
        bleedMm: flute ? 5 : 3,
    };
}

export function tuckEndHandle112043Board(p: BoxParams): TuckEndHandleBoard {
    const { L, W, D, t } = dims(p);
    return tuckEndHandleBoard(t, p.measuredEditorStock, drawnWide(p.measuredEditorStock, t, [L, W, D]));
}

/**
 * Pacdora's Info panel for 112043 at the default size, 16 stocks (23 December 2026): the inside is the
 * Manufacture size less `room`, the outside is the inside plus two walls `wall` thick, and the height
 * two boards more for the bottom's two layers. The room is Pacdora's own for a board, the same as in the drawing: 0.3 at
 * 0.3 mm, 0.9 at 0.7 mm (custom white) and 1.1 at 0.9 mm (custom corrugated, 300 x 60 x 100, 28 December 2026), 1 at 1 mm;
 * the wall is t. At 1 mm F-flute has a 1.2 mm wall and the custom board, as picked, a room of 2 and a 1.5 mm wall.
 */
export function tuckEndHandle112043Sizes(L: number, W: number, H: number, t: number, stock?: string) {
    const wide = drawnWide(stock, t, [L, W, H]);
    const room = wide ? 2 * t : t > .9 + 1e-9 ? Math.max(1, Math.floor(t / .75 + 1e-9)) : lidFit(t);
    const wall = wide ? 1.5 * t : stock === 'corrugated-f' ? 1.2 * t : t;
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
