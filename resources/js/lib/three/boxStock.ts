import { publicRscSize } from '../dieline/styles/rsc200010';
import { isInsert310016 } from '@/lib/dieline/styles/insert310016';
import type { BoxParams, BoxStyle } from '../../types/design';
import { commonBoardTop, foldingBoardTop, hasFluteRule, isSteppedCarton, SIX_GRID_MOST, sixGrid204030Top } from '../dieline/boardRange';
import { dividerMonolithicLimit } from '../dieline/dividerMonolithicBoard';
import { fefco0421Limit } from '../dieline/fefco0421Board';
import { fefco0429Limit } from '../dieline/fefco0429Board';
import { sizeToMm, toMm } from '../dieline/geometry';
import { boardTopAsShown, shownSize } from '../dieline/sizeMode';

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
    /** No paperboard at all: every weight, and the custom ones, are greyed. */
    noPaper?: boolean;
    /** The thinnest custom paper, mm, where the 120 g kraft does not tell (see paperRange). */
    customMin?: number;
    /** The thickest corrugated board, mm, where the flutes alone do not tell (see boxMaxThickness). */
    fluteMax?: number;
    /** The flutes that fold into this box; none at all also rules out a custom corrugated board. */
    flutes: string[];
    /** Custom white paperboard greyed (Sleeve food 128060). */
    noWhiteCustom?: boolean;
    /** Custom art paper greyed (Party Favor 112030, live 2026-12-30). */
    noArtCustom?: boolean;
    /** 350g art paper greyed. Not set for Arc holes 220041: Art 350g is on there (619.68). */
    noArt350?: boolean;
    /** 190 g kraft greyed at this size (112700 at a 900 mm side). */
    noKraft190?: boolean;
};

const TO_F = ['n', 'f'];
const TO_E = [...TO_F, 'e'];
const TO_B = [...TO_E, 'b'];
const TO_BE = [...TO_B, 'c', 'be'];
const TO_A = [...TO_BE, 'a'];
/** Double-wall grades offered by selected templates. */
const DOUBLE_WALL = ['bb', 'bc', 'ab'];

/** The flutes a box takes whose thickest board is known (foldingBoardTop). */
const flutesTo = (top: number) =>
    top >= 8 ? [...TO_A, ...DOUBLE_WALL] : top >= 6 ? [...TO_A, 'bb'] : top >= 5 ? TO_A : top >= 4 ? TO_BE : top >= 3 ? TO_B : top >= 1.5 ? TO_E : top >= 1 ? TO_F : [];

