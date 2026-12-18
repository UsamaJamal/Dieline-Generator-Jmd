import type { BoxParams, BoxStyle } from '../../types/design';

// Keep this file free of `three` imports, like materials.ts which uses it.

/**
 * What Pacdora lets each box be made of, read from its own dieline pages (2026-12-17; the dieline's
 * number beside each box). Material slugs are written short: "e" is corrugated-e.
 */
type Stock = {
    /** The heaviest white paperboard, in grams. */
    white?: 250 | 350 | 400;
    /** Bags and envelopes: light kraft is in, the heaviest is out. Elsewhere it is the other way round. */
    lightKraft?: boolean;
    /** Every kraft weight, light and heavy. */
    allKraft?: boolean;
    /** The flutes that fold into this box; none at all also rules out a custom corrugated board. */
    flutes: string[];
};

const TO_F = ['n', 'f'];
const TO_E = [...TO_F, 'e'];
const TO_B = [...TO_E, 'b'];
const TO_BE = [...TO_B, 'c', 'be'];
const TO_A = [...TO_BE, 'a'];
/** Double wall boards, for one box only. */
const DOUBLE_WALL = ['bb', 'bc', 'ab'];

const STOCK: Partial<Record<BoxStyle, Stock>> = {
    // Cartons
    'reverse-tuck': { flutes: TO_B }, // 100010; auto lock 105014, snap lock 102010, window 100242
    'hanging-display': { flutes: TO_B }, // 102660
    'hook-window': { white: 350, flutes: [] }, // 102622
    'fish-hang': { white: 350, flutes: [] }, // 189020
    'straight-tuck': { flutes: TO_B }, // 102600
    'seal-end': { flutes: TO_F }, // 116011
    'auto-bottom': { flutes: TO_B }, // 10501002
    polygon: { flutes: TO_B }, // hexagon 112700, octagon 113010
    popcorn: { flutes: TO_B }, // 112910
    burger: { flutes: ['n'] }, // 158140
    gable: { flutes: TO_A }, // 112290
    'fefco-0217': { flutes: TO_A }, // 112310
    'fefco-0300': { flutes: [...TO_A, ...DOUBLE_WALL, 'ac', 'aa'] }, // 160010
    'fefco-0331': { flutes: TO_A }, // 160350
    'tray-handles': { flutes: TO_E }, // 120290
    'house-gift': { flutes: TO_B }, // 113000
    sleeve: { white: 350, flutes: [] }, // 240012
    drawer: { white: 350, flutes: [] }, // 128030
    'lid-base': { white: 350, flutes: [] }, // 161015
    pillow: { white: 350, flutes: [] }, // 187000
    folder: { flutes: TO_F }, // 246060
    cube: { flutes: TO_B }, // 101612
    macaron: { flutes: TO_F }, // 10263003
    'hexagon-tuck-variation': { flutes: ['n'] },
    'buttonhole-ampoule': { flutes: TO_F },
    'barbie-gift': { flutes: TO_B },
    'tuck-lid': { flutes: TO_B },
    'tuck-roof-type': { flutes: TO_BE },
    'tuck-tongue-inserts': { flutes: TO_BE },
    'tuck-bottom-buckles': { flutes: TO_BE },
    'tuck-auto-lock-bottom': { flutes: [] },
    'cord-gable': { flutes: TO_B }, // 112047
    'cake-bag': { flutes: TO_F }, // 18022001
    'cake-gable': { flutes: TO_A }, // 11229001
    'gift-sleeve': { flutes: TO_BE }, // 128022

    // Paper
    envelope: { white: 250, lightKraft: true, flutes: [] }, // 245031
    'shopping-bag': { white: 250, lightKraft: true, flutes: [] }, // 220012

    // Trays, displays and boxes with a lid
    tray: { flutes: TO_A }, // 120090
    'tray-handles': { lightKraft: true, allKraft: true, flutes: ['n', 'f', 'e'] },
    'house-gift': { white: 400, flutes: ['n', 'f', 'e', 'b', 'c', 'be'] },
    'self-lock-tray': { flutes: TO_A }, // 120036
    'four-corner-tray': { flutes: TO_A }, // 120100
    'hinged-lid-tray': { flutes: TO_A }, // pizza box 156215 (with a window: see stockOf)
    'carry-handle': { flutes: TO_BE }, // 121082
    'flip-top': { flutes: TO_F }, // 151120
    'flip-top-gift': { flutes: TO_A }, // 15001103
    'double-snap-lock': { flutes: TO_A, allKraft: true }, // 153080
    'inserts-dividers': { flutes: TO_A, allKraft: true }, // 310260
    'flip-top-insert': { flutes: TO_A }, // 150170
    'flip-top-easy': { flutes: TO_B }, // 152210
    display: { flutes: TO_A }, // 123020, 170021
    'tuck-top-display': { flutes: ['n'] }, // 15130001
    insert: { flutes: TO_A }, // 310011
    'insert-support': { flutes: [...TO_A, ...DOUBLE_WALL] }, // 310140 (also AC to AAA, which we do not have)
    'insert-tuck': { flutes: [...TO_A, ...DOUBLE_WALL] }, // 310190 (also AC to AAA, which we do not have)
    'insert-covered': { flutes: TO_A }, // 310270 (its double wall boards are greyed)
    'insert-divider': { flutes: TO_E }, // 311050: at its size only N and F are on, but E is its default, so kept
    'square-mailer': { flutes: TO_B }, // 15001001
    'hex-lid-base': { allKraft: true, flutes: TO_F }, // 161080
    'roll-lid-base': { flutes: TO_A }, // 160160
    'lock-lid-base': { flutes: TO_A }, // 160024
    'flip-cover-151070': { flutes: TO_A }, // 151070

    // Mailers and shipping boxes
    mailer: { flutes: TO_A }, // 150010
    rsc: { flutes: TO_A }, // 200010
    'full-overlap': { flutes: TO_A }, // 200030
    'half-slotted': { flutes: TO_A }, // 201010
    'five-panel-folder': { flutes: TO_A }, // 151011
    'fefco-0409': { flutes: [...TO_A, ...DOUBLE_WALL] },
};

