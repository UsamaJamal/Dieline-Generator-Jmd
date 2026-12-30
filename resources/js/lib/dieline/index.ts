import type { BoxOptions, BoxParams, BoxStyle, DielineResult } from '../../types/design';
import { centroid, toMm } from './geometry';
import { buildDielineResult } from './result';
import { generateBag } from './styles/bag';
import { generateCakeGable } from './styles/cake-gable';
import { generateCordGable } from './styles/cord-gable';
import { cakeBagPleat, generateCakeBag } from './styles/cake-bag';
import { generateTuckTopDisplay } from './styles/tuck-top-display';
import { generateCube } from './styles/cube';
import { generateFivePanelFolder } from './styles/corrugated';
import { generateFefco0409 } from './styles/fefco-0409';
import { generateEnvelope, generateFolder } from './styles/flat';
import { generateSealEnd } from './styles/folding-extra';
import { generateEditorFourCorner } from './styles/fourCorner120100';
import { generateCarryHandle, generateFlipTop, generateGable } from './styles/handle';
import { generateHexLidBase } from './styles/hex-lid-base';
import { generateGiftSleeve } from './styles/gift-sleeve';
import { generateRollLidBase } from './styles/roll-lid-base';
import { generateLockLidBase } from './styles/lock-lid-base';
import { generateFlipTopEasy } from './styles/flip-top-easy';
import { generateOctagonFlipTop, matchesOctagon158080 } from './styles/octagon-flip-top';
import { generateHangingDisplay } from './styles/hanging-display';
import { generateHookWindow } from './styles/hook-window';
import { generateFishHang } from './styles/fish-hang';
import { generateInsertDivider } from './styles/insert-divider';
import { generateInsertCovered } from './styles/insert-covered';
import { generateInsertTuck } from './styles/insert-tuck';
import { boxMaxThickness, boxStock, CUSTOM_FLUTE_MIN, FLUTE_RANGE, measuredCartonStock, PAPER_RANGE } from '../three/boxStock';
import { isTuck310190 } from './styles/tuck310190Profile';
import { generateInsertSupport } from './styles/insert-support';
import { generateDoubleSnapLock } from './styles/double-snap-lock';
import { generateInsertsDividers } from './styles/inserts-dividers';
import { generateFlipTopInsert } from './styles/flip-top-insert';
import { generateRigidMagnetic } from './styles/magnetic';
import { generateFlipTopGift, generateSquareMailer, generateMailer } from './styles/mailer';
import { generateFlipCover } from './styles/flip-cover';
import { generateAmpoule } from './styles/ampoule';
import { generateBarbieGift } from './styles/barbie-gift';
import { generateTrayHandles } from './styles/tray-handles';
import { generateHouseGift } from './styles/house-gift';
import { generateGiftTuck } from './styles/gift-tuck';
import { generatePillow } from './styles/pillow';
import { generateHexagonTuckVariation, generatePolygon } from './styles/polygon';
import { generatePopcorn } from './styles/popcorn';
import { generateRigidLidBase } from './styles/rigid-lid-base';
import { generateRigidDoubleDoor } from './styles/rigid-double-door';
import { generateRigidMagneticGift } from './styles/rigid-magnetic-gift';
import { generateRigidBook } from './styles/rigid-book';
import { generateLockFlipTop } from './styles/lock-flip-top';
import { generateDoubleDoor } from './styles/doubleDoor';
import { generateRigidDrawer } from './styles/rigid-extra';
import { generateRigidShoulder } from './styles/rigid-shoulder';
import { generateSlotted } from './styles/shipping';
import { generateTube } from './styles/tube';
import { generateEditorSleeve240012 } from './styles/sleeve240012';
import { generateBurger, generateSleeve, generateTray } from './styles/trays';
import { generateSelfLockTray } from './styles/self-lock-tray';
import { generateDisplay, generateHingedLidTray, generateInsert } from './styles/trays-extra';
import { generateAutoBottom, generateMacaron, generateReverseTuck, generateStraightTuck } from './styles/tuck';
import { generateDrawer } from './styles/drawer';
import { drawer128020Limits } from './styles/drawer128020Sizes';
import { generateDrawerGift128020 } from './styles/drawerGift128020';
import { generateLidBase } from './styles/two-piece';
import { generateFefco0300 } from './styles/fefco0300';
import { generateFefco0331 } from './styles/fefco0331';
import { generatePerfumeLid } from './styles/perfume-lid';