const STOCK: Partial<Record<BoxStyle, Stock>> = {
    // Cartons
    'reverse-tuck': { flutes: TO_B }, // 100010; auto lock 105014, snap lock 102010, window 100242
    'hanging-display': { flutes: TO_B }, // 102660
    'hook-window': { white: 400, flutes: [] }, // 102622, read 2026-12-29: 400 g white is on; so are N to BE flute, not measured here yet
    'fish-hang': { white: 400, flutes: TO_E }, // 189020, read 2026-12-29: 400 g white is on
    'straight-tuck': { flutes: TO_B }, // 102600
    'seal-end': { flutes: TO_F }, // 116011
    'auto-bottom': { flutes: TO_B }, // 10501002
    polygon: { flutes: TO_B }, // hexagon 112700, octagon 113010
    popcorn: { flutes: TO_B }, // 112910
    burger: { flutes: ['n'] }, // 158140
    gable: { flutes: TO_A }, // 112290
    // 112310 live recheck 2026-12-28 (selection updates are delayed ~seconds;
    // an instant read after a click wrongly showed B/C/BE/A greyed on
    // 2026-12-24/28): N/F/E/B/C/BE/A and custom corrugated select,
    // BB and thicker multiwall grades are greyed, and 120 g kraft is
    // greyed (no lightKraft). Custom corrugated range 0.8-5 mm.
    'fefco-0217': { flutes: TO_A }, // 112310 live 2026-12-28: B/C/BE/A select (delayed update), BB greyed
    'fefco-0300': { flutes: [...TO_A, ...DOUBLE_WALL, 'ac', 'aa'] }, // 160010
    'fefco-0331': { flutes: TO_A }, // 160350
    'tray-handles': { lightKraft: true, allKraft: true, flutes: TO_E }, // 120290
    'house-gift': { white: 400, flutes: TO_B }, // 113000
    'gift-box-with-window': { white: 400, flutes: TO_BE }, // 112046, C and BE both reach 4 mm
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
    // 110090 verified 2026-12-23: N/F/E/B/C/BE + Custom on; A + multiwall greyed.
    'tuck-lid-110090': { allKraft: true, customMin: 0.2, flutes: TO_BE }, // custom papers from 0.2 (read 2026-12-27)
    // 112060 corrugated DXFs 2026-12-24: N/F/E/B + Custom on, C and thicker greyed.
    'christmas-heart-112060': { allKraft: true, flutes: TO_B },
    // 112100 verified live 2026-12-24: corrugated enabled ONLY N, F and Custom.
    'barbie-favor-112100': { flutes: TO_F },
    'tuck-roof-type': { flutes: TO_BE },
    'tuck-tongue-inserts': { flutes: TO_BE },
    'tuck-bottom-buckles': { flutes: TO_BE },
    'tuck-auto-lock-bottom': { flutes: [] },
    'cord-gable': { flutes: TO_B }, // 112047
    'cake-bag': { flutes: TO_F }, // 18022001
    'cake-gable': { flutes: TO_A }, // 11229001
    'cake-handle': { allKraft: true, customMin: 0.1, flutes: TO_F }, // 11208301, custom papers from 0.1 mm read 2026-12-28
    'tuck-end-handle': { flutes: TO_F }, // 112043, read 2026-12-23: every paper but 120 g kraft, N, F and custom flute
    'ampoule-lock-top': { flutes: TO_F }, // 10201801 at 50 x 50 x 70, read 2026-12-30: every paper but 120 g kraft, N, F and custom flute; more or fewer flutes at other sizes, see stockOf
    'flip-top-fixed': { flutes: TO_A }, // 150440, its menu at some 40 sizes, read 2026-12-30: every paper but 120 g kraft, N to A and custom flute, fewer by size (flipTopFixed150440MenuTop); every double and triple wall greyed
    'gift-sleeve-128024': { flutes: TO_E }, // 128024, read 2026-12-30: every paper but 120 g kraft, N, F, E and custom flute 0.8 to 2 mm
    'gusseted-polygon-tube': { flutes: TO_F }, // 181230, the same at 15 x 25, 60 x 200, 500 x 500 and 2000 x 2000, read 2026-12-30: every paper but 120 g kraft, N, F and custom flute
    'rotating-gift': { flutes: TO_B }, // 184130, read 2026-12-30 and 31 at some 90 sizes: every paper but 120 g kraft, custom flute, and N to F, B or A by its size (foldingBoardTop); every double and triple wall greyed
    'hanging-flip-top-window': { flutes: TO_B }, // 102051, read 2026-12-23: every paper but 120 g kraft, N, F, E, B and custom flute
    'slide-square-gift': { white: 350, flutes: [] }, // 16302001, read 2026-12-23: every paper but 400 g white and 120 g kraft; every flute is greyed
    'flip-top-folio': { flutes: TO_A }, // 156260, read 2026-12-23: every paper but 120 g kraft, every flute from N to A and custom flute
    'fefco-0471': { flutes: TO_BE }, // 156000, read 2026-12-23: every paper but 120 g kraft, every flute from N to BE and custom flute; A-flute and every double and triple wall greyed
    'gift-sleeve': { flutes: TO_BE }, // 128022
    // 150120 live 2026-12-28: white/kraft/art grades on, corrugated to
    // A-flute on (A t5 DXF), multiwall greyed.
    'sleeve-tuck-front': { allKraft: true, customMin: 0.2, flutes: TO_A }, // custom papers from 0.2, its thinnest board (31 December 2026)
    // The same box under another product: 120 g kraft greyed in the menu read on 23 December 2026 (0.17 mm, under its 0.2).
    'sleeve-mailer': { customMin: 0.2, flutes: TO_A },
    'book-sleeve': { white: 350, flutes: [] }, // 128021, read 2026-12-23: every flute is greyed
    'gusset-auto-lock': { white: 400, flutes: TO_B }, // 116730, read 2026-12-23
    'auto-lock-lid': { white: 400, flutes: TO_F }, // 161130, read 2026-12-23
    // 110080 verified 2026-12-23: corrugated N/F/E/B + Custom enabled,
    // C..AAA greyed; kraft 120g greyed (see boxStock special case).
    'tuck-round-lock': { allKraft: true, flutes: TO_B },
    // 156004 verified 2026-12-24: corrugated N/F/E/B/C/BE + Custom on;
    // A + multiwall greyed (see boxStock special case).
    'tuck-snap-lock': { flutes: TO_BE },
    // 106010 back-open auto-lock, verified 2026-12-24: corrugated
    // N/F/E/B + Custom enabled; C/BE/A and multiwall greyed (see boxStock).
    'back-open-auto-lock': { flutes: TO_B },

    // Paper
    envelope: { white: 250, lightKraft: true, flutes: [] }, // 245031
    'shopping-bag': { white: 350, allKraft: true, flutes: [] }, // 220012

    // Trays, displays and boxes with a lid
    tray: { flutes: TO_A }, // 120090
    'self-lock-tray': { flutes: TO_A }, // 120036
    'four-corner-tray': { flutes: TO_A }, // 120100
    'hinged-lid-tray': { flutes: TO_A }, // pizza box 156215 (with a window: see stockOf)
    'carry-handle': { flutes: TO_BE }, // 121082
    'flip-top': { flutes: TO_F }, // 151120
    'flip-top-gift': { flutes: [...TO_A, ...DOUBLE_WALL] }, // 15001103: N-AB on, AC+ greyed, custom cap 7
    'double-snap-lock': { flutes: TO_A, allKraft: true, customMin: 0.2 }, // 153080
    'inserts-dividers': { flutes: TO_A, allKraft: true, customMin: 0.2 }, // 310260, read 2026-12-29: 120 g kraft is greyed at 52 × 52 × 150 mm
    'flip-top-insert': { flutes: TO_A }, // 150170
    'flip-top-easy': { flutes: TO_B }, // 152210
    // 157080 (cloud-verified 2026-12-23): white/art all on, kraft-120 greyed;
    // corrugated N/F/E/B/custom on, C/BE/A and multiwall greyed (see boxStock).
    'flip-top-renovate': { allKraft: true, flutes: TO_B },
    // 150083 (DXFs 2026-12-24): corrugated N/F + Custom on; E and above
    // greyed on Pacdora (see boxStock for the multiwall greyed rule).
    'flip-top-rectangle-150083': { flutes: TO_F },
    'octagon-flip-top': { flutes: ['e'] }, // 158080 archived reference only
    display: { flutes: TO_A }, // 171002 at 250 × 150 × 120 mm
    'tuck-top-display': { flutes: ['n'] }, // 15130001
    insert: { flutes: TO_A }, // Legacy presets. The measured 310016 selector is scoped below.
    'insert-support': { flutes: [...TO_A, ...DOUBLE_WALL] }, // 310140 legacy sizes
    'insert-tuck': { flutes: [...TO_A, 'bb', 'bc'] }, // 310190: N-BC on, AB+ greyed (2026-12-31)
    'insert-covered': { flutes: TO_A }, // 310270 (its double wall boards are greyed)
    'insert-divider': { flutes: TO_E }, // 311050: at its size only N and F are on, but E is its default, so kept
    'divider-folds': { flutes: TO_A, allKraft: true, customMin: 0.2 }, // 311030 custom white/kraft/art from 0.2 (docs/divider-folds-311030.md); verified 2026-12-24: N/F/E/B/C/BE/A + custom on, multiwall greyed
    'divider-monolithic': { flutes: TO_B }, // 310330 read 2026-12-29: N/F/E/B + custom on, C and up greyed (paper grades not read)
    'square-mailer': { flutes: TO_B }, // 15001001
    'hex-lid-base': { allKraft: true, flutes: TO_F }, // 161080
    'roll-lid-base': { flutes: TO_A }, // 160160
    'finger-lid-base': { noPaper: true, flutes: TO_A }, // 160161, read 2026-12-23
    'one-piece-folder': { white: 400, flutes: TO_B }, // 151110, read 2026-12-23
    'gift-drawer-insert': { white: 400, flutes: TO_B }, // 128150, read 2026-12-23
    'tuck-back-open': { white: 400, flutes: TO_BE }, // 103090, read 2026-12-23
    'snap-back-open': { white: 400, flutes: TO_B }, // 103010, read 2026-12-24 (at 200 × 100 mm C flute is offered as well)
    'triangle-twist': { white: 400, flutes: TO_B }, // 114070 at its default size; the list grows with the side, see twistStock
    'folding-display': { white: 400, flutes: TO_A }, // 150022, read 2026-12-24
    'four-fold-lid-base': { white: 350, flutes: [] }, // 160170, read 2026-12-24: 400 g white and every flute are greyed
    'sweet-lid-base': { white: 350, allKraft: true, flutes: [] }, // 16101202, read 2026-12-28: 400 g white and every flute are greyed, 120 g kraft is not
    'tear-open': { white: 400, flutes: TO_F }, // 114090 at its default size, read 2026-12-28
    'square-box': { white: 400, fluteMax: 1.5, flutes: TO_E }, // 10001001 at its default size; the list grows with the length, see squareStock
    'ribbon-tray': { white: 400, flutes: TO_B }, // 120260 at its default size, see ribbonStock
    'heart-lock': { white: 400, flutes: TO_B }, // 110081 at its default size, see heartStock
    'front-open': { white: 400, flutes: TO_B }, // 105110 at its default size, see frontOpenStock
    'platform-lid-base': { white: 400, allKraft: true, flutes: TO_E }, // 163030, read 2026-12-28; up to 60 mm long E flute is greyed too, see stockOf
    'lock-lid-base': { flutes: TO_A }, // 160024
    'tree-holiday': { flutes: ['n'] }, // 181600 verified 2026-12-23: white all on; kraft-120 and art-200 greyed; corrugated only N + custom on, every other flute greyed
    'flower-lid-base': { white: 350, allKraft: true, flutes: [] }, // 163020: white-400g greyed, corrugated all greyed
    // 151240: corrugated N + custom only, F+ greyed (N t=0.8 DXF 2026-12-24).
    'four-sided-corner-flip-top': { flutes: ['n'] },
    'square-lid-base': { flutes: TO_F }, // 188260 live 2026-12-28: white 210-400 all on, kraft-120g greyed; corrugated N/F/Custom on, E+ greyed
    // 161013 verified live 2026-12-24: corrugated only N + Custom on.
    'double-ears-lid-base': { allKraft: true, customMin: 0.2, flutes: ['n'] }, // 161013 custom white/kraft 0.2-0.8, art 0.2-0.5
    // 181220 (2026-12-24): corrugated only N/F/Custom enabled, E+ greyed.
    'polygonal-lid-181220': { allKraft: true, customMin: 0.2, flutes: TO_F }, // custom papers from 0.2
    'flip-cover-151070': { flutes: TO_A }, // 151070
    'flip-top-handle': { flutes: TO_A }, // 156200 verified 2026-12-24: N/F/E/B/C/BE/A + custom on, multiwall greyed (shown disabled, not hidden)
    'buckle-lock-mailer': { flutes: TO_B }, // 156410 live 2026-12-31: white, art and kraft 190/250/350 + custom on (kraft 120 greyed); 2026-12-28: corrugated N/F/E/B+custom on, C+ greyed
    // 111100 (user check against Pacdora 2026-12-29): art grades on,
    // kraft-120g greyed, corrugated N/F on, E/B and thicker greyed
    // (see boxStock special case).
    'rhombus-lid-base-111100': { flutes: TO_F },
    // 151040 (DXFs 2026-12-28): white-350g default, custom paper 0.2-0.8
    // downloaded; the live material list was not read, so every flute is
    // shown greyed until it is (unverified).
    'magnet-flip-top-151040': { allKraft: true, customMin: 0.2, flutes: TO_E }, // by the size (boardRange.ts); custom white/kraft 0.2-0.8, art 0.2-0.5

    // Mailers and shipping boxes
    mailer: { flutes: TO_A }, // 150010
    rsc: { flutes: TO_A }, // 200010
    'full-overlap': { flutes: TO_A }, // 200030
    'half-slotted': { flutes: TO_A }, // 201010
    'five-panel-folder': { flutes: TO_A }, // 151011
    'fefco-0409': { flutes: [...TO_A, ...DOUBLE_WALL] },
    // 150040 verified 2026-12-24: N/F/E/B/C/BE/A + custom on, multiwall greyed.
    'fefco-0421': { flutes: TO_A },
    // 150020 read live 2026-12-30: white 210-400 g, kraft 190/250/350 g (120 g greyed), art 200/350 g,
    // N/F/E/B/C/BE/A + custom on, BB up to AAA greyed.
    'fefco-0429': { flutes: TO_A },
};

/** Pacdora's own thickness of its single flutes and BE, and the least of its custom board. */
const FLUTE_BOARD: Record<string, number> = { custom: 0.8, n: 1, f: 1.2, e: 1.5, b: 3, c: 4, be: 4, a: 5 };

/** The boxes of 31 December 2026 that have no list here: they stay as they were. */
const NO_LIST: readonly BoxStyle[] = ['fefco-0421-150040', 'fefco-0429', 'long-sleeve-drawer', 'long-sleeve-drawer-360210', 'lotion-lid-36601009', 'drawer-gift-36021001'];
/** The styles with a list of their own; flutesBySize.test.ts asks for a reading by size when one is added. */
export const LISTED_STYLES = Object.keys(STOCK) as BoxStyle[];

