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
    'straight-tuck': { flutes: TO_B }, // 102600
    'seal-end': { flutes: TO_F }, // 116011
    'auto-bottom': { flutes: TO_B }, // 10501002
    polygon: { flutes: TO_B }, // hexagon 112700, octagon 113010
    popcorn: { flutes: TO_B }, // 112910
    burger: { flutes: ['n'] }, // 158140
    gable: { flutes: TO_A }, // 112290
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
    'flip-top-insert': { flutes: TO_A }, // 150170
    'flip-top-easy': { flutes: TO_B }, // 152210
    display: { flutes: TO_A }, // 123020, 170021
    'tuck-top-display': { flutes: ['n'] }, // 15130001
    insert: { flutes: TO_A }, // 310011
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

    const doubleWall = /^corrugated-(bb|bc|ab)$/.exec(slug)?.[1];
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