export * from './boxKind';
export * from './flaps';
export * from './geometry';
export * from './size';
export { BLEED_MM, buildDielineResult, SAFE_MM, sheetBoxes } from './result';
export { magneticSizes, type MagneticSizes } from './styles/magnetic';
export { rigidSizes, WRAP_MM, type RigidSizes } from './styles/rigid';
export * from './uploadedSvg';

type Generator = (params: BoxParams) => DielineResult;

/** Styles the engine can generate today. The rest land in Sprint 1–3 (see the implementation plan). */
const GENERATORS: Partial<Record<BoxStyle, Generator>> = {
    mailer: generateMailer,
    'reverse-tuck': generateReverseTuck,
    'straight-tuck': generateStraightTuck,
    macaron: generateMacaron,
    burger: generateBurger,
    tray: generateTray,
    sleeve: params => generateEditorSleeve240012(params) ?? generateSleeve(params),
    'full-overlap': generateSlotted,
    'half-slotted': generateSlotted,
    'five-panel-folder': generateFivePanelFolder,
    'fefco-0409': generateFefco0409,
    'seal-end': generateSealEnd,
    'auto-bottom': generateAutoBottom,
    'four-corner-tray': generateEditorFourCorner,
    'rigid-lid-base': generateRigidLidBase,
    'rigid-magnetic': generateRigidMagnetic,
    'rigid-drawer': generateRigidDrawer,
    'rigid-shoulder': generateRigidShoulder,
    'rigid-book': (params) => params.options?.doubleDoor ? generateDoubleDoor(params) : generateRigidBook(params),
    'rigid-double-door-open': generateRigidDoubleDoor,
    'rigid-double-door': generateRigidDoubleDoor,
    'rigid-magnetic-gift': generateRigidMagneticGift,
    'rigid-tube': generateTube,
    rsc: generateSlotted,
    'lid-base': (params) => params.options?.perfumeLid ? generatePerfumeLid(params) : generateLidBase(params),
    'fefco-0300': generateFefco0300,
    'fefco-0331': generateFefco0331,
    'self-lock-tray': generateSelfLockTray,
    'hinged-lid-tray': generateHingedLidTray,
    drawer: (params) => params.drawer128020 ? generateDrawerGift128020(params) : generateDrawer(params),
    gable: generateGable,
    'fefco-0217': generateGable,
    'carry-handle': generateCarryHandle,
    'flip-top': (params) => params.options?.lockFlipTop ? generateLockFlipTop(params) : generateFlipTop(params),
    display: generateDisplay,
    pillow: generatePillow,
    'shopping-bag': generateBag,
    polygon: generatePolygon,
    'hexagon-tuck-variation': (params) => generateHexagonTuckVariation({ ...params, depth: params.width }),
    popcorn: generatePopcorn,
    'cord-gable': generateCordGable,
    'cake-gable': generateCakeGable,
    'cake-bag': generateCakeBag,
    'tuck-top-display': generateTuckTopDisplay,
    cube: generateCube,
    'flip-top-gift': generateFlipTopGift,
    'square-mailer': generateSquareMailer,
    'double-snap-lock': generateDoubleSnapLock,
    'inserts-dividers': generateInsertsDividers,
    'flip-top-insert': generateFlipTopInsert,
    'flip-cover-151070': generateFlipCover,
    'buttonhole-ampoule': generateAmpoule,
    'barbie-gift': generateBarbieGift,
    'tray-handles': generateTrayHandles,
    'house-gift': generateHouseGift,
    'tuck-tongue-inserts': generateGiftTuck,
    'tuck-roof-type': generateGiftTuck,
    'tuck-lid': generateGiftTuck,
    'tuck-bottom-buckles': generateGiftTuck,
    'tuck-auto-lock-bottom': generateGiftTuck,
    'hex-lid-base': generateHexLidBase,
    'roll-lid-base': generateRollLidBase,
    'lock-lid-base': generateLockLidBase,
    'flip-top-easy': generateFlipTopEasy,
    'octagon-flip-top': generateOctagonFlipTop,
    'hanging-display': generateHangingDisplay,
    'hook-window': generateHookWindow,
    'fish-hang': generateFishHang,
    'insert-divider': generateInsertDivider,
    'insert-covered': generateInsertCovered,
    'insert-tuck': generateInsertTuck,
    'insert-support': generateInsertSupport,
    'gift-sleeve': generateGiftSleeve,
    envelope: generateEnvelope,
    folder: generateFolder,
    insert: generateInsert,
};