/** A folding box added since, without a list yet: its flutes follow its size as on most boxes. */
const isNewFoldingBox = (p: StockParams) => p.construction === 'folding' && !STOCK[p.style] && !NO_LIST.includes(p.style) && !p.style.startsWith('rigid-') && !isSteppedCarton(p.style);

type StockParams = Pick<BoxParams, 'style' | 'options' | 'cake161012'> &
    Partial<Pick<BoxParams, 'measuredPaperPreset' | 'giftTrayDrawer128091' | 'unit' | 'length' | 'width' | 'depth' | 'construction' | 'flapSizes' | 'hanging102052' | 'tuckBottle110430' | 'christmas112031' | 'flipTop158230' | 'drawer128020' | 'rigidCoreProfile' | 'reverseTuck100010'>>;

export function isFrontTabLock151120(params: Pick<BoxParams, 'style' | 'options' | 'hanging102052' | 'flipTop158230'> | null | undefined): boolean {
    return params?.style === 'flip-top' && !params.options?.lockFlipTop && !params.hanging102052 && !params.flipTop158230;
}

/**
 * Pacdora 361011 (Flip Top Magnetic, also the rigid-magnetic catalogue
 * card): rigid chipboard with no material menu. Both catalogue products
 * on this style are 361011, so a saved draft that lost its
 * rigidCoreProfile is still 361011, never a generic rigid box with a
 * wrap-paper picker.
 */
export function isFlipTopMagnetic361011(params: Pick<BoxParams, 'style'> & Partial<Pick<BoxParams, 'rigidCoreProfile'>> | null | undefined): boolean {
    return params?.style === 'rigid-magnetic'
        && (params.rigidCoreProfile === undefined || params.rigidCoreProfile === 361011);
}

export function measuredFlipGiftStock(p: StockParams) {
    return p.style === 'flip-top-gift' && p.measuredPaperPreset && p.unit === 'mm' && p.construction === 'folding'
        && p.length === 304 && p.width === 304 && p.depth === 101 && !Object.values(p.options ?? {}).some(Boolean)
        && !Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined);
}

export function measuredTuckStock(p: StockParams) {
    if (p.style !== 'insert-tuck' || !p.measuredPaperPreset || p.construction !== 'folding'
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'bleed' && value !== undefined)) return false;
    // The same preset in its four-decimal inch display keeps the same menu:
    // N-flute through AAA on, custom corrugated to 15 mm.
    const toMm = p.unit === 'in' ? 25.4 : 1;
    return [p.length, p.width, p.depth].every((v, i) => v !== undefined
        && Math.abs(v * toMm - [302, 202, 52][i]) < (p.unit === 'in' ? .0013 : 1e-6));
}

export function publicHscSize(p: Partial<BoxParams>) {
    return p.style === 'half-slotted' && p.construction === 'corrugated' && p.measuredPaperPreset
        && p.halfSlotted201010 === false && !p.options && !p.flapSizes
        && p.unit === 'mm' && p.length === 434 && p.width === 214 && p.depth === 274;
}