function stockOf({ style, options }: Pick<BoxParams, 'style' | 'options'>): Stock | undefined {
    if (style === 'hinged-lid-tray' && options?.window) return { flutes: TO_BE }; // bakery box 156221
    if (style === 'reverse-tuck' && options?.hangTab) return { flutes: TO_E }; // hanging box 100025
    return STOCK[style];
}

/** Stock of ours that Pacdora does not offer for these boxes ('white' and 'kraft' are only colours). */
const NOT_THERE = ['transparent', 'art-157g', 'white', 'kraft', 'envelope-white-100g', 'envelope-kraft-120g'];

/**
 * Whether a box can be made of a material, as on Pacdora: 'on', 'greyed' (shown, but too thick or too
 * thin for this box) or 'none' (not shown). Null when Pacdora's list says nothing about it: a box that
 * is not in the table, or a material an admin has added.
 */
export function boxStock(params: Pick<BoxParams, 'style' | 'options'>, slug: string): 'on' | 'greyed' | 'none' | null {
    const stock = stockOf(params);
    if (!stock) return null;
    if (NOT_THERE.includes(slug)) return 'none';
    const when = (ok: boolean) => (ok ? 'on' : 'greyed');

    const doubleWall = /^corrugated-(bb|bc|ab|ac|aa)$/.exec(slug)?.[1];
    if (doubleWall) return stock.flutes.includes(doubleWall) ? 'on' : 'none';
    const flute = /^corrugated-(n|f|e|b|c|be|a|custom)$/.exec(slug)?.[1];
    if (flute) return when(flute === 'custom' ? stock.flutes.length > 0 : stock.flutes.includes(flute));
    const white = /^white-(210|250|300|350|400)g$/.exec(slug)?.[1];
    if (white) return when(Number(white) <= (stock.white ?? 400));
    if (slug === 'kraft-120g') return when(!!stock.lightKraft || !!stock.allKraft);
    if (slug === 'kraft-350g') return when(!stock.lightKraft || !!stock.allKraft);
    return ['white-custom', 'kraft-190g', 'kraft-250g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom'].includes(slug) ? 'on' : null;
}

/** Whether Pacdora's list is known for this box. */
export const hasBoxStock = (params: Pick<BoxParams, 'style' | 'options'>): boolean => !!stockOf(params);

/**
 * Pacdora's thickness range for each flute, in mm, the same on every box (read on 100010, 310140,
 * 200010, 150010 and 311050, 2026-12-18). Picking a flute sets the board to its usual thickness
 * (FLUTE_MM), which the customer may then change inside the range.
 */
export const FLUTE_RANGE: Record<string, readonly [number, number]> = {
    n: [0.8, 1],
    f: [1, 1.2],
    e: [1.1, 2],
    b: [2.5, 3],
    c: [3.5, 4],
    be: [4, 5],
    a: [4.5, 5],
    bb: [5.5, 6],
    bc: [6, 7],
    ab: [7, 8],
    // Pacdora's thicker boards, which we do not stock; they only bound the flutes before them.
    ac: [8, 9],
    aa: [9, 9],
};
const FLUTE_ORDER = Object.keys(FLUTE_RANGE);
/** The thickest flute we stock: what Pacdora has past it says nothing about our boxes. */
const LAST_STOCKED = 'ab';

/** A custom paperboard or art paper: any thickness in this range, mm (Pacdora, on every box). */
export const PAPER_RANGE: Record<string, readonly [number, number]> = {
    'white-custom': [0.2, 0.8],
    'kraft-custom': [0.2, 0.8],
    'art-custom': [0.2, 0.5],
};

/** Custom corrugated board starts this thin on every box. */
export const CUSTOM_FLUTE_MIN = 0.8;

/**
 * The thickest board a box takes, in mm, as Pacdora works it out from the flutes it allows: the top
 * of the thickest one, or its bottom when that would reach the next flute (which the box does not
 * take). So up to B-flute is 3, up to BE-flute 4, up to A-flute 5, N and F only 1. Null for a box
 * whose stock is not known or that takes no flute.
 */
export function boxMaxThickness(params: Pick<BoxParams, 'style' | 'options'>): number | null {
    const flutes = stockOf(params)?.flutes ?? [];
    const top = FLUTE_ORDER.filter((f) => flutes.includes(f)).pop();
    if (!top) return null;
    const [low, high] = FLUTE_RANGE[top];
    const next = FLUTE_ORDER[FLUTE_ORDER.indexOf(top) + 1];
    return top !== LAST_STOCKED && next && high >= FLUTE_RANGE[next][0] ? low : high;
}