// Default product params are reused by the style-card previews and the active editor. Reuse
// that generated dieline on selection; the signature also invalidates entries if params mutate.
const generatedResultCache = new WeakMap<BoxParams, { signature: string; result: DielineResult }>();

export const SUPPORTED_STYLES = Object.keys(GENERATORS) as BoxStyle[];

/**
 * Which options (BoxOptions) each style understands. The editor shows these controls and the
 * admin product form offers them; anything else in `options` is ignored by the generator.
 */
export const STYLE_OPTIONS: Partial<Record<BoxStyle, (keyof BoxOptions)[]>> = {
    'reverse-tuck': ['bottom', 'hangTab', 'window', 'doubleTray'],
    'straight-tuck': ['bottom', 'hangTab', 'window'],
    gable: ['bottom', 'window'],
    'carry-handle': ['window'],
    'flip-top': ['bottom', 'window'],
    rsc: ['flaps'],
    'lid-base': ['window'],
    'hinged-lid-tray': ['window'],
    drawer: ['window'],
    'shopping-bag': ['window'],
    polygon: ['sides', 'window'],
    envelope: ['window'],
    insert: ['holes'],
};

export function styleOptions(style: BoxStyle): (keyof BoxOptions)[] {
    return STYLE_OPTIONS[style] ?? [];
}

/** What each style does when an option is left out (the generators' own defaults). */
export function optionDefaults(style: BoxStyle): Required<Pick<BoxOptions, 'bottom' | 'sides' | 'flaps' | 'holes'>> {
    return {
        bottom: style === 'gable' || style === 'carry-handle' || style === 'flip-top' ? 'snap-lock' : 'tuck',
        sides: 6,
        flaps: 'rsc',
        holes: { rows: 2, cols: 3, shape: 'round' },
    };
}

export function isStyleSupported(style: BoxStyle): boolean {
    return style in GENERATORS;
}

export class UnsupportedStyleError extends Error {
    constructor(public readonly style: BoxStyle) {
        super(`Dieline style "${style}" is not supported yet.`);
        this.name = 'UnsupportedStyleError';
    }
}

export class InvalidParamsError extends Error {
    constructor(public readonly errors: string[]) {
        super(`Invalid box parameters: ${errors.join('; ')}`);
        this.name = 'InvalidParamsError';
    }
}

/** Limits in mm. Admin-editable limits per product can replace these later. */
export const LIMITS = {
    dimension: { min: 20, max: 1200 },
    thickness: { min: 0.1, max: 10 },
} as const;

/** Sizes in inches are kept to 4 decimals, so a limit in mm comes back up to this much (mm) off. */
const ROUNDING = 0.002;
const outside = (mm: number, { min, max }: { min: number; max: number }) => mm < min - ROUNDING || mm > max + ROUNDING;


/**
 * The six Pacdora boxes with a material menu (the seventh, Flip Top
 * Magnetic 361011, is rigid chipboard 0.5-4 mm, enforced above): FEFCO
 * 0217 112310, FEFCO 0300 160010, Sweet 15001002, Square Cosmetics Jar
 * 10001038, Drawer Gift 128020 and FEFCO 0427 150011. Their board is
 * not any thickness in the global 0.1-10 mm range: each enabled stock
 * has its own range (boxStock / materials thicknessRange), and a stock
 * Pacdora greys out for the box cannot be picked for it.
 */
function isMaterialBox(params: BoxParams): boolean {
    return (params.style === 'fefco-0217' && !!params.measuredPaperPreset)
        || (params.style === 'fefco-0300' && !!params.measuredPaperPreset)
        || (params.style === 'mailer' && !!(params.options?.sweetBox || params.options?.fefco0427))
        || (params.style === 'reverse-tuck' && !!params.options?.cosmeticsJar)
        || (params.style === 'drawer' && !!params.drawer128020);
}

/** Fixed paperboard/art calipers in mm (materials.ts MATERIAL_COLORS). */
const FIXED_CALIPER: Record<string, number> = {
    'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55,
    'kraft-120g': 0.14, 'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46,
    'art-200g': 0.2, 'art-350g': 0.32,
};