/** Every flute Pacdora lists, thinnest first: 204030 takes them all from 601 mm long. */
const EVERY_FLUTE = [...TO_A, ...DOUBLE_WALL, 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa'];

/**
 * The last flute of 204030 and 203010 at their size; null on other boxes or without a size. Both ask the numbers shown, in every size
 * mode: Outer 136 x 76 x 27 on 204030 keeps B-flute, though its Manufacture height is under a third of its width, and Inner 120 x 90 x 60
 * on 203010 has no B-flute, though it is 142 long in Manufacture (31 December 2026; the page's Outer mode of 203010 is unsound).
 */
export function sixGridTop(p: StockParams & Partial<Pick<BoxParams, 'sizeMode'>>) {
    if (!isSteppedCarton(p.style) || p.length === undefined || p.width === undefined || p.depth === undefined || !p.unit) return null;
    const size = (p.sizeMode === 'inner' || p.sizeMode === 'outer') ? shownSize(p as BoxParams) : { length: p.length, width: p.width, depth: p.depth };
    const [L, W, H] = [size.length, size.width, size.depth].map((v) => sizeToMm(v, { unit: p.unit! }));
    return sixGrid204030Top(L, W, H);
}

/** The ranges of the boards past AC-flute on 204030, mm; a step's top cuts them short. */
const SIX_GRID_RANGE: Record<string, readonly [number, number]> = { aa: [9, 10], bcb: [10, 11], bac: [11, 12], baa: [12, 13], aca: [13, 14], aaa: [14, 15] };

/** Every flute's own thickness range on this box, thinnest first. */
export const fluteRanges = (p: Pick<StockParams, 'style'>): Record<string, readonly [number, number]> => (isSteppedCarton(p.style) ? { ...FLUTE_RANGE, ...SIX_GRID_RANGE } : FLUTE_RANGE);

/** 203010 and 204030, read 30 December 2026: every flute, as their size opens them (`sixGridTop`). */
const HEAVY_STYLES: readonly BoxStyle[] = ['lock-end', 'six-grid'];

export function measuredCartonStock(p: StockParams) {
    if (HEAVY_STYLES.includes(p.style)) return true;
    return (p.style === 'rsc' || p.style === 'full-overlap') && p.measuredPaperPreset && p.unit === 'mm' && p.construction === 'corrugated'
        && !p.options && !p.flapSizes && p.length === 300 && p.width === 200 && p.depth === 150;
}

function measuredOctagonStock(p: StockParams) {
    if (p.style !== 'octagon-flip-top' || !p.measuredPaperPreset || p.construction !== 'corrugated' || p.options) return false;
    if (p.unit === 'in') return [p.length, p.width, p.depth].every((v, i) =>
        v !== undefined && Math.abs(v * 25.4 - [250, 250, 50][i]) <= .00127);
    return p.unit === 'mm' && p.length === 250 && p.width === 250 && p.depth === 50;
}

/**
 * 114070: Pacdora opens thicker flutes as the side grows, whatever the height (read 2026-12-28 at 20 sides from 31 to
 * 400 mm; the steps lie at 40/41, 60/61, 160/161 and 210/212 mm).
 */
function twistStock(p: StockParams): Stock {
    const side = p.length === undefined ? 120.6 : Math.round((p.unit === 'in' ? p.length * 25.4 : p.length) * 1000) / 1000;
    if (side <= 40) return { white: 350, flutes: [] };
    return { white: 400, flutes: side <= 60 ? TO_F : side <= 160 ? TO_B : side <= 210 ? TO_BE : TO_A };
}

/**
 * 10001001: Pacdora opens thicker flutes as the length grows, whatever the width and height (read 2026-12-28 at 20
 * sizes; the steps lie at 30/31, 60/61, between 161 and 165, and at 210/211 mm). Up to 60 mm no board passes 1.5 mm.
 */
function squareStock(p: StockParams): Stock {
    const length = p.length === undefined ? 60 : Math.round((p.unit === 'in' ? p.length * 25.4 : p.length) * 1000) / 1000;
    if (length <= 30) return { white: 350, flutes: [] };
    if (length <= 60) return { white: 400, fluteMax: 1.5, flutes: TO_E };
    return { white: 400, flutes: length <= 161 ? TO_B : length <= 210 ? TO_BE : TO_A };
}

/**
 * 120260: Pacdora opens thicker flutes as the length grows (read 2026-12-29 at 35 sizes; the steps lie between 35 and
 * 40, 50 and 60, 150 and 160, and 205 and 210 mm; taken to be at the round number). A long box needs its width too (B at 70, BE at 80, A at 100 mm), and
 * a low, wide one opens one flute less: at 100 × 100 × 30 mm but not at 100 × 60 × 31. The exact ratio is a guess.
 */
function ribbonStock(p: StockParams): Stock {
    const mm = (v: number | undefined, normal: number) => (v === undefined ? normal : Math.round((p.unit === 'in' ? v * 25.4 : v) * 1000) / 1000);
    const [length, width, depth] = [mm(p.length, 121), mm(p.width, 123), mm(p.depth, 83)];
    if (length < 40) return { white: 400, flutes: [] };
    if (length < 60) return { white: 400, flutes: TO_F };
    const low = width > 3 * depth;
    if (length < 160 || width < 80) return { white: 400, flutes: low ? TO_E : TO_B };
    if (length < 210) return { white: 400, flutes: low ? TO_B : TO_BE };
    return { white: 400, flutes: width < 100 ? TO_BE : TO_A };
}

/**
 * 110081: the length opens the flutes as on 114070, and from 160 mm the width has its say: at 230 mm long C and BE come
 * between 35 and 40 mm wide, A between 90 and 100 mm (read 2026-12-29).
 */
function heartStock(p: StockParams): Stock {
    const byLength = twistStock({ ...p, length: p.length ?? (p.unit === 'in' ? 230 / 25.4 : 230) });
    const width = p.width === undefined ? 10 : Math.round((p.unit === 'in' ? p.width * 25.4 : p.width) * 1000) / 1000;
    const most = width < 40 ? TO_B : width < 100 ? TO_BE : TO_A;
    return { ...byLength, flutes: byLength.flutes!.filter((flute) => most.includes(flute)) };
}

/**
 * 105110: by the length as 114070, and by how long the box is for its width (read 2026-12-29 at 22 sizes): A flute was
 * open at 2.5 times the width but not at 2.7, C and BE at 5.7 times but not at 10. The last step is taken to be at 6.
 */
function frontOpenStock(p: StockParams): Stock {
    const mm = (v: number | undefined, normal: number) => (v === undefined ? normal : p.unit === 'in' ? v * 25.4 : v);
    const ratio = mm(p.length, 120.6) / mm(p.width, 80.6);
    const byLength = twistStock({ ...p, length: p.length ?? (p.unit === 'in' ? 120.6 / 25.4 : 120.6) });
    const most = ratio > 6 ? TO_B : ratio > 2.501 ? TO_BE : TO_A;
    return { ...byLength, flutes: byLength.flutes!.filter((flute) => most.includes(flute)) };
}

/**
 * 112700 hexagon (read 2026-12-30): flutes open with the side as on the
 * folding boxes in boardRange.ts -- B to s=160, C/BE from 161, A from 211
 * unless the box is low for its across-flats width (900 x 300: A greyed,
 * C/BE on; 250 x 161.6: C on, A not click-checked). Kraft 190 g is on at
 * 250 and 500 mm sides and greyed at 900 x 300; the 750 step is the
 * midpoint of that unprobed gap. Kraft 120 g stays greyed, as at the
 * archived size. The octagon (113010) keeps its static list.
 */
function hexagon112700Stock(p: StockParams): Stock {
    const mm = (v: number | undefined, normal: number) =>
        v === undefined ? normal : Math.round((p.unit === 'in' ? v * 25.4 : v) * 1000) / 1000;
    const side = mm(p.length, 120.6);
    const depth = mm(p.depth, 161.6);
    const sideTop = side <= 40 ? 0.5 : side <= 60 ? 1 : side <= 160 ? 3 : side <= 210 ? 4
        : depth < (Math.sqrt(3) * side) / 3 ? 4 : 5;
    // Pacdora 2026-12-30: 50 x 300 still offers N/F/E/B + custom (0.8-3),
    // C greyed; custom white greyed at 50x300, 100x50 and 900x300, and
    // kraft 190g selectable at 900x300 (earlier greyed reading superseded).
    const top = Math.max(sideTop, depth >= 50 ? 3 : 0);
    return { flutes: flutesTo(top), noWhiteCustom: true };
}

function stockOf(p: StockParams): Stock | undefined {
    const { style, options } = p;
    // Pacdora 102052 hanging flip-top: N/F/E/B on; C/BE greyed at small sizes
    // (120x80x90, auto-downgrade to B; on at 180x50x120 and 280x120x200) --
    // fitted to the small-L tier. A-flute (t5, range 4.5-5) selectable on
    // Pacdora only at 280x120x200 and 360x150x360 of the points read
    // 2026-12-28; greyed at 180x100x120, 180x50x120, 540x150x360, 120x80x90.
    // Fitted rule below, boundaries NOT probed. 110430 tuck bottle: N/F/E on.
    if (p.hanging102052) {
        const toMm = p.unit === 'in' ? 25.4 : 1;
        const lengthMm = (p.length ?? 180) * toMm;
        const widthMm = (p.width ?? 50) * toMm;
        const aFlute = lengthMm >= 280 && lengthMm <= 360 && widthMm >= 120;
        const base = lengthMm < 160 ? TO_B : TO_BE;
        return { flutes: aFlute ? [...base, 'a'] : [...base] };
    }
    if (p.tuckBottle110430) return { flutes: TO_E };
    // 112031 (Pacdora 2026-12-29): at L40 N/F/E greyed (no corrugated);
    // default L80 N/F/E+custom on, B/C/BE/A+double greyed; at L160 B on.
    // Boundaries between 40-80 and 80-160 fitted (60/160), not probed.
    if (p.christmas112031) {
        const toMm = p.unit === 'in' ? 25.4 : 1;
        const lengthMm = (p.length ?? 80) * toMm;
        return { flutes: lengthMm < 60 ? [] : lengthMm >= 160 ? TO_B : TO_E };
    }
    // 158230 sweep: N/F/E+custom on, B/C/BE/A+double greyed, kraft 120 greyed.
    if (p.flipTop158230) return { flutes: TO_E };
    // The menu depends on the entered dimensions as well as the template.
    // 128020 live recheck after scrolling to the final White row:
    // 210/250/300/350/400 g and custom white on, kraft 120 g greyed,
    // 190/250/350 g and custom kraft on; art 200/350 g and custom art
    // on; corrugated N/F/E/B and custom (0.8-3 mm) on, C/BE/A and
    // double-wall greyed. The generic 128030 drawer is paper only.
    if (style === 'drawer' && p.drawer128020) return { flutes: TO_B };
    if (measuredOctagonStock(p)) return { flutes: TO_B };
    if (style === 'polygon' && options?.sides === 6) return hexagon112700Stock(p);
    if (style === 'triangle-twist') return twistStock(p);
    if (style === 'square-box') return squareStock(p);
    if (style === 'ribbon-tray') return ribbonStock(p);
    if (style === 'heart-lock') return heartStock(p);
    if (style === 'front-open') return frontOpenStock(p);
    // 163030: E flute is greyed at 60 × 60 × 60 and offered at 61 × 60 × 60 mm.
    if (style === 'platform-lid-base' && p.length !== undefined && (p.unit === 'in' ? p.length * 25.4 : p.length) < 60.5) return { ...STOCK[style], flutes: TO_F };
    if (isInsert310016(p)) return { flutes: TO_BE };
    if (publicRscSize(p)) return { flutes: [...TO_A, ...DOUBLE_WALL, 'ac', 'aa'] };
    const sixGrid = sixGridTop(p);
    if (sixGrid !== null) return { flutes: EVERY_FLUTE.slice(0, EVERY_FLUTE.indexOf(sixGrid) + 1) };
    if (measuredCartonStock(p)) return { flutes: [...TO_A, ...DOUBLE_WALL, 'ac', 'aa', 'bcb'] };
    if (p.measuredPaperPreset && p.unit === 'mm' && !options && !p.flapSizes) {
        // 201010 permits N, F, E, B and custom at the shorter catalogue size.
        if (style === 'half-slotted' && p.construction === 'corrugated'
            && p.length === 300 && p.width === 200 && p.depth === 150) return { flutes: TO_B };
        if (style === 'five-panel-folder' && p.construction === 'corrugated'
            && p.length === 400 && p.width === 120 && p.depth === 80) return { flutes: TO_BE };
        if (style === 'self-lock-tray' && p.construction === 'folding'
            && p.length === 200 && p.width === 150 && p.depth === 50) return { flutes: TO_BE };
    }
    if (p.measuredPaperPreset && p.unit === 'mm' && p.construction === 'folding') {
        // 120100 at 180 × 120 × 50 mm caps BE and custom at 4 mm. A is disabled.
        if (style === 'four-corner-tray' && !options && !p.flapSizes
            && p.length === 180 && p.width === 120 && p.depth === 50) return { flutes: TO_BE };
        // 310260 public Manufacture menu, 22 December 2026. (10001029 is
        // handled for every size below, not only its 60 x 45 x 120 default.)
        if (style === 'inserts-dividers' && !options && !p.flapSizes
            && p.length === 52 && p.width === 52 && p.depth === 150) return { flutes: TO_A };
    }
    if (style === 'insert-support' && p.measuredPaperPreset && p.unit === 'mm' && p.construction === 'folding'
        && !options && !p.flapSizes && p.length === 200.6 && p.width === 100.6 && p.depth === 50.3) return { flutes: TO_BE };
    if (style === 'insert-support') {
        const toMm = p.unit === 'in' ? 25.4 : 1;
        const large = Math.max(p.length ?? 200.6, p.width ?? 100.6, p.depth ?? 50.3) * toMm >= 500;
        return { flutes: large ? TO_A : TO_BE };
    }
    // 310190 material by dimension (re-inspection 2026-12-31): custom
    // corrugated 0.8-3 at small size, 0.8-15 at large (302 default,
    // N-BC on, AB+ greyed). Flute steps follow the generic folding
    // length tiers; boundaries fitted, not probed either side.
    if (style === 'insert-tuck') {
        const lengthMm = (p.length ?? 302) * (p.unit === 'in' ? 25.4 : 1);
        return { flutes: lengthMm > 210 ? [...TO_A, 'bb', 'bc'] : lengthMm > 160 ? TO_BE : lengthMm > 60 ? TO_B : lengthMm > 40 ? TO_F : [] };
    }
    if (measuredTuckStock(p)) return { flutes: [...TO_A, 'bb', 'bc'] }; // 310190 default: AB+ greyed, custom 0.8-15
    // Face Cream Open tuck end box 10001018 only: white to 400g and N/F/E/B flutes
    // as generic reverse tuck, but custom white paperboard is greyed on Pacdora.
    // Party Favor 112030 (scratch inspection 2026-12-31): kraft 120g greyed;
    // custom art ON (0.2-0.5, first-select 0.2). Flutes grow with L (=W):
    // none at 30 (all corrugated greyed, auto-switch white), N/F/E/B +
    // custom 0.8-3 at 160, C/BE/A on at 300, multiwall greyed at every size.
    // Steps follow the generic folding length tiers (boardRange lengthTop:
    // >40 N/F, >60 to B, >160 to BE, >210 to A); boundaries fitted, not
    // probed either side on this box, height effect not checked.
    if (style === 'reverse-tuck' && options?.partyFavor) {
        const lengthMm = (p.length ?? 160) * (p.unit === 'in' ? 25.4 : 1);
        return { flutes: lengthMm > 210 ? TO_A : lengthMm > 160 ? TO_BE : lengthMm > 60 ? TO_B : lengthMm > 40 ? TO_F : [] };
    }
    if (style === 'reverse-tuck' && options?.faceCreamOpenTuck) return { flutes: TO_B, noWhiteCustom: true };
    // Sliding surprise 12802001: white to 400g but custom white greyed, N/F/E
    // flutes; B/C/BE/A and BB/BC/AB greyed but visible (see boxStock below).
    if (style === 'drawer' && options?.slidingSurprise) return { flutes: TO_E, noWhiteCustom: true };
    // Sleeve food 128060: kraft 120g on, custom white greyed, only N-flute + custom corrugated (2026-12-24).
    if (style === 'gift-sleeve' && options?.sleeveFoodBox) return { allKraft: true, flutes: ['n'], noWhiteCustom: true };
    // Inserts/dividers 310370 only (not generic 310260 inserts-dividers, which
    // takes every kraft and flute to A): Kraft 120g and C/BE/A flutes are
    // greyed on Pacdora, N/F/E/B + custom corrugated (0.8-3 mm) are on.
    if (style === 'inserts-dividers' && options?.inserts310370) return { flutes: TO_B };
    // Arc holes paper bag 220041 (read on Pacdora 2026-12-24, in sequence): white 210/250g on,
    // 300g onward greyed; kraft 120/190/250g on, 350g greyed; art 200g and 350g on (350g
    // re-verified selectable on Pacdora 2026-12-26, overall 619.68 = 620 - 0.32); every
    // corrugated subcategory greyed. Not the plain shopping bag's list (220012: white to 350g,
    // every kraft), which this style used to inherit.
    if (style === 'shopping-bag' && options?.arcHolesPaperBag) return { white: 250, lightKraft: true, flutes: [] };
    // Its list at the default size, for a box whose size is not given; the size decides (foldingBoardTop).
    const own: Stock | undefined = style === 'flip-top' && options?.lockFlipTop ? { flutes: TO_B } // 152020
        : style === 'lid-base' && options?.perfumeLid ? { flutes: TO_B } // 16001002
        : style === 'hinged-lid-tray' && options?.window ? { flutes: TO_BE } // bakery box 156221
        : style === 'reverse-tuck' && options?.hangTab ? { flutes: TO_E } // hanging box 100025
        : STOCK[style];
    // 10001038 Square Cosmetics Jar: corrugated N, F, E and custom only;
    // B and thicker are disabled, as is 120 g kraft (no lightKraft). Its
    // E-flute and custom corrugated ranges both top out at 1.5 mm (below).
    if (style === 'reverse-tuck' && options?.cosmeticsJar) return { flutes: TO_E };
    // 128091: 0.5 mm is its largest board at all 79 sizes read on 30 December 2026.
    if (p.giftTrayDrawer128091) return { ...STOCK[style], flutes: [] };
    // 10001029 Body Lotion: N/F/E + custom cap 1.5 at 60 x 45 x 120,
    // B greyed below Custom; re-inspection 2026-12-31: small size all
    // corrugated greyed, large 300 cube N-A on (multiwall greyed).
    // Boundaries fitted at generic folding tiers L <= 40 / L > 60 /
    // L > 210, not probed either side. Scoped to this box only.
    if (style === 'reverse-tuck' && options?.bodyLotion && options.bottom === 'tuck') {
        const lengthMm = (p.length ?? 60) * (p.unit === 'in' ? 25.4 : 1);
        if (lengthMm <= 40) return { flutes: [] };
        if (lengthMm > 210) return { flutes: TO_A };
        return lengthMm > 60 ? { flutes: TO_B } : { flutes: TO_E, fluteMax: 1.5 };
    }
    // 10201103: N/F/E/B + custom at the 75 mm default (C/BE greyed); C/BE open at
    // large sizes and custom corrugated then reaches 4 mm (sweep 2026-12-30).
    // Boundary fitted at L > 160 (generic folding length step), not probed either side.
    if (style === 'reverse-tuck' && options?.buttonholeFaceCream) {
        const lengthMm = (p.length ?? 75) * (p.unit === 'in' ? 25.4 : 1);
        return { flutes: lengthMm > 160 ? TO_BE : TO_B };
    }
    // 112290 (sweep 2026-12-31): N-A + custom corrugated 0.8-5 on at
    // 300x150x180, double/triple greyed; menu changes at small size (41).
    // Flute steps follow the generic folding length tiers (none to 40,
    // N/F to 60, to B to 160, to BE to 210, A above); boundaries fitted,
    // not probed either side. Large-size white/kraft greying was read
    // without its threshold, so paper is not greyed here on a guess.
    if (style === 'gable' && options?.window && (options.bottom ?? 'snap-lock') === 'snap-lock') {
        const lengthMm = (p.length ?? 300) * (p.unit === 'in' ? 25.4 : 1);
        return { flutes: lengthMm > 210 ? TO_A : lengthMm > 160 ? TO_BE : lengthMm > 60 ? TO_B : lengthMm > 40 ? TO_F : [] };
    }
    const top = boardTopAsShown(p) ?? (own || !isNewFoldingBox(p) ? null : commonBoardTop(p));
    if (top === null) return own;
    // 10201801 at 250 x 25 x 30, where no flute is on, greys 400 g white too (read 2026-12-30).
    if (style === 'ampoule-lock-top' && top === 0.5) return { white: 350, flutes: [] };
    const stock = { ...own, flutes: flutesTo(top) };
    if (!hasFluteRule(p)) return stock;
    // Where no flute is on, 400 g white is greyed too (read on every box that small); an E-flute step of 1.5 mm stops there.
    return { ...stock, ...(top < 1 ? { white: 350 as const } : {}), ...(top === 1.5 ? { fluteMax: 1.5 } : {}) };
}

/** Stock of ours that Pacdora does not offer for these boxes ('white' and 'kraft' are only colours). */
const NOT_THERE = ['transparent', 'art-157g', 'white', 'kraft', 'envelope-white-100g', 'envelope-kraft-120g'];

/**
 * Whether a box can be made of a material, as on Pacdora: 'on', 'greyed' (shown, but too thick or too
 * thin for this box) or 'none' (not shown). Null when Pacdora's list says nothing about it: a box that
 * is not in the table, or a material an admin has added.
 */
export function boxStock(params: StockParams, slug: string): 'on' | 'greyed' | 'none' | null {
    if (params.cake161012 && slug === 'kraft-120g') return 'on';
    // 12 checklist boxes (110080/157080/110090/163020/156200/112100/161013/
    // 156004/106010/150040/311030/188260): material list exactly Pacdora's.
    // Admin-library grades Pacdora does not list (kraft 200/300/400g etc.)
    // must not show at all; Pacdora greyed grades stay visible disabled below.
    const CHECKLIST12 = ['tuck-round-lock','flip-top-renovate','tuck-lid-110090','flower-lid-base','flip-top-handle','buckle-lock-mailer','barbie-favor-112100','double-ears-lid-base','tuck-snap-lock','back-open-auto-lock','fefco-0421','fefco-0429','divider-folds','square-lid-base','sleeve-tuck-front','sleeve-mailer','rhombus-lid-base-111100','magnet-flip-top-151040','gift-drawer-insert'];
    const PACDORA_LIST = ['white-210g','white-250g','white-300g','white-350g','white-400g','white-custom','kraft-120g','kraft-190g','kraft-250g','kraft-350g','kraft-custom','art-200g','art-350g','art-custom','corrugated-n','corrugated-f','corrugated-e','corrugated-b','corrugated-c','corrugated-be','corrugated-a','corrugated-custom','corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa'];
    const frontTabLock = isFrontTabLock151120(params);
    if ((frontTabLock || CHECKLIST12.includes(params.style)) && !PACDORA_LIST.includes(slug)) return 'none';
    // 10201103 closed Pacdora list: admin kraft 200/300/400g etc. do not show (Sarim);
    // listed greyed grades (kraft 120g, C/BE/A at small size) stay visible below.
    if (params.options?.buttonholeFaceCream && !PACDORA_LIST.includes(slug)) return 'none';
    if (params.options?.buttonholeFaceCream && /^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug)) return 'greyed';
    // 112290 closed Pacdora list: admin grades Pacdora does not list
    // (art 157g, kraft 200/300/400g etc.) do not show; double/triple
    // flutes stay visible greyed below Custom, never hidden/selectable.
    const gable112290 = params.style === 'gable' && !!params.options?.window
        && (params.options.bottom ?? 'snap-lock') === 'snap-lock';
    if (gable112290 && !PACDORA_LIST.includes(slug)) return 'none';
    if (gable112290 && /^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug)) return 'greyed';
    // 112290 at small size the thicker single flutes are likewise shown
    // greyed (stockOf tiers above), not hidden by the flute check below.
    if (gable112290 && /^corrugated-(e|b|c|be|a)$/.test(slug)) {
        const stock112290 = stockOf(params);
        if (stock112290 && !stock112290.flutes.includes(slug.slice('corrugated-'.length))) return 'greyed';
    }
    // 361011 is chipboard only: no white/kraft/art/corrugated/wrap menu,
    // with or without the profile flag on a saved draft.
    if (isFlipTopMagnetic361011(params)) return slug.startsWith('greyboard-') ? 'on' : 'none';
    if (params.style === 'octagon-flip-top' && !measuredOctagonStock(params)) return slug === 'corrugated-e' ? 'on' : 'none';
    // 153080 marks 120 g Kraft disabled at the measured Manufacture preset.
    if (slug === 'kraft-120g' && params.style === 'double-snap-lock' && params.measuredPaperPreset
        && params.construction === 'folding' && params.unit === 'mm' && !params.options && !params.flapSizes
        && params.length === 306 && params.width === 201 && params.depth === 61) return 'greyed';
    // 157080 corrugated past B-flute (C/BE/A/multiwall) is listed greyed.
    if (params.style === 'flip-top-renovate' && /^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug)) return 'greyed';
    // 110080: kraft 120g and every flute past B are shown greyed on Pacdora.
    if (params.style === 'tuck-round-lock'
        && (slug === 'kraft-120g' || /^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug))) return 'greyed';
    // 181600: art-200g is greyed on Pacdora (art-350g and art custom are on),
    // and every corrugated flute past N is shown greyed, not hidden.
    if (params.style === 'tree-holiday' && slug === 'art-200g') return 'greyed';
    // 310190 closed Pacdora list: admin grades Pacdora does not list
    // (art 157g, extra kraft) never show; listed greyed stay visible.
    if (params.style === 'insert-tuck' && !PACDORA_LIST.includes(slug)) return 'none';
    // 310190: art grades/custom greyed at default (2026-12-31), shown not hidden.
    if (params.style === 'insert-tuck' && /^art-/.test(slug)) return 'greyed';
    // 310190: AB+ multiwall greyed below Custom at every size.
    if (params.style === 'insert-tuck' && /^corrugated-(ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug)) return 'greyed';
    // 151010 closed Pacdora list: admin grades Pacdora does not list
    // (art 157g, extra kraft) never show; listed greyed stay visible.
    if (params.style === 'fefco-0409' && !PACDORA_LIST.includes(slug)) return 'none';
    // 151010 re-inspection 2026-12-31: art 200g greyed at baseline/large,
    // enabled only at small size (boundary fitted, not probed both sides).
    if (params.style === 'fefco-0409' && slug === 'art-200g') {
        const toMm = params.unit === 'in' ? 25.4 : 1;
        const largest = Math.max(params.length ?? 305, params.width ?? 202, params.depth ?? 62) * toMm;
        return largest <= 160 ? 'on' : 'greyed';
    }
    // 151010: AC/AA/triple-wall shown greyed below Custom, never hidden;
    // BB/BC/AB stay on via stock.flutes below.
    if (params.style === 'fefco-0409' && /^corrugated-(ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug)) return 'greyed';
    if (params.style === 'tree-holiday' && /^corrugated-/.test(slug)
        && slug !== 'corrugated-n' && slug !== 'corrugated-custom') return 'greyed';
    if (params.style === 'octagon-flip-top' && !measuredOctagonStock(params)) return slug === 'corrugated-e' ? 'on' : 'none';
    // 153080 marks 120 g Kraft disabled at the measured Manufacture preset.
    if (slug === 'kraft-120g' && params.style === 'double-snap-lock' && params.measuredPaperPreset
        && params.construction === 'folding' && params.unit === 'mm' && !params.options && !params.flapSizes
        && params.length === 306 && params.width === 201 && params.depth === 61) return 'greyed';
    // 112100 verified live 2026-12-24: only N/F/Custom corrugated enabled;
    // E/B/C/BE/A and every multiwall grade shown greyed, not hidden.
    if ((params.style === 'barbie-favor-112100' || params.style === 'polygonal-lid-181220') && /^corrugated-/.test(slug)
        && !['corrugated-n', 'corrugated-f', 'corrugated-custom'].includes(slug)) return 'greyed';
    // 106010: kraft 120g and the double walls are shown greyed on Pacdora; the single flutes go by the size (boardRange.ts).
    if (params.style === 'back-open-auto-lock'
        && (slug === 'kraft-120g' || /^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug))) return 'greyed';
    // 156004: every multiwall grade shown greyed (verified 2026-12-24),
    // the single flutes go by the size (boardRange.ts); kraft 120g greyed (not in that sweep, kept as before).
    if (params.style === 'tuck-snap-lock'
        && (slug === 'kraft-120g' || /^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug))) return 'greyed';
    // 156410 live 2026-12-31: every white and art grade (incl. custom) is
    // selectable, against an earlier reading of 2026-12-28; only 120 g kraft is greyed.
    if (params.style === 'buckle-lock-mailer' && slug === 'kraft-120g') return 'greyed';
    // 111100 user check against Pacdora 2026-12-29: art grades (incl.
    // custom) are selectable, kraft-120g shown greyed; corrugated E/B
    // and thicker greyed via flutes: TO_F.
    if (params.style === 'rhombus-lid-base-111100' && slug === 'kraft-120g') return 'greyed';
    // 157080 lists 120g kraft (0.17 mm) greyed out, not selectable.
    if (slug === 'kraft-120g' && params.style === 'flip-top-renovate') return 'greyed';
    const stock = stockOf(params);
    if (!stock) return null;
    if (params.style === 'tuck-lid-110090' || params.style === 'christmas-heart-112060') {
        // Authoritative sweep 2026-12-23: kraft 190/250/350 + Custom on,
        // 120g greyed (earlier 200/300/400 report was wrong); multiwall greyed.
        // The single flutes go by the size (boardRange.ts).
        if (slug === 'kraft-120g') return 'greyed';
        if (['kraft-200g', 'kraft-300g', 'kraft-400g'].includes(slug)) return 'none';
        if (/^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(slug)) return 'greyed';
    }
    if (NOT_THERE.includes(slug)) return 'none';
    // 128020's Pacdora list is White/Kraft/Art/Corrugated only: rigid wrap
    // library rows (leatherette/linen/wrap paper) are not offered, even if
    // the library ticks them for folding. Scoped to this box; rigid boxes
    // keep their wraps.
    if (params.style === 'drawer' && params.drawer128020
        && ['leatherette', 'linen', 'wrap-paper'].includes(slug)) return 'none';
    const when = (ok: boolean) => (ok ? 'on' : 'greyed');

    const doubleWall = /^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.exec(slug)?.[1];
    // Pacdora 112310 lists these boards, but disables them for this template.
    if (doubleWall && params.style === 'fefco-0217') return 'greyed';
    // Pacdora 160010 lists the triple-wall grades too (2026-12-23); they were not
    // switched individually, so list them greyed rather than hiding or enabling them.
    if (doubleWall && params.style === 'fefco-0300' && ['bcb', 'bac', 'baa', 'aca', 'aaa'].includes(doubleWall)) return 'greyed';
    // Pacdora 15001002 Sweet Box likewise: N/F/E/B/C/BE/A and custom are
    // on, the double-wall grades (BB/BC/AB/AC/AA and thicker) are disabled.
    const plainMailer150010 = params.style === 'mailer' && !params.options?.sweetBox && !params.options?.fefco0427;
    if (plainMailer150010 && (/^white-\d+g$/.test(slug) || /^art-\d+g$/.test(slug) || slug === 'kraft-120g')) return 'greyed';
    // Pacdora 150010 re-inspection 2026-12-31: double/triple-wall
    // greyed below Custom at every size incl. large 1000x650x200.
    if (doubleWall && plainMailer150010) return 'greyed';
    if (doubleWall && params.style === 'insert-support') return 'greyed';
    // Pacdora 310140 re-inspection 2026-12-31: A onward greyed at
    // default (stock flutes TO_BE, A on only large via stockOf);
    // art grades greyed at large 400x300x150 (threshold fitted to
    // that read, boundary not probed); art 157g and kraft
    // 200/300/400g are not on its list, never offered enabled.
    if (params.style === 'insert-support') {
        if (['art-157g', 'kraft-200g', 'kraft-300g', 'kraft-400g'].includes(slug)) return 'none';
        const toMm = params.unit === 'in' ? 25.4 : 1;
        const large = Math.max(params.length ?? 0, params.width ?? 0, params.depth ?? 0) * toMm >= 400;
        if (large && /^art-/.test(slug)) return 'greyed';
    }
    if (doubleWall && params.style === 'mailer' && params.options?.sweetBox) return 'greyed';
    // Pacdora 150011 FEFCO 0427 (live census 2026-12-28): N/F/E/B/C/BE/A
    // and custom corrugated are enabled and BB/BC are greyed (click-tested,
    // no select; the other double/triple grades were not click-proved).
    // Paperboard selects too, thickness locked per grade: white
    // 210/250/300/350/400 g at 0.27/0.35/0.42/0.5/0.55 mm, kraft
    // 190/250/350 g at 0.26/0.33/0.46 mm, art 200/350 g at 0.2/0.32 mm and
    // custom white/kraft (0.2-0.8 mm) and custom art (0.2-0.5 mm)
    // also select. Only 120 g kraft (0.14 mm) is greyed, click-rejected.
    const fefco0427 = params.style === 'mailer' && !!params.options?.fefco0427;
    if (doubleWall && fefco0427) return 'greyed';
    // 10001038 likewise lists the double-wall grades disabled, not hidden.
    if (doubleWall && params.style === 'reverse-tuck' && params.options?.cosmeticsJar) return 'greyed';
    // 100010 lists C-flute and thicker disabled (up to B-flute on, custom
    // corrugated 0.8-3 mm); the double-wall grades stay listed greyed too.
    if (doubleWall && params.reverseTuck100010) return 'greyed';
    // 112030 likewise: multiwall grades shown greyed, never hidden (the picker
    // leak guard drops 'none' rows, so this must not fall through to 'none').
    if (doubleWall && params.options?.partyFavor) return 'greyed';
    // 10001029 likewise: multiwall greyed below Custom, never hidden.
    if (doubleWall && params.options?.bodyLotion) return 'greyed';
    if (slug === 'art-custom' && stock.noArtCustom) return 'greyed';
    // 128020 likewise: N/F/E/B and custom corrugated are on, C/BE/A and the
    // double-wall grades are listed disabled.
    if (doubleWall && params.style === 'drawer' && params.drawer128020) return 'greyed';
    if (doubleWall && DOUBLE_WALL.includes(doubleWall) && measuredFlipGiftStock(params)) return 'on';
    // 15001103: N-AB on at any size; AC and thicker shown greyed, not hidden.
    if (doubleWall && params.style === 'flip-top-gift') return DOUBLE_WALL.includes(doubleWall) ? 'on' : 'greyed';
    if (doubleWall && (publicRscSize(params) || publicHscSize(params)) && !stock.flutes.includes(doubleWall)) return 'greyed';
    // Multiwall grades shown greyed, not hidden (156200/150040/311030 verified).
    // Face Cream Open tuck end box (Pacdora 10001018, reverse tuck): BB/BC/AB flutes are
    // shown greyed out, not hidden. Scoped to this box only; other reverse-tuck boxes and
    // AC/AA/triple-wall grades keep their existing hidden ('none') state.
    if (doubleWall && DOUBLE_WALL.includes(doubleWall) && params.options?.faceCreamOpenTuck) return 'greyed';
    // Sliding surprise 12802001 only: BB/BC/AB likewise shown greyed, not hidden;
    // other drawer boxes and AC/AA/triple-wall grades keep 'none'.
    if (doubleWall && DOUBLE_WALL.includes(doubleWall) && params.options?.slidingSurprise) return 'greyed';
    // Sleeve food 128060 only: BB/BC/AB likewise shown greyed, not hidden;
    // other gift-sleeve boxes and AC/AA/triple-wall grades keep 'none'.
    if (doubleWall && DOUBLE_WALL.includes(doubleWall) && params.options?.sleeveFoodBox) return 'greyed';
    // Inserts/dividers 310370 only: BB/BC/AB likewise shown greyed, not hidden;
    // generic inserts-dividers and AC/AA/triple-wall grades keep 'none'.
    if (doubleWall && DOUBLE_WALL.includes(doubleWall) && params.options?.inserts310370) return 'greyed';
    // Arc holes paper bag 220041 only: BB/BC/AB likewise shown greyed, not hidden;
    // plain shopping bag and AC/AA/triple-wall grades keep 'none'.
    if (doubleWall && DOUBLE_WALL.includes(doubleWall) && params.options?.arcHolesPaperBag) return 'greyed';
    // 158230: double/triple wall shown greyed at every size (Pacdora 2026-12-29), never hidden.
    if (doubleWall && params.flipTop158230) return 'greyed';
    // 151120 lists every thicker flute, including the multiwall grades, disabled.
    if (doubleWall && frontTabLock) return 'greyed';
    // 112700: every double/triple-wall grade (BB/BC/AB/AC/AA/BCB/BAC/
    // BAA/ACA/AAA) is listed greyed on Pacdora (900 x 300, 2026-12-30),
    // not hidden.
    if (doubleWall && params.style === 'polygon' && params.options?.sides === 6) return 'greyed';
    if (doubleWall && HEAVY_STYLES.includes(params.style)) return when(stock.flutes.includes(doubleWall));
    if (doubleWall) return stock.flutes.includes(doubleWall) ? 'on' : ['flower-lid-base','four-sided-corner-flip-top','double-ears-lid-base','flip-top-rectangle-150083','square-lid-base','flip-top-handle','buckle-lock-mailer','fefco-0421','fefco-0429','divider-folds','divider-monolithic','rhombus-lid-base-111100','magnet-flip-top-151040','gift-drawer-insert','insert-tuck'].includes(params.style) ? 'greyed' : 'none';
    // 310330: Pacdora greys the thicker flutes on a shallow box. Verified live: at depth 83.5
    // N/F/E/B are on (C greyed), at depth 22 only N/F are on (E/B greyed). A single-wall flute is
    // offered only where its caliper fits the depth, fitted to those two points as
    // caliper <= depth/28 + 0.5 (so E-flute needs depth >= ~28, B-flute >= ~70); N is always kept.
    // PROVISIONAL between/outside those depths — not yet swept, do not treat as fully matched.
    if (params.style === 'divider-monolithic' && params.depth !== undefined) {
        const caliper: Record<string, number> = { n: 1, f: 1.2, e: 1.5, b: 3 };
        const f = /^corrugated-(f|e|b)$/.exec(slug)?.[1];
        if (f && caliper[f] > params.depth / 28 + 0.5) return 'greyed';
    }
    const flute = /^corrugated-(n|f|e|b|c|be|a|custom)$/.exec(slug)?.[1];
    // 150020: a flute over the thickest board Pacdora draws at the size is greyed (its project/knife answers, 2026-12-30).
    if (params.style === 'fefco-0429' && flute && FLUTE_BOARD[flute] && params.length && params.width && params.depth) {
        const [L, W, D] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit ?? 'mm'));
        if (FLUTE_BOARD[flute] > fefco0429Limit(L, W, D)) return 'greyed';
    }
    // 150040 and 310330: the same, by their own answers. On 310330 Pacdora's list left F on where the limit is 1 (400 x 152 x 22).
    const limitOf = params.style === 'fefco-0421' ? fefco0421Limit : params.style === 'divider-monolithic' ? dividerMonolithicLimit : undefined;
    if (limitOf && flute && FLUTE_BOARD[flute] && params.length && params.width && params.depth) {
        const [L, W, D] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit ?? 'mm'));
        const board = params.style === 'divider-monolithic' && flute === 'f' ? 1 : FLUTE_BOARD[flute];
        if (board > limitOf(L, W, D)) return 'greyed';
    }
    if (flute) return when(flute === 'custom' ? stock.flutes.length > 0 : stock.flutes.includes(flute));
    // White 120/190/230 g are not on 128020's live list (2026-12-28:
    // 210/250/300/350/400 g + custom only), so a library row for one of
    // these grades must not leak onto it or onto boxes whose recorded
    // white list starts at 210 g (112310 FEFCO 0217, 15001002 Sweet
    // Box, 150011 FEFCO 0427): these lighter library rows are not
    // displayed in the picker.
    if (['white-120g', 'white-190g', 'white-230g'].includes(slug)) {
        return 'none';
    }
    const white = /^white-(210|250|300|350|400)g$/.exec(slug)?.[1];
    if (white) return when(!stock.noPaper && Number(white) <= (stock.white ?? 400));
    if (slug === 'kraft-120g' && (params.christmas112031 || params.flipTop158230)) return 'greyed';
    const noPaperSlugs = ['kraft-120g', 'kraft-350g', 'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom'];
    if (stock.noPaper && noPaperSlugs.includes(slug)) return 'greyed';
    if (slug === 'kraft-120g') return fefco0427 ? 'greyed' : when(!!stock.lightKraft || !!stock.allKraft);
    if (slug === 'kraft-350g') return when(!stock.lightKraft || !!stock.allKraft);
    if (slug === 'white-custom' && stock.noWhiteCustom) return 'greyed';
    if (slug === 'art-350g' && stock.noArt350) return 'greyed';
    if (slug === 'kraft-190g' && stock.noKraft190) return 'greyed';
    const paper = ['white-custom', 'kraft-190g', 'kraft-250g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom'].includes(slug);
    if (paper) return 'on';
    // Closed Pacdora lists: an admin-library row Pacdora does not list
    // for these templates must not join their picker enabled just
    // because it is ticked for the construction. Other boxes keep the
    // admin-materials feature (null: Pacdora's list says nothing).
    const closedList = params.style === 'fefco-0217'
        // 112700 hexagon: Pacdora list is White/Kraft/Art/Corrugated only
        // (2026-12-30); seeded kraft 200/300/400g and specialty rows must
        // not leak in selectable.
        || (params.style === 'polygon' && params.options?.sides === 6)
        || (params.style === 'drawer' && !!params.drawer128020)
        // 10001038's picker list is likewise closed (White/Kraft/Art/
        // Corrugated grades only, census 2026-12-28): an unknown or
        // admin-library slug is 'none', not a null leak. The listed
        // grades above (custom papers included) are unaffected.
        || (params.style === 'reverse-tuck' && !!params.options?.cosmeticsJar)
        || !!params.reverseTuck100010
        || (params.style === 'mailer' && (!!params.options?.sweetBox || fefco0427));
    return closedList ? 'none' : null;
}

