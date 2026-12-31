import type { BoxParams, FlapKey } from '@/types/design';
import { clamp, dims } from './parts';
import { toMm } from '../geometry';
import { fefco0471Board, fefco0471Rules, type Fefco0471Board, type Fefco0471Rules } from './fefco0471Drawing';

/**
 * The thickness Pacdora 156000 sets when one of these stocks is picked (its menu at 165 x 102 x 83.5 mm,
 * 23 December 2026). BE-flute reads as C-flute, custom corrugated board as E-flute; the custom papers open at
 * 0.5, 0.5 and 0.2 mm. A-flute (5 mm) is greyed at that size and offered on larger ones (`foldingBoardTop`); every
 * double and triple wall is greyed. Custom corrugated board runs from 0.8 mm to the size's top, custom white from 0.4 to 0.8.
 */
export const FEFCO_0471_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5,
    'corrugated-custom': 1.5, 'white-custom': .5, 'kraft-custom': .5, 'art-custom': .2,
};

export function fefco0471Mailer156000Board(p: BoxParams): Fefco0471Board {
    const { t } = dims(p);
    return fefco0471Board(t);
}

const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;

/**
 * Pacdora's Info panel for 156000 at the default size, 20 stocks (23 December 2026). With `fit` the room a board
 * takes (1.2 t: to 0.1 mm on paperboard, to the millimetre on flute) and `slot` the width of a doubled wall:
 * inside, the length loses the two doubled walls and three boards less the fit, the width the fit, the height a
 * board and the fit; outside, the length gains a board, the width three and the height two, each less the fit.
 * Read at that one size.
 */
export function fefco0471Mailer156000Sizes(L: number, W: number, H: number, board: Fefco0471Board) {
    const { t, fit, slot } = board;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    return {
        inner: size(L - 2 * slot - (3 * t - fit), W - fit, H - t - fit),
        knife: size(L, W, H),
        outer: size(L + t - fit, W + 3 * t - fit, H + 2 * t - fit),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}

/**
 * The height this box is drawn with. Pacdora does not take a height above the width: typing a width below the
 * height lowers the height to the width (and at height = width its page warns that the size may cause printing
 * errors). The editor refuses such a size (validateParams); a drawing asked for anyway is drawn at the width.
 */
export const FEFCO_0471_HEIGHT = (W: number, H: number) => Math.min(H, W);

/**
 * A number as Pacdora's Details panel writes it: the number itself to two decimals (half of 0.35 mm, which is stored
 * a hair under 0.175, is written 0.17). Our panel rounds a hundred times the number instead, which would write 0.18:
 * it is handed the number as Pacdora writes it. The drawing uses the rule's own number.
 */
export const fefco0471Shown = (v: number) => Number(v.toFixed(2));

/** Pacdora's nine numbers by our flap keys, in the order in which they limit each other. */
const RULE_OF = {
    foldOffset: 'foldOffset', fefcoSecondLayerOffset: 'secondOffset', secondOffset: 'lidOffset', fefco0471FrontInset: 'frontInset',
    flapSideBottom: 'bottomFlap', fefco0471SideFlap: 'sideFlap', lockTab: 'tab', dust: 'ear', dustRadius: 'earRadius',
} as const satisfies Partial<Record<FlapKey, keyof Fefco0471Rules>>;

/**
 * What Pacdora lets each number be, mm. Read off its drawing with 0 and 999 typed in every field, 31 December 2026
 * (fixtures/dielines/fefco-0471-polygonal-mailer-156000-pacdora-typed-details.json).
 */
export function fefco0471Limits(L: number, W: number, H: number, { t, flute, slot }: Pick<Fefco0471Board, 't' | 'flute' | 'slot'>, set: Pick<Fefco0471Rules, 'foldOffset' | 'lidOffset' | 'ear'>): Record<keyof Fefco0471Rules, [number, number]> {
    // What the two offsets leave of the lid's front flap: the longest ear.
    const room = H - set.foldOffset - set.lidOffset;
    return {
        foldOffset: [0, t], secondOffset: [0, t], lidOffset: [t, 2 * t], frontInset: [t, 3 * t],
        // The floor flap's least is 1.5, 3, 4.5 and 9 mm on boards of 0.27, 0.42, 0.5 and 1 mm: three times the slot's width.
        bottomFlap: [Math.min(Math.round(Math.min(10, L / 10)), 3 * slot), Math.min(Math.round(L / 2), W - t)], sideFlap: [Math.round(Math.min(10, W / 10)), W - t], tab: [Math.round(W / 4), Math.round((3 * W) / 4)],
        ear: [flute ? 10 : 5, room], earRadius: [Math.ceil(set.ear / 10 - 1e-9), Math.min(Math.round(set.ear / 2), room / 4)],
    };
}

/**
 * The numbers the box is drawn with, and their limits. Until one is typed they are the rules' own, to the last digit. Then all nine are held
 * over size and board (useEditorStore, HOLDS_DETAILS) and only brought inside their limits. So numbers count only where all nine are there: a
 * design saved before they could be typed may carry a few that the box never followed, and opens as it was drawn.
 */
function numbersOf(p: BoxParams, L: number, W: number, H: number, board: Fefco0471Board, own: Fefco0471Rules) {
    const keys = Object.keys(RULE_OF) as (keyof typeof RULE_OF)[], rules = { ...own };
    const typed = keys.map((key) => p.flapSizes?.[key]), held = typed.every((v) => typeof v === 'number' && Number.isFinite(v));
    const limits = {} as Record<keyof Fefco0471Rules, [number, number]>;
    // The offsets first, then the ear, then its corner: each limit goes by those before it.
    keys.forEach((key, i) => {
        const name = RULE_OF[key], [min, max] = fefco0471Limits(L, W, H, board, rules)[name];
        // The box's own number is always one it may have, the ear's corner only on the ear it belongs to.
        const mine = name !== 'earRadius' || Math.abs(rules.ear - own.ear) < 1e-6 ? own[name] : max;
        limits[name] = [Math.min(min, max, mine), Math.max(max, mine)];
        if (held) rules[name] = clamp(toMm(typed[i]!, p.unit), ...limits[name]);
    });
    return { rules, limits };
}

/**
 * The box's own sizes as Pacdora's Details panel names them, each one out of the drawing's rules. At the default
 * (165 x 102 x 83.5 mm) they are the panel's numbers on all 20 stocks (23 December 2026): on E-flute, Folding
 * bottom panel 55 (OF3 3.75), Lid side flaps 100.5 (TRH 72, TRR 18), Locking tab width 34, Fold offset 0.75,
 * Second layer height offset 1.5, Fold offset 2 2.5, Bleed 5.
 */
export function fefco0471Mailer156000Details(p: BoxParams) {
    const { L, W, D } = dims(p);
    const H = FEFCO_0471_HEIGHT(W, D);
    const board = fefco0471Mailer156000Board(p), { rules, limits } = numbersOf(p, L, W, H, board, fefco0471Rules(L, W, H, board));
    return {
        L, W, H, board, rules, limits: Object.fromEntries(Object.entries(RULE_OF).map(([key, name]) => [key, limits[name]])) as Record<keyof typeof RULE_OF, [number, number]>,
        values: {
            flapSideBottom: rules.bottomFlap, fefco0471FrontInset: rules.frontInset,
            fefco0471SideFlap: rules.sideFlap, dust: rules.ear, dustRadius: rules.earRadius,
            lockTab: rules.tab,
            foldOffset: rules.foldOffset,
            fefcoSecondLayerOffset: rules.secondOffset,
            secondOffset: rules.lidOffset,
            bleed: board.bleedMm,
        },
    };
}