/**
 * A stock's thickness range on this box, mirroring materials.ts
 * thicknessRange from the boxStock data (importing materials.ts here
 * would pull React and the catalogue into the dieline engine). Null
 * when the range is not known locally (a library grade such as white
 * 120 g, a triple-wall grade): the box envelope below still applies.
 * A greyed flute keeps its own range, so a saved 112310 design in the
 * recorded B/C/BE/A geometry still validates at its caliper.
 */
function stockThicknessRange(params: BoxParams, slug: string): readonly [number, number] | null {
    // 128020's 350 g white is fixed at 0.5 mm (live 2026-12-28).
    const boxMax = boxMaxThickness(params);
    if (slug === 'corrugated-custom') return [CUSTOM_FLUTE_MIN, Math.max(boxMax ?? FLUTE_RANGE.ab[1], CUSTOM_FLUTE_MIN)];
    const flute = /^corrugated-([a-z]+)$/.exec(slug)?.[1];
    if (flute && FLUTE_RANGE[flute]) {
        const [min, top] = FLUTE_RANGE[flute];
        // Cut off at the thickest board the box takes (10001038 E-flute
        // tops out at 1.5 mm); a flute past that keeps its own range.
        return [min, boxMax !== null && boxMax >= min ? Math.min(top, boxMax) : top];
    }
    if (PAPER_RANGE[slug]) return PAPER_RANGE[slug];
    const fixed = FIXED_CALIPER[slug];
    return fixed === undefined ? null : [fixed, fixed];
}

/** Slugs that name a stock (not a colour such as 'white'/'kraft' or a custom colour). */
const isStockSlug = (slug: string) =>
    /^(white|kraft|art)-(\d+g|custom)$/.test(slug) || /^corrugated-[a-z]+$/.test(slug)
    || ['transparent', 'leatherette', 'linen', 'wrap-paper'].includes(slug);

/** Returns a list of human-readable problems; an empty list means the params are usable. */
/**
 * `material` is the design's selected stock slug when the caller knows
 * it: a stock Pacdora greys out (or does not list) for one of the six
 * material boxes is then rejected, and the thickness must lie in that
 * stock's range. Without it, the stock carried in the params
 * (measuredEditorStock) is range-checked and the thickness must lie
 * inside the box's enabled-stock envelope, so a saved design still
 * draws at a recorded caliper (112310 B-flute) while a board no
 * enabled stock allows (Drawer C-flute, Sweet BB-flute, 0427 kraft 120 g)
 * no longer validates on the global range alone.
 */