/**
 * Proven unavailable stock for this box: listed by Pacdora but greyed
 * (too thick or too thin), so it must not be picked or saved. On the
 * closed-list boxes (10001038, 150011, 128020; census 2026-12-28) a
 * 'none' stock is likewise proven not offered -- white 120/190/230 g,
 * greyboard, wrap rows and admin rows Pacdora does not list -- and
 * the picker hides it, validateParams rejects it and the PHP guard
 * refuses to save it, so the store must not select it either.
 * Colours ('white', 'kraft', a custom hex) say nothing about the
 * stock and stay exempt, as on every other box, where 'none' and
 * null (admin-added materials Pacdora's list says nothing about)
 * still pass so the colour picker and admin-materials feature keep
 * working.
 */
export function isUnavailableStock(params: StockParams, slug: string): boolean {
    const state = boxStock(params, slug);
    if (state === 'greyed') return true;
    if (state !== 'none') return false;
    const closedList = (params.style === 'reverse-tuck' && !!params.options?.cosmeticsJar)
        || !!params.reverseTuck100010
        || (params.style === 'mailer' && !!params.options?.fefco0427)
        || (params.style === 'polygon' && params.options?.sides === 6)
        || (params.style === 'drawer' && !!params.drawer128020);
    const isColour = slug === 'white' || slug === 'kraft' || /^#[0-9a-f]{6}$/i.test(slug);
    return closedList && !isColour;
}

