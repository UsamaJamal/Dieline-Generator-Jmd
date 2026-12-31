import type { BoxParams } from '@/types/design';
import { dims } from './parts';
import { flipTopFolioBoard, flipTopFolioRules, type FlipTopFolioBoard } from './flipTopFolioDrawing';

/**
 * The thickness Pacdora 156260 sets when one of these stocks is picked (its menu at 211 x 302 x 62 mm,
 * 23 December 2026). BE-flute reads as C-flute, custom corrugated board as E-flute; the custom papers open
 * at 0.5, 0.5 and 0.2 mm. The range a custom thickness can take was not read.
 */
export const FLIP_TOP_FOLIO_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5,
    'corrugated-custom': 1.5, 'white-custom': .5, 'kraft-custom': .5, 'art-custom': .2,
};

export function flipTopFolio156260Board(p: BoxParams): FlipTopFolioBoard {
    const { t } = dims(p);
    return flipTopFolioBoard(t, p.measuredEditorStock);
}

/**
 * Has a number been typed while Pacdora's way of holding the others was known (useEditorStore, HOLDS_DETAILS)? Then every number is
 * stored, NX too, which cannot be typed here. A box saved before that has only what was typed, and keeps being drawn as it was.
 */
export const flipTopFolio156260Holds = ({ flapSizes }: BoxParams) => (['gapWidth', 'cornerFlap', 'lidFlap'] as const).every((key) => flapSizes?.[key] !== undefined);

const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;

/**
 * Pacdora's Info panel for 156260 at the default size, 21 stocks (23 December 2026). With `fit` the room a board
 * takes (1.2 t: to 0.1 mm on paperboard, to the millimetre on flute) and `slot` the width of a doubled wall:
 * inside, the length loses the two doubled walls and two boards less the fit, the width and the height the fit;
 * outside, each is the Manufacture size less the fit plus two boards. Read at that one size.
 */
export function flipTopFolio156260Sizes(L: number, W: number, H: number, board: FlipTopFolioBoard) {
    const { full: t, fit, slot } = board;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    return {
        inner: size(L - 2 * slot - (2 * t - fit), W - fit, H - fit),
        knife: size(L, W, H),
        outer: size(L - fit + 2 * t, W - fit + 2 * t, H - fit + 2 * t),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}

/**
 * The box's own sizes as Pacdora's Details panel names them, each one out of the drawing's rules. At the default
 * (211 x 302 x 62 mm) they are the panel's numbers on the six stocks it was read on (23 December 2026): E-flute
 * 130.5 (NX 3, NY 3, R 1.5), 2 slots (SP 120, SX 1.5), 60.5 (MT 20, MR 15, MT1 15, MR1 15, R1 1), thumb cut 7.5
 * (R3 7.5), bleed 5; and the same fields on 210 g, 350 g and 400 g white board, F-flute and A-flute.
 *
 * NX reads the same as NY on all six, and nothing else in the drawing is that long: it is shown, not drawn from.
 */
export function flipTopFolio156260Details(p: BoxParams) {
    const { L, W, D: H } = dims(p);
    const board = flipTopFolio156260Board(p), rules = flipTopFolioRules(L, W, H, board);
    return {
        L, W, H, board, rules,
        values: {
            cornerFlap: rules.cornerFlap, gapWidth: rules.gap, gapHeight: rules.gap, gapRadius: rules.gapRadius,
            lockCount: rules.slots, lockSpacing: rules.pitch, innerSetback: rules.step,
            lidFlap: rules.flap, dustAngle: rules.wingAngle, dustRadius: rules.wingRadius, backAngle: rules.tuckAngle, tuckRadius: rules.tuckRadius, rootRadius: rules.root,
            thumbDepth: rules.thumbDepth, thumbRadius: rules.thumbRadius,
            bleed: board.bleedMm,
        },
    };
}