export function validateParams(params: BoxParams, material?: string): string[] {
    const errors: string[] = [];
    const drawerLimits = drawer128020Limits(params, params.measuredEditorStock ?? material);
    const dims: [keyof Pick<BoxParams, 'length' | 'width' | 'depth'>, string][] = [
        ['length', 'Length'],
        ['width', 'Width'],
        ['depth', 'Depth'],
    ];
    for (const [key, label] of dims) {
        const value = params[key];
        if (!Number.isFinite(value)) {
            errors.push(`${label} must be a number.`);
            continue;
        }
        const mm = toMm(value, params.unit);
        const drawerBound = drawerLimits?.[key];
        if (drawerBound) {
            if (outside(mm, drawerBound)) errors.push(`${label} must be between ${drawerBound.min} and ${drawerBound.max} mm.`);
            continue;
        }
        if (outside(mm, LIMITS.dimension)) {
            errors.push(`${label} must be between ${LIMITS.dimension.min} and ${LIMITS.dimension.max} mm.`);
        }
    }
    if (params.construction === 'rigid' && params.rigid) {
        const r = params.rigid;
        const depth = toMm(params.depth, params.unit);
        // The magnetic gift box's turn-ins are on its cover, not on the tray's walls: the generator fits them to it.
        // The 361011 profile's turn-in (30 mm) is likewise internal and has no
        // editor field, so a shallower Manufacture depth must not fail on it.
        const turnInLimit = params.style === 'rigid-magnetic-gift'
            || (params.style === 'rigid-magnetic' && params.rigidCoreProfile === 361011) ? Infinity : depth;
        if (r.turnIn !== undefined && (toMm(r.turnIn, params.unit) < 5 || toMm(r.turnIn, params.unit) >= turnInLimit)) {
            errors.push('Turn-in must be at least 5 mm and less than the depth.');
        }
        if (r.lidDepth !== undefined && toMm(r.lidDepth, params.unit) < 5) {
            errors.push('Lid depth must be at least 5 mm.');
        }
        if (r.boardThickness !== undefined && (r.boardThickness <= 0 || toMm(r.boardThickness, params.unit) > 6)) {
            errors.push('Chipboard must be thicker than 0 and at most 6 mm.');
        }
        // Pacdora 361011 (Flip Top Magnetic) is rigid with no material menu:
        // its custom board thickness is 0.5-4 mm (default 2 mm). The editor
        // clamps the Chipboard field to that range; enforce it here too so a
        // loaded design outside it errors instead of drawing a wrong die.
        if (params.style === 'rigid-magnetic' && params.rigidCoreProfile === 361011) {
            const boardMm = toMm(r.boardThickness ?? params.thickness, params.unit);
            if (!Number.isFinite(boardMm) || outside(boardMm, { min: 0.5, max: 4 })) {
                errors.push('Chipboard must be between 0.5 and 4 mm for this box.');
            }
        }
    }
    // A pillow box's faces bow into arcs; deeper than half its width they would have to fold back
    // past flat at the side creases, which board cannot do.
    if (params.style === 'pillow' && errors.length === 0 && params.depth > params.width / 2) {
        errors.push('For a pillow box the depth can be at most half the width.');
    }
    if (params.style === 'cake-bag' && errors.length === 0) {
        const [L, W, D, t] = [params.length, params.width, params.depth, params.thickness].map((v) => toMm(v, params.unit));
        if (2 * cakeBagPleat(W, D, t) > L) errors.push('The bag is too short for its width and height: the folds of its two sides would meet inside.');
    }
    const holes = params.options?.holes;
    if (params.style === 'insert' && holes) {
        for (const [key, label] of [
            ['rows', 'Rows'],
            ['cols', 'Columns'],
        ] as const) {
            if (!Number.isInteger(holes[key]) || holes[key] < 1 || holes[key] > 12) errors.push(`${label} must be a whole number from 1 to 12.`);
        }
    }
    const t = toMm(params.thickness, params.unit);
    // The measured 310190 multiwall sheets exceed the usual 10 mm limit.
    // The 13 mm BAA profile also reaches a quarter of the 52 mm depth.
    // Require the exact stock, caliper, unedited flaps and Manufacture dimensions.
    const thickInsert = t > LIMITS.thickness.max && isTuck310190(params);
    if (measuredCartonStock(params) && params.measuredEditorStock === 'corrugated-bcb' && t !== 10) {
        errors.push('This carton requires 10 mm BCB-flute board.');
    } else if (!Number.isFinite(t) || (!thickInsert && outside(t, LIMITS.thickness))) {
        errors.push(`Thickness must be between ${LIMITS.thickness.min} and ${LIMITS.thickness.max} mm.`);
    } else if (!thickInsert && errors.length === 0 && t * 4 >= Math.min(toMm(params.width, params.unit), toMm(params.depth, params.unit))) {
        errors.push('Board is too thick for this box size.');
    }
    if (isMaterialBox(params) && Number.isFinite(t) && !outside(t, LIMITS.thickness)) {
        const stock = material ?? params.measuredEditorStock;
        // 10001038, 150011 and 128020 have closed stock lists and no
        // recorded-geometry exception for a greyed stock (greyed B
        // clicks convert to custom corrugated on 10001038, Kraft 120 g
        // is click-rejected on all three, 128020 custom white and
        // 150011 custom kraft/art are greyed), so their
        // measuredEditorStock is state-checked even without a material
        // argument; other boxes keep the saved recorded-stock path
        // (e.g. 112310 B-flute).
        const closedStockList = !!(params.options?.cosmeticsJar || params.options?.fefco0427
            || (params.style === 'drawer' && params.drawer128020));
        const stateSlug = material ?? (closedStockList ? params.measuredEditorStock : undefined);
        // A board slug outside the stock pattern (greyboard-2,
        // envelope-white-100g, an admin row) in either the material or
        // measuredEditorStock is not a colour, so it must not leak
        // past the closed list. Colours (white/kraft/#rrggbb) say
        // nothing about the stock. Mirrors the PHP guard. Only a real
        // custom colour (#rrggbb, ColorPicker isHex) is exempt:
        // '#corrugated-b' is a board slug wearing a '#'.
        const isColour = (slug?: string) => slug === 'white' || slug === 'kraft'
            || (!!slug && /^#[0-9a-f]{6}$/i.test(slug));
        // 128020 only: a stock material and a different stock in
        // measuredEditorStock must not both pass just because each
        // is enabled. generateDrawer keys bleed off the measured
        // slug (paper 3 mm, corrugated 5 mm), so white-210g at
        // 0.27 mm carrying measured corrugated-b drew a 5 mm bleed
        // design area while validation passed. drawingForMaterial
        // sets measuredEditorStock from the selected stock, so on
        // this box the two slugs agree whenever both name a stock;
        // a colour measured slug behind a stock material disagrees
        // too (corrugated-custom at 0.8 mm carrying 'white' drew
        // the 3 mm paper bleed). An empty measured slug is not a
        // slug either (the PHP
        // guard already refuses it). A colour material behind a
        // measured stock stays allowed. Mirrors BoxMaterialStock.
        const drawerStockMismatch = params.style === 'drawer' && !!params.drawer128020
            && !!material && isStockSlug(material)
            && (params.measuredEditorStock === ''
                || (!!params.measuredEditorStock && params.measuredEditorStock !== material
                    && (isStockSlug(params.measuredEditorStock) || isColour(params.measuredEditorStock))));
        // A non-string slug is not a slug either: an array such as
        // ['corrugated-b'] coerces through the regexes above and
        // boxStock as an enabled stock, so validation passed and
        // generateDieline then threw a raw TypeError on
        // measuredEditorStock.startsWith instead of refusing the
        // design. An empty slug likewise passes here without a
        // material argument. The PHP guard refuses both on the
        // closed-list boxes; mirror it.
        const unlisted = drawerStockMismatch || (closedStockList
            && [material, params.measuredEditorStock].some((slug) => slug !== undefined && slug !== null
                && (typeof slug !== 'string' || slug === ''
                    || (!isColour(slug) && (!isStockSlug(slug)
                        || boxStock(params, slug) === 'greyed' || boxStock(params, slug) === 'none')))));
        const state = unlisted ? 'none'
            : stateSlug && isStockSlug(stateSlug) ? boxStock(params, stateSlug) : null;
        if (state === 'greyed' || state === 'none') {
            errors.push('This material is not available for this box.');
        } else {
            // A colour material must not bypass the measured stock's
            // own range on the closed-list boxes (white-350g fixed
            // 0.5 mm, 10001038 E-flute 1.1-1.5 mm), mirroring
            // BoxMaterialStock.php.
            const measured = params.measuredEditorStock;
            const rangeSlug = material && isStockSlug(material) ? material
                : (closedStockList && measured && isStockSlug(measured) ? measured : stock);
            const range = rangeSlug ? stockThicknessRange(params, rangeSlug) : null;
            // Enabled-stock envelope: custom corrugated fills the gaps
            // between grades, so it is one interval. The floor is the
            // thinnest grade the box takes (120 g kraft, 0.14 mm;
            // 150011, 128020 and 10001038 all grey 120 g kraft out,
            // click-proven 2026-12-28, and their thinnest enabled stock
            // is art 200 g / custom paper at 0.2 mm, so their floor is
            // 0.2 mm) and the top is boxStock's thickest enabled board.
            const envelopeMin = (params.options?.fefco0427 || params.options?.cosmeticsJar || (params.style === 'drawer' && params.drawer128020))
                ? FIXED_CALIPER['art-200g']
                : FIXED_CALIPER['kraft-120g'];
            const envelope = { min: envelopeMin, max: boxMaxThickness(params) ?? LIMITS.thickness.max };
            if (range && outside(t, { min: range[0], max: range[1] })) {
                errors.push(range[0] === range[1]
                    ? `Thickness must be ${range[0]} mm for this material.`
                    : `Thickness must be between ${range[0]} and ${range[1]} mm for this material.`);
            } else if (outside(t, envelope)) {
                errors.push(`Thickness must be between ${envelope.min} and ${envelope.max} mm for this box.`);
            }
        }
    }
    if (params.style === 'octagon-flip-top' && !matchesOctagon158080(params)) {
        errors.push('Octagon Flip Top requires the 250 × 250 × 50 mm Manufacture preset and the recorded thickness for the selected stock.');
    }
    return errors;
}

/**
 * The single entry point used by the 2D editor, the 3D builder and the exporters.
 * Output coordinates are always millimetres with the cut outline starting at (0, 0);
 * the bleed outline extends into negative coordinates by BLEED_MM.
 */
export function generateDieline(params: BoxParams, material?: string): DielineResult {
    // The material is part of the signature: a result cached without it
    // must not bypass the greyed-stock rejection when it is supplied.
    const signature = JSON.stringify([params, material ?? null]);
    const cached = generatedResultCache.get(params);
    if (cached?.signature === signature) return cached.result;

    const generator = GENERATORS[params.style];
    if (!generator) {
        throw new UnsupportedStyleError(params.style);
    }
    const errors = validateParams(params, material);
    if (errors.length) {
        throw new InvalidParamsError(errors);
    }
    // Stock identity drives recorded exceptions (160010 AA SD 37.5, BB Outer);
    // the generator only sees params, so carry the material into it.
    // Drawer 128020 bleed class comes from the stock slug (paper 3 /
    // corrugated 5, ambiguous at t 0.8), so a stock-slug material must
    // reach the generator too; a colour keeps the measured slug.
    const carryMaterial = material && (params.style === 'fefco-0300'
        || (params.style === 'drawer' && params.drawer128020 && isStockSlug(material)));
    const result = generator(carryMaterial ? { ...params, measuredEditorStock: material } : params);
    generatedResultCache.set(params, { signature, result });
    return result;
}

/**
 * One part of a multi-part (rigid) result as its own dieline, starting at (0, 0).
 * The editor shows one part per tab and the 3D view textures each part separately.
 * Folding styles have no parts: the result is returned unchanged.
 */
export function extractPart(result: DielineResult, part: string | null): DielineResult {
    if (!part || !result.parts?.length) return result;
    const panels = result.panels.filter((p) => p.part === part);
    if (!panels.length) return result;
    // A chipboard sheet is cut, not printed: no bleed or safe zone.
    const board = part.endsWith('-board') ? { bleedPath: '', safePath: '' } : {};
    const extracted = {
        ...buildDielineResult(panels, { foldPlane: result.foldPlane, sizes: result.sizes, bleedGlue: result.bleedGlue, ...(result.dxfBleed && { bleed: result.bleed }) }),
        ...(result.dxfBleed && { dxfBleed: true, ...(result.bleed === 0 && { bleedPath: '' }) }),
        ...result.partPaths?.[part],
        ...board,
        chipboard: result.chipboard?.filter((c) => c.part === part),
    };
    // Drawer 128020 (the bleedGlue box): tray side walls and their corner
    // panels share a bbox, so the rebuilt per-part safe path repeats
    // identical outlines (drawer part 25 subpaths, 21 unique). The combined
    // result is deduped in drawer.ts; a per-part SVG/AI export must match.
    if (!result.bleedGlue || !extracted.safePath) return extracted;
    // Trim: polygonsToPath space-joins subpaths, so only the last one
    // has no trailing space and an untrimmed Set kept its duplicate.
    const subpaths = extracted.safePath.split(/(?=M)/).map((s) => s.trim()).filter(Boolean);
    return { ...extracted, safePath: [...new Set(subpaths)].join(' ') };
}

/**
 * Assigns a letter (A, B, C, … then A1, B1 past 26) to each panel in reading order
 * (top-to-bottom in rows, then left-to-right). Keyed by panel id so the 2D canvas,
 * the AI context and colour edits all agree on which panel is "B".
 * Helper panels (turn-in shades etc.) are skipped.
 */
export function panelLetters(panels: { id: string; polygon: { x: number; y: number }[]; faceOf?: string }[]): Map<string, string> {
    // A piece of another panel (faceOf) goes by that panel's letter.
    const real = panels.filter((p) => !p.id.includes('turnin-') && !p.id.startsWith('party-between-') && !p.faceOf && p.polygon.length >= 3);
    const withC = real.map((p) => ({ id: p.id, c: centroid(p.polygon) }));
    withC.sort((a, b) => (Math.abs(a.c.y - b.c.y) > 25 ? a.c.y - b.c.y : a.c.x - b.c.x));
    const map = new Map<string, string>();
    withC.forEach((p, i) => map.set(p.id, i < 26 ? String.fromCharCode(97 + i) : `${String.fromCharCode(97 + (i % 26))}${Math.floor(i / 26)}`));
    return map;
}