/**
 * Whether a size edit changes a flute that no longer fits this box (fitStockToSize). Only for the boxes of the rules in
 * boardRange.ts and the three with a list of their own here; the other boxes keep the flute that was picked.
 */
export const flutesFollowSize = (params: StockParams): boolean =>
    (hasFluteRule(params) && foldingBoardTop(params) !== null) || (isNewFoldingBox(params) && commonBoardTop(params) !== null) || ['triangle-twist', 'square-box', 'platform-lid-base'].includes(params.style);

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

/** A custom paperboard or art paper: any thickness in this range, mm, on a box that takes every weight but 120 g kraft. */
export const PAPER_RANGE: Record<string, readonly [number, number]> = {
    'white-custom': [0.2, 0.8],
    'kraft-custom': [0.2, 0.8],
    'art-custom': [0.2, 0.5],
};

/**
 * The thickness range of a custom paper on this box, or null when `slug` is not one. Pacdora ties it to the
 * weights the box takes (read 2026-12-29 on 14 boxes, docs/pacdora-thickness-limits.md): from 0.1 mm where 120 g
 * kraft is offered, up to 0.5 mm where 400 g white is greyed and 0.4 mm where 300 g is greyed too.
 */
export function paperRange(params: StockParams | null, slug: string): readonly [number, number] | null {
    const range = PAPER_RANGE[slug];
    if (params?.cake161012 && range) return [0.1, 0.5];
    const stock = params ? stockOf(params) : undefined;
    if (!range || !stock || stock.noPaper) return range ?? null;
    const min = stock.customMin ?? (stock.lightKraft || stock.allKraft ? 0.1 : 0.2);
    const max = stock.white === 250 ? 0.4 : stock.white === 350 ? 0.5 : 0.8;
    return [min, Math.min(range[1], max)];
}

/** Custom corrugated board starts this thin on every box. */
export const CUSTOM_FLUTE_MIN = 0.8;

/**
 * The thickest board a box takes, in mm, as Pacdora works it out from the flutes it allows: the top
 * of the thickest one, or its bottom when that would reach the next flute (which the box does not
 * take). So up to B-flute is 3, up to BE-flute 4, up to A-flute 5, N and F only 1. Null for a box
 * whose stock is not known or that takes no flute.
 */
export function boxMaxThickness(params: StockParams): number | null {
    // 110430's E-flute tops at 1.8 on Pacdora (2026-12-28), below the generic
    // E range top of 2 in FLUTE_RANGE, so the generic rule below overstates it.
    if (params.tuckBottle110430) return 1.8;
    // 112030: no hard cap — custom corrugated top follows the size-grown
    // flute list above (3 at 160, 4 to BE, 5 to A; large custom range unread).
    if (params.style === 'flip-top-gift') return 7; // 15001103 custom corrugated 0.8-7, AB fixed 7
    if (params.style === 'fefco-0409') return 7; // 151010 custom corrugated 0.8-7 (re-inspection 2026-12-31)
    // 10001038: E-flute is 1.1-1.5 mm and custom corrugated 0.8-1.5 mm on
    // Pacdora, under the generic E-flute top of 2 mm. Capping the box here
    // clamps both ranges in thicknessRange (materials.ts).
    if (params.style === 'reverse-tuck' && params.options?.cosmeticsJar) return 1.5;
    // 112310: named flutes run to A (live 2026-12-28) and the recorded
    // custom corrugated range is 0.8-5 mm; keep that top here.
    if (params.style === 'fefco-0217') return 5;
    if (params.style === 'octagon-flip-top') return measuredOctagonStock(params) ? 3 : 1.5;
    // 310190 custom corrugated by size: 0.8-15 large, else the generic
    // flute-list top below (3 at small/B, 4 to BE, 1 to F).
    if (params.style === 'insert-tuck' && (params.length ?? 302) * (params.unit === 'in' ? 25.4 : 1) > 210) return 15;
    // 112100/150083: F-flute DXF at t=1.2 (2026-12-24), F editable full 1-1.2.
    if (params.style === 'barbie-favor-112100' || params.style === 'flip-top-rectangle-150083') return 1.2;
    // 156004 enables flutes to BE: generic rule below caps board at 4 (BE bottom).
    const sixGrid = sixGridTop(params);
    if (sixGrid !== null) return SIX_GRID_MOST[sixGrid];
    if (measuredCartonStock(params)) return 10;
    const { flutes = [], fluteMax } = stockOf(params) ?? {};
    if (fluteMax) return fluteMax;
    const top = FLUTE_ORDER.filter((f) => flutes.includes(f)).pop();
    if (!top) return null;
    // 156260's AB-flute and its custom board both stop at 7 mm.
    if (params.style === 'flip-top-folio' && top === 'ab') return FLUTE_RANGE.ab[0];
    // E-flute is its last only under 30 mm of height, and both stop at 1.5 mm there.
    if (params.style === 'flip-top-folio' && top === 'e') return 1.5;
    const [low, high] = FLUTE_RANGE[top];
    const next = FLUTE_ORDER[FLUTE_ORDER.indexOf(top) + 1];
    return top !== LAST_STOCKED && next && high >= FLUTE_RANGE[next][0] ? low : high;
}
