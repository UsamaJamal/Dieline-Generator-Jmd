import { asDrawn } from './drawnBoard';
import { generateSleeveTuck150120 } from './styles/sleeveTuck150120';
import type { BoxOptions, BoxParams, BoxStyle, DielineResult } from '../../types/design';
import { bounds, centroid, fromMm, offset, polygonsToPath, sizeToMm, toMm, translate } from './geometry';
import { rigidOuterDimensions } from './rigidOuter';
import { buildDielineResult } from './result';
import { generateBag } from './styles/bag';
import { generateCakeGable } from './styles/cake-gable';
import { generateCakeHandle } from './styles/cake-handle';
import { generateTuckEndHandle } from './styles/tuck-end-handle';
import { generateGussetedPolygonTube } from './styles/gusseted-polygon-tube';
import { generateRotatingGift } from './styles/rotating-gift';
import { ampouleLockTopBoard } from './styles/ampouleLockTop10201801Profile';
import { generateAmpouleLockTop } from './styles/ampoule-lock-top';
import { generateGiftSleeve128024 } from './styles/gift-sleeve-128024';
import { GIFT_SLEEVE_128024_LEAST, GIFT_SLEEVE_128024_MOST, giftSleeve128024Limits, giftSleeve128024LeastOver } from './styles/giftSleeve128024Profile';
import { isSteppedCarton, rigidBoardRange } from './boardRange';
import { boardTopAsShown, heightShownTwice, shownSize, sizeModeOf, sizeModeOffsets, typeSize } from './sizeMode';
import { generateSixGrid } from './styles/six-grid';
import { generateFlipTopFixed } from './styles/flip-top-fixed';
import { generateLockEnd } from './styles/lock-end';
import { generateHangingFlipTopWindow } from './styles/hanging-flip-top-window';
import { generateFlipTopFolio } from './styles/flip-top-folio';
import { lidFit } from './styles/flipTopFolioDrawing';
import { generateFefco0471 } from './styles/fefco-0471';
import { generateSlideSquareGift } from './styles/slide-square-gift';
import { slideSquareGift16302001Limits } from './styles/slideSquareGift16302001Profile';
import { generateCordGable } from './styles/cord-gable';
import { cakeBagPleat, generateCakeBag } from './styles/cake-bag';
import { generateTuckTopDisplay } from './styles/tuck-top-display';
import { generateCube } from './styles/cube';
import { generateFivePanelFolder } from './styles/corrugated';
import { generateFefco0409 } from './styles/fefco-0409';
import { generateFefco0421_150040 } from './styles/fefco-0421-150040';
import { generateFefco0429_150020 } from './styles/fefco-0429-150020';
import { generateEnvelope, generateFolder } from './styles/flat';
import { generateSealEnd } from './styles/folding-extra';
import { generateEditorFourCorner } from './styles/fourCorner120100';
import { generateCarryHandle, generateFlipTop, generateGable } from './styles/handle';
import { generateHexLidBase } from './styles/hex-lid-base';
import { generateAutoLockLid } from './styles/auto-lock-lid';
import { generateBookSleeve } from './styles/book-sleeve';
import { generateGussetAutoLock } from './styles/gusset-auto-lock';
import { generateGiftSleeve } from './styles/gift-sleeve';
import { generateSleeveTuckFront } from './styles/sleeve-tuck-front';
import { generateTuckRoundLock } from './styles/tuck-round-lock';
import { generateTuckSnapLock } from './styles/tuck-snap-lock-156004';
import { generateBackOpen106010 } from './styles/backOpen106010';
import { generateRollLidBase } from './styles/roll-lid-base';
import { generateFingerLidBase } from './styles/finger-lid-base';
import { generateOnePieceFolder } from './styles/one-piece-folder';
import { generateGiftDrawerInsert } from './styles/gift-drawer-insert';
import { generateTuckBackOpen } from './styles/tuck-back-open';
import { generateSnapBackOpen } from './styles/snap-back-open';
import { generateFourFoldLidBase } from './styles/four-fold-lid-base';
import { generateFrontOpen } from './styles/front-open';
import { generateHeartLock } from './styles/heart-lock';
import { generateRibbonTray } from './styles/ribbon-tray';
import { generatePlatformLidBase } from './styles/platform-lid-base';
import { generateSweetLidBase } from './styles/sweet-lid-base';
import { generateTearOpen } from './styles/tear-open';
import { generateSquareBox } from './styles/square-box';
import { generateTriangleTwist } from './styles/triangle-twist';
import { generateFoldingDisplay } from './styles/folding-display';
import { generateLockLidBase } from './styles/lock-lid-base';
import { generateFlipTopRenovate } from './styles/flip-top-renovate';
import { generateFlipTopRectangle150083 } from './styles/flip-top-rectangle-150083';
import { generateFlowerLidBase } from './styles/flower-lid-base';
import { generateChristmasHeart112060 } from './styles/christmas-heart-112060';
import { generateBarbieFavor112100 } from './styles/barbie-favor-112100';
import { generateLongSleeveDrawer360210 } from './styles/long-sleeve-drawer-360210';
import { generatePolygonalLid181220 } from './styles/polygonal-lid-181220';
import { generateFourSidedCornerFlipTop } from './styles/four-sided-corner-flip-top';
import { generateLotionLid36601009 } from './styles/lotionLid36601009';
import { generateSquareLidBase } from './styles/square-lid-base';
import { generateDoubleEarsLidBase } from './styles/double-ears-lid-base';
import { generateFlipTopEasy } from './styles/flip-top-easy';
import { generateOctagonFlipTop, matchesOctagon158080 } from './styles/octagon-flip-top';
import { generateHangingDisplay } from './styles/hanging-display';
import { generateHookWindow } from './styles/hook-window';
import { generateFishHang } from './styles/fish-hang';
import { generateInsertDivider } from './styles/insert-divider';
import { generateDividerFolds } from './styles/divider-folds';
import { generateDividerMonolithic } from './styles/divider-monolithic';
import { generateInsertCovered } from './styles/insert-covered';
import { generateInsertTuck } from './styles/insert-tuck';
import { hasFluteRule } from './boardRange';
import { boxMaxThickness, boxStock, CUSTOM_FLUTE_MIN, FLUTE_RANGE, measuredCartonStock, PAPER_RANGE } from '../three/boxStock';
import { isTuck310190 } from './styles/tuck310190Profile';
import { generateInsertSupport } from './styles/insert-support';
import { generateDoubleSnapLock } from './styles/double-snap-lock';
import { generateInsertsDividers } from './styles/inserts-dividers';
import { generateFlipTopInsert } from './styles/flip-top-insert';
import { generateRigidGiftProfile } from './styles/rigid-gift-profiles';
import { generateRigid36101111 } from './styles/rigid-36101111';
import { generateTuck110430 } from './styles/tuck-110430';
import { generateHanging102052 } from './styles/hanging-102052';
import { generateChristmas112031 } from './styles/christmas-112031';
import { generateCatalogueNet } from './styles/catalogueNets';
import { generateFlipTop158230 } from './styles/flip-top-158230';
import { generateSquarePerfume36018008 } from './styles/square-perfume-36018008';
import { generateSnapCover362110Dieline } from './styles/snap-cover-362110';
import { generateBookLuxury360091Dieline } from './styles/book-luxury-360091';
import { generateRigidMagnetic } from './styles/magnetic';
import { generateFlipTopGift, generateSquareMailer, generateMailer } from './styles/mailer';
import { generateFlipCover } from './styles/flip-cover';
import { generateFlipTopHandle } from './styles/flip-top-handle';
import { generateBuckleLockMailer } from './styles/buckle-lock-mailer';
import { generateAmpoule } from './styles/ampoule';
import { generateBarbieGift } from './styles/barbie-gift';
import { generateTrayHandles } from './styles/tray-handles';
import { generateHouseGift } from './styles/house-gift';
import { giftBoxWithWindow } from './styles/gift-box-with-window';
import { generateGiftTuck } from './styles/gift-tuck';
import { generateTuckLid110090 } from './styles/tuck-lid-110090';
import { generatePillow } from './styles/pillow';
import { generateHexagonTuckVariation, generatePolygon } from './styles/polygon';
import { generatePopcorn } from './styles/popcorn';
import { generateRigidLidBase } from './styles/rigid-lid-base';
import { generateRigidDoubleDoor } from './styles/rigid-double-door';
import { generateRigidJewelry } from './styles/rigid-jewelry';
import { generateRigidLinedLid } from './styles/rigid-lined-lid';
import { generateRigidJewelryGift } from './styles/rigid-jewelry-gift';
import { generateRigidJewelryDrawer } from './styles/rigid-jewelry-drawer';
import { generateRigidFlipTopLuxury } from './styles/rigid-flip-top-luxury';
import { generateRigidBoxWithLid } from './styles/rigid-box-with-lid';
import { generateRigidLuxury360090 } from './styles/rigid-luxury-360090';
import { generateRigidLuxury360151 } from './styles/rigid-luxury-360151';
import { generateRigidSquareDrawer36201102 } from './styles/rigidSquareDrawer36201102';
import { generateRigidBookHandle361030 } from './styles/rigidBookHandle361030';
import { generateRigidLotionFlipTop36101108 } from './styles/rigidLotionFlipTop36101108';
import { generateRigidMagneticGift } from './styles/rigid-magnetic-gift';
import { generateRigidFlipMagnetic } from './styles/rigid-flip-magnetic';
import { isFlipMagnetic360110 } from './flipMagnetic';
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
import { generateTreeHoliday } from './styles/tree-holiday';
import { generateDrawerGift36021001 } from './styles/drawer-gift-36021001';
import { generateOpenGift36011001 } from './styles/open-gift-36011001';
import { generateRigidVslotFrame36018006 } from './styles/rigid-vslot-frame-36018006';
import { generateRigidHalfCenterOpen } from './styles/rigid-half-center-open';
import { generateRhombusLidBase111100 } from './styles/rhombus-lid-base-111100';
import { generateMagnetFlipTop151040 } from './styles/magnet-flip-top-151040';

export * from './boxKind';
export * from './rigidOuter';
export * from './flaps';
export * from './geometry';
export * from './size';
export { BLEED_MM, buildDielineResult, markedBoxes, SAFE_MM, sheetBoxes } from './result';
export { magneticSizes, type MagneticSizes } from './styles/magnetic';
export { flipMagneticSizes, type FlipMagneticSizes } from './styles/rigid-flip-magnetic';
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
    'fefco-0421': generateFefco0421_150040,
    'fefco-0429': generateFefco0429_150020,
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
    'rigid-jewelry': generateRigidJewelry,
    'rigid-jewelry-drawer': generateRigidJewelryDrawer,
    'rigid-jewelry-gift': generateRigidJewelryGift,
    'rigid-flip-magnetic': generateRigidFlipMagnetic,
    'rigid-lined-lid': generateRigidLinedLid,
    'rigid-flip-top-luxury': generateRigidFlipTopLuxury,
    'rigid-box-with-lid': generateRigidBoxWithLid,
    'rigid-luxury-360090': generateRigidLuxury360090,
    'rigid-luxury-360151': generateRigidLuxury360151,
    'rigid-square-drawer': generateRigidSquareDrawer36201102,
    'rigid-book-handle': generateRigidBookHandle361030,
    'rigid-lotion-flip-top': generateRigidLotionFlipTop36101108,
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
    'cake-handle': generateCakeHandle,
    'tuck-end-handle': generateTuckEndHandle,
    'six-grid': generateSixGrid,
    'lock-end': generateLockEnd,
    'flip-top-fixed': generateFlipTopFixed,
    'gift-sleeve-128024': generateGiftSleeve128024,
    'ampoule-lock-top': generateAmpouleLockTop,
    'gusseted-polygon-tube': generateGussetedPolygonTube,
    'rotating-gift': generateRotatingGift,
    'hanging-flip-top-window': generateHangingFlipTopWindow,
    'flip-top-folio': generateFlipTopFolio,
    'fefco-0471': generateFefco0471,
    'slide-square-gift': generateSlideSquareGift,
    'cake-bag': generateCakeBag,
    'tuck-top-display': generateTuckTopDisplay,
    cube: generateCube,
    'flip-top-gift': generateFlipTopGift,
    'square-mailer': generateSquareMailer,
    'double-snap-lock': generateDoubleSnapLock,
    'inserts-dividers': generateInsertsDividers,
    'flip-top-insert': generateFlipTopInsert,
    'flip-cover-151070': generateFlipCover,
    'flip-top-handle': generateFlipTopHandle,
    'buckle-lock-mailer': generateBuckleLockMailer,
    'buttonhole-ampoule': generateAmpoule,
    'barbie-gift': generateBarbieGift,
    'tray-handles': generateTrayHandles,
    'house-gift': generateHouseGift,
    'gift-box-with-window': giftBoxWithWindow,
    'tuck-tongue-inserts': generateGiftTuck,
    'tuck-roof-type': generateGiftTuck,
    'tuck-lid': generateGiftTuck,
    'tuck-lid-110090': generateTuckLid110090,
    'christmas-heart-112060': generateChristmasHeart112060,
    'tuck-bottom-buckles': generateGiftTuck,
    'tuck-auto-lock-bottom': generateGiftTuck,
    'hex-lid-base': generateHexLidBase,
    'roll-lid-base': generateRollLidBase,
    'finger-lid-base': generateFingerLidBase,
    'one-piece-folder': generateOnePieceFolder,
    'gift-drawer-insert': generateGiftDrawerInsert,
    'tuck-back-open': generateTuckBackOpen,
    'snap-back-open': generateSnapBackOpen,
    'four-fold-lid-base': generateFourFoldLidBase,
    'sweet-lid-base': generateSweetLidBase,
    'platform-lid-base': generatePlatformLidBase,
    'ribbon-tray': generateRibbonTray,
    'heart-lock': generateHeartLock,
    'front-open': generateFrontOpen,
    'tear-open': generateTearOpen,
    'square-box': generateSquareBox,
    'triangle-twist': generateTriangleTwist,
    'folding-display': generateFoldingDisplay,
    'lock-lid-base': generateLockLidBase,
    'flower-lid-base': generateFlowerLidBase,
    'flip-top-rectangle-150083': generateFlipTopRectangle150083,
    'fefco-0421-150040': generateFefco0421_150040,
    'barbie-favor-112100': generateBarbieFavor112100,
    'long-sleeve-drawer-360210': generateLongSleeveDrawer360210,
    'polygonal-lid-181220': generatePolygonalLid181220,
    'four-sided-corner-flip-top': generateFourSidedCornerFlipTop,
    'lotion-lid-36601009': generateLotionLid36601009,
    'square-lid-base': generateSquareLidBase,
    'double-ears-lid-base': generateDoubleEarsLidBase,
    'flip-top-easy': generateFlipTopEasy,
    'flip-top-renovate': generateFlipTopRenovate,
    'octagon-flip-top': generateOctagonFlipTop,
    'hanging-display': generateHangingDisplay,
    'hook-window': generateHookWindow,
    'fish-hang': generateFishHang,
    'insert-divider': generateInsertDivider,
    'divider-folds': generateDividerFolds,
    'divider-monolithic': generateDividerMonolithic,
    'insert-covered': generateInsertCovered,
    'insert-tuck': generateInsertTuck,
    'insert-support': generateInsertSupport,
    'gift-sleeve': generateGiftSleeve,
    'sleeve-tuck-front': generateSleeveTuckFront,
    'book-sleeve': generateBookSleeve,
    'gusset-auto-lock': generateGussetAutoLock,
    'auto-lock-lid': generateAutoLockLid,
    'tuck-round-lock': generateTuckRoundLock,
    'tuck-snap-lock': generateTuckSnapLock,
    'back-open-auto-lock': generateBackOpen106010,
    envelope: generateEnvelope,
    folder: generateFolder,
    insert: generateInsert,
    // New Pacdora catalogue entries. These begin with their closest local construction family;
    // per-template measured profiles still need to be added before claiming Pacdora parity.
    'sleeve-mailer': generateSleeveTuck150120,
    'tree-holiday': generateTreeHoliday,
    'long-sleeve-drawer': generateLongSleeveDrawer360210,
    'drawer-gift-36021001': generateDrawerGift36021001,
    'rigid-open-gift': generateOpenGift36011001,
    'rigid-vslot-frame': generateRigidVslotFrame36018006,
    'rigid-half-center-open': generateRigidHalfCenterOpen,
    'rhombus-lid-base-111100': generateRhombusLidBase111100,
    'magnet-flip-top-151040': generateMagnetFlipTop151040,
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
    'sleeve-tuck-front': ['window'],
    'tuck-lid-110090': ['window'],
    'tuck-round-lock': ['window'],
    'tuck-snap-lock': ['window'],
    'back-open-auto-lock': ['window'],
    'flip-top-renovate': ['window'],
    'flip-top-rectangle-150083': ['window'],
    'christmas-heart-112060': ['window'],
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

/** The smallest size a box takes, in mm. The heart lock box is as flat as Pacdora's 110081: 10 mm wide; 151040, half as deep as wide, goes down to 10 mm deep. */
export const smallestSide = (style: BoxStyle, side: 'length' | 'width' | 'depth') => ((style === 'heart-lock' && side === 'width') || (style === 'magnet-flip-top-151040' && side === 'depth') ? 10 : style === 'flip-top-gift' && side === 'depth' ? 19 : style === 'insert-tuck' ? (side === 'length' ? 15 : 17) : LIMITS.dimension.min);

/**
 * Where Pacdora's own form was seen to take a size above the shared limit, its limit is this box's (mm; what its
 * page turned a typed 5000 or 20000 into, read off the drawing's labels on 25 December 2026). Only what was read is
 * here: a side that is missing keeps the shared limit. On some boxes the limit moves with the board: Pacdora keeps
 * the box's inside at 2000, and the size typed is that and so many boards (360130: 2004 on 2 mm board, 2006 on 3 mm;
 * 360151: 2004 / 2006 / 2006 on 2 mm, 2006 / 2009 / 2009 on 3 mm; 112043: 2000.6 on 0.5 mm paperboard, 2001 on 1 mm
 * N-flute, the inside and the room its Info panel takes off; 16302001's height: 2000.6 on 0.5 mm, 2000.2 on 0.2 mm). A plain number was the same on the boards it was read on
 * (366012 and 360090 on two boards) or was read on one board only.
 */
type DimensionMax = number | (({ inside: number; boards: number } | { inside: number; room: true }) & { /** The size stays when a thinner board is picked: only a typed one is brought down to the board's own most (formDimensionMax). */ kept?: true });
/** The room Pacdora leaves round the inside of a folding box: its fit (112043's Info panel from 0.2 to 1 mm board, 28 December 2026). */
const insideRoom = lidFit;
const PACDORA_DIMENSION_MAX: Partial<Record<BoxParams['style'], Partial<Record<'length' | 'width' | 'depth', DimensionMax>>>> = {
    'cake-handle': { length: 2000, width: 2000, depth: 2000 },
    'flip-top-folio': { length: 2000, width: 2000, depth: 2000 },
    'fefco-0471': { length: 2000, width: 2000, depth: 2000 },
    'slide-square-gift': { length: 2000, width: 2000, depth: { inside: 2000, room: true } },
    'rigid-flip-top-luxury': { length: { inside: 2000, boards: 2, kept: true }, width: 2000, depth: 1000 }, // 360130: 2008 long on 4 mm board, and still with 1.5 mm picked after it (31 December 2026)
    'rigid-box-with-lid': { length: 2000, width: 2000, depth: 2000 },
    'rigid-luxury-360090': { length: 2000, width: 2000, depth: 2000 },
    'gift-sleeve-128024': { length: GIFT_SLEEVE_128024_MOST, width: GIFT_SLEEVE_128024_MOST, depth: GIFT_SLEEVE_128024_MOST },
    'ampoule-lock-top': { length: 2000, width: 2000, depth: 2000 }, // 10201801, read on 0.5 mm (2500, 3000 and 5000 typed became 2000; a height of 5000 at 50 x 50 and 300 x 150 too)
    'flip-top-fixed': { length: 2000, width: 2000, depth: 500 }, // 150440: the height goes to a quarter of the length
    'lock-end': { length: 5000, width: 5000, depth: 5000 }, // 203010, alone with 5000: 9999 typed on 350 g white, E, B, AC and AAA-flute (31 December 2026)
    'six-grid': { length: 2000, width: 2000, depth: 2000 }, // 204030, the size itself read on 1 mm board
    'gusseted-polygon-tube': { length: 2000, width: 2000, depth: 2000 }, // 181230, the same on 0.5 mm paperboard and on N-flute
    'rotating-gift': { length: { inside: 2000, room: true, kept: true }, width: { inside: 2000, room: true, kept: true }, depth: { inside: 2000, room: true, kept: true } }, // 184130: 2000.6 each on 0.5 mm; length 2002 on 1.5, 2004 on 3 (and still 2004 with white picked then), 2006 on 5 mm (31 December 2026)
    'rigid-square-drawer': { length: 2000, width: 2000, depth: 2000 }, // 36201102, the same on 0.5, 2 and 4 mm board
    'rigid-book-handle': { length: 2000, width: 2000, depth: 2000 }, // 361030
    'rigid-lotion-flip-top': { length: 2000, width: { inside: 2000, boards: 2, kept: true }, depth: 2000 }, // 36101108 as drawn: 2004 wide on 2 mm board, 2008 on 4 mm and still on 1 mm picked after it
    'rigid-luxury-360151': { length: { inside: 2000, boards: 2, kept: true }, width: { inside: 2000, boards: 3, kept: true }, depth: { inside: 2000, boards: 3, kept: true } }, // 360151: 2008 x 2006 x 2012 typed on 4 mm board stayed so with 1.5 mm picked after it (31 December 2026)
    'tuck-end-handle': { length: { inside: 2000, room: true, kept: true }, width: { inside: 2000, room: true, kept: true }, depth: { inside: 2000, room: true, kept: true } }, // 112043: 2001 long and wide on N-flute, and still with 0.5 mm white picked after it; the height the same on 0.27 mm after 0.5 (31 December 2026)
    'hanging-flip-top-window': { length: 2000, width: 2000, depth: 2000 },
    // 15001103: length to 6000 (2026-12-30); width 912 at length 304 was
    // accepted 2026-12-31, so no 2L + 2 width cap (width max itself not
    // probed, kept at the length cap); height caps at the length instead,
    // handled in dimensionLimits. Height minimum 19 (typed 5 clamped).
    'flip-top-gift': { length: 6000, width: 6000 },
    // 18022001 cake paper bag: 5000 typed into each field clamped to 2000.2 on
    // 0.2 mm art board, and 2000.6 was accepted on 0.5 mm board (31 December 2026).
    'cake-bag': { length: { inside: 2000, room: true }, width: { inside: 2000, room: true }, depth: { inside: 2000, room: true } },
};

/**
 * The smallest size Pacdora's form keeps on the same boxes (mm; 1 typed into each field, read on 28 and 29 December 2026):
 * an inside of so many mm, so many boards and, where `room` says so, that many times the board's room. A paperboard box
 * keeps 20 mm inside; what each side takes of the board is its own.
 */
type DimensionMin = { inside: number; boards?: number; room?: number };
const PACDORA_DIMENSION_MIN: Partial<Record<BoxParams['style'], Partial<Record<'length' | 'width' | 'depth', DimensionMin>>>> = {
    'cake-handle': { length: { inside: 20, room: 1 }, width: { inside: 20, room: 1 }, depth: { inside: 20, room: 1 } },
    'flip-top-folio': { length: { inside: 20, boards: 2, room: -1 }, width: { inside: 20, room: 1 }, depth: { inside: 20, room: 1 } },
    'fefco-0471': { length: { inside: 20, boards: 2, room: -1 }, width: { inside: 20, room: 1 }, depth: { inside: 20, boards: 1, room: 1 } },
    'hanging-flip-top-window': { length: { inside: 20, room: 1 }, width: { inside: 20, room: 1 }, depth: { inside: 20, boards: 2, room: 1 } },
    'rigid-flip-top-luxury': { length: { inside: 40, boards: 2 }, width: { inside: 40 } },
    'rigid-box-with-lid': { length: { inside: 40 }, width: { inside: 30 } },
    'rigid-luxury-360090': { length: { inside: 40 }, width: { inside: 30 } },
    'gift-sleeve-128024': { length: { inside: GIFT_SLEEVE_128024_LEAST.length, room: 1 }, width: { inside: GIFT_SLEEVE_128024_LEAST.width, room: 1 }, depth: { inside: GIFT_SLEEVE_128024_LEAST.depth, room: 1 } }, // read on 0.2, 0.5, 1 and 1.5 mm
    'ampoule-lock-top': { length: { inside: 40, room: 1 }, width: { inside: 20, room: 1 }, depth: { inside: 20, room: 1 } }, // 10201801, read on 0.2 to 0.55, 1, 1.5, 3, 4 and 5 mm (height); width on 1, 1.5, 3, 4 and 5 mm (21, 22, 24, 25, 26), length on 1, 1.5, 4 and 5 (41, 42, 45, 46)
    'gusseted-polygon-tube': { length: { inside: 15 }, width: { inside: 15 }, depth: { inside: 25 } }, // 181230, the same on 0.5 mm paperboard and on N-flute
    'rotating-gift': { length: { inside: 30, room: 1 }, width: { inside: 30, room: 1 }, depth: { inside: 15, room: 1 } }, // 184130: 30.6 x 30.6 x 15.6 on 0.5 mm; height 16, 17, 19, 20 and 21 on 1, 1.5, 3, 4 and 5 mm (31 December 2026)
    'rigid-square-drawer': { length: { inside: 40 }, width: { inside: 30 }, depth: { inside: 20 } },
    'rigid-book-handle': { length: { inside: 50 }, width: { inside: 50 }, depth: { inside: 25 } }, // 361030, read at 0.5 and 1 mm, the thickest it takes there
    'rigid-lotion-flip-top': { length: { inside: 50 }, width: { inside: 50 }, depth: { inside: 25 } }, // 36101108 draws no less, whatever its labels say
    'six-grid': { length: { inside: 50, room: 1 }, width: { inside: 50, room: 1 }, depth: { inside: 20, room: 1 } }, // 204030, read on 0.2, 0.5, 1 and 2 mm
    'flip-top-fixed': { length: { inside: 80, room: 1 }, width: { inside: 40, room: 1 }, depth: { inside: 20, room: 1 } }, // 150440: 80.6 x 40.6 x 20.6 on 0.5 mm, 82 x 42 x 22 on E-flute, 84 and 24 on 3 mm B-flute
    'lock-end': { length: { inside: 40, room: 1 }, width: { inside: 40, room: 1 }, depth: { inside: 20, room: .5 } }, // 203010: 40.6 x 40.6 x 20.3 on 0.5 mm paperboard, 20.5 high on 1 mm board
    'rigid-luxury-360151': { length: { inside: 50, boards: 2 }, width: { inside: 50, boards: 3 }, depth: { inside: 25, boards: 3 } },
};

type LimitParams = Pick<BoxParams, 'style'> & Partial<BoxParams>;

/**
 * Boxes with no largest size: the 36 assigned to Hassan on the team's comparison sheet (31 December 2026). A style that
 * other boxes share is told apart as its flutes are (boardRange.ts), so theirs keep the shared limit.
 */
const ANY_SIZE: readonly BoxStyle[] = [
    'envelope', 'folder', 'popcorn', 'cord-gable', 'hex-lid-base', 'flip-top-easy', 'flip-cover-151070', 'barbie-gift',
    'lock-lid-base', 'buttonhole-ampoule', 'cake-gable', 'rigid-jewelry', 'rigid-jewelry-drawer', 'one-piece-folder',
    'tuck-back-open', 'sweet-lid-base', 'tear-open', 'square-box', 'rigid-jewelry-gift', 'rigid-lined-lid',
    'platform-lid-base', 'ribbon-tray', 'heart-lock', 'front-open',
];
/** 113010; 105014, 102010, 100242, 100025, 109020; 156221; 16001002; 152020; 160160; 128150. */
const ANY_SIZE_SHARED: readonly BoxStyle[] = ['polygon', 'reverse-tuck', 'hinged-lid-tray', 'lid-base', 'flip-top', 'roll-lid-base', 'gift-drawer-insert'];
const anySize = (params: LimitParams): boolean =>
    ANY_SIZE.includes(params.style)
    || (ANY_SIZE_SHARED.includes(params.style) && hasFluteRule(params))
    || (params.style === 'rigid-flip-magnetic' && isFlipMagnetic360110(params as BoxParams));

/** The board a limit counts in: a rigid box's own board, else the sheet's thickness (mm). */
function limitBoard(params: LimitParams): number {
    const own = params.rigid?.boardThickness ?? 0;
    if (own > 0) return sizeToMm(own, params);
    return sizeToMm(params.thickness ?? 0, params) || (params.rigid ? 2 : 0);
}

/** The thickest board of a box whose size stays when a thinner one is picked: A-flute, and the thickest greyboard, mm. */
const KEPT_BOARD = 5;
/** The most a side may be on this board, mm. */
const grownMax = (rule: Exclude<DimensionMax, number>, board: number) => Math.round((rule.inside + ('room' in rule ? insideRoom(board) : rule.boards * board)) * 100) / 100;

/**
 * The boards by which the least and the most are more as Outer than as Inner (31 December 2026): 360130 41 x 41 x 21 at least on 0.5 mm, 2002 x 2002 x 1002 at most on 1 mm
 * and 2008 x 2008 x 1008 on 4 mm, 366012 42 x 32 x 21 to 2002 x 2002 x 2001 on 0.5 mm and 2016 x 2016 x 2008 on 4 mm. Such a
 * number stays when another mode or a thinner board is picked: 2008 x 2008 x 1008 on 360130, 2020 x 2016 x 2008 on 366012.
 */
const OUTER_BOARDS: Partial<Record<BoxStyle, Record<'length' | 'width' | 'depth', number>>> = {
    'rigid-flip-top-luxury': { length: 2, width: 2, depth: 2 },
    'rigid-box-with-lid': { length: 4, width: 4, depth: 2 },
};

/** The smallest and largest a box's length, width or height may be (mm). */
export function dimensionLimits(params: LimitParams, side: 'length' | 'width' | 'depth'): { min: number; max: number } {
    // 112700 hexagon only (not the octagon sharing the polygon style): Pacdora
    // clamps its side (length, mirrored into width) and height at 2000.5 mm
    // (white 300 g, 0.42 mm; overall 12046 x 8979.14 at 2000.5 x 2000.5).
    if (params.style === 'polygon' && params.options?.sides === 6) {
        return { min: smallestSide(params.style, side), max: 2000.5 };
    }
    const own = PACDORA_DIMENSION_MAX[params.style]?.[side];
    const plain = own === undefined ? (anySize(params) ? Infinity : LIMITS.dimension.max) : typeof own === 'number' ? own : grownMax(own, own.kept ? KEPT_BOARD : limitBoard(params));
    const outer = OUTER_BOARDS[params.style]?.[side];
    let max = outer && own !== undefined ? Math.max(plain, (typeof own === 'number' ? own : own.inside) + outer * KEPT_BOARD) : plain;
    // A box Pacdora takes smaller than the shared limit (181230 from 15 mm) may be that small here too, on any board: the board's
    // own room is asked of a typed size only, so another stock picked afterwards does not refuse the box.
    const least = PACDORA_DIMENSION_MIN[params.style]?.[side]?.inside ?? Infinity;
    if (params.style === 'flip-top-gift' && side === 'depth' && params.length !== undefined) {
        // 15001103 height caps at the length (500 at 304 clamped to 304;
        // height above the width is accepted, e.g. 101 at width 20).
        max = sizeToMm(params.length, params);
    }
    // 36101109 keeps its inside height: Pacdora's smallest one, 20 mm, less the board.
    const under = side === 'depth' && params.style === 'rigid-flip-magnetic' && !params.rigidCoreProfile && !isFlipMagnetic360110(params) ? limitBoard(params) : 0;
    return { min: (least < LIMITS.dimension.min ? least : smallestSide(params.style, side)) - under, max };
}

/** The boxes on whose page a size over the most was seen to become the most: 5000, 9999 or 20000 typed in each field (their documents). */
const BROUGHT_DOWN: readonly BoxStyle[] = ['cake-handle', 'flip-top-folio', 'fefco-0471', 'hanging-flip-top-window', 'slide-square-gift', 'rigid-luxury-360090', 'rigid-box-with-lid', 'rigid-flip-top-luxury', 'gusseted-polygon-tube', 'flip-top-fixed', 'gift-sleeve-128024', 'rigid-lotion-flip-top', 'ampoule-lock-top', 'rotating-gift', 'rigid-square-drawer', 'rigid-book-handle', 'six-grid', 'lock-end'];

/** The largest size typed into the form on this board, mm, as Pacdora brings a larger one down to it; undefined where the shared check alone holds. */
export function formDimensionMax(params: BoxParams, side: 'length' | 'width' | 'depth'): number | undefined {
    const own = PACDORA_DIMENSION_MAX[params.style]?.[side];
    if (own === undefined || sizeModeOf(params) !== 'manufacture') return undefined;
    const known = BROUGHT_DOWN.includes(params.style);
    if (typeof own === 'number') return known ? own : undefined;
    return own.kept || known ? grownMax(own, limitBoard(params)) : undefined;
}

/**
 * The rigid boxes whose limits are the numbers typed in every size mode, whatever Manufacture size they come to (1 and 9999 typed in
 * each field on a thin and a thick board, 31 December 2026): 361030 50 x 50 x 25 to 2000 each, 360090 40 x 30 x 20 to 2000 each, 360151
 * 50 x 50 x 25 to 2000 each, 360130 40 x 40 x 20 to 2000 x 2000 x 1000 and 366012 40 x 30 x 20 to 2000 each.
 */
const LIMITS_AS_SHOWN: readonly BoxStyle[] = ['rigid-book-handle', 'rigid-luxury-360090', 'rigid-luxury-360151', 'rigid-flip-top-luxury', 'rigid-box-with-lid'];
const outerBoards = (params: LimitParams & Pick<BoxParams, 'sizeMode'>, side: 'length' | 'width' | 'depth') => (sizeModeOf(params) === 'outer' ? OUTER_BOARDS[params.style]?.[side] ?? 0 : 0);
/**
 * 36101108 holds the box, not its numbers: 2000 x (2000 + 2 boards) x 2000 at most and 50 x 50 x 25 at least in every mode, while its fields
 * go on saying 2000, or 40 x 30 x 20 (Inner and Outer on 1 and 4 mm, 31 December 2026: heldNumbers.ts). A saved box, Manufacture and inches
 * say the numbers of the box drawn.
 */
const BOX_HELD: readonly BoxStyle[] = ['rigid-lotion-flip-top'];
/** The boxes on which neither the number typed nor the Manufacture size it comes to goes over the most, in any size mode. */
const LIMITS_BOTH_WAYS: readonly BoxStyle[] = ['flip-top-fixed', 'gift-sleeve-128024', 'six-grid', 'ampoule-lock-top', 'lock-end'];

/**
 * The largest size typed into the form in the box's size mode, mm, where Pacdora was seen to bring a larger one down to it. On 361030 the
 * numbers typed go to 2000 in every mode; on 150440 no number and no Manufacture size goes over the most: 1956 x 1966 is the largest
 * Inner on B-flute and 2000 x 2000 the largest Outer (31 December 2026). The same on 128024 (1979.4 as Inner on 0.5 mm, 1968 on 1.5),
 * 204030 (1998 x 1998 x 1995 on 1.5 mm, 1980 x 1980 x 1950 on AAA-flute), 10201801 (1999.4 x 1999.4 x 1998.9 on 0.5 mm, 1994 x 1994 x 1991
 * on 5) and, of 5000, 203010 (4978 x 4996 on 3 mm), whose Outer jumps on the page and was not read.
 */
export function shownDimensionMax(params: BoxParams, side: 'length' | 'width' | 'depth', stock?: string): number | undefined {
    const own = PACDORA_DIMENSION_MAX[params.style]?.[side];
    // 184130: 2000 as Inner on any board, and as Outer what the two boards add to that: 2000.4 on 0.5 mm, 2004 on 5 mm (31 December 2026).
    if (params.style === 'rotating-gift' && sizeModeOf(params) !== 'manufacture') return Math.round((2000 + Math.max(0, sizeModeOffsets(params, stock)[side])) * 100) / 100;
    if (own !== undefined && sizeModeOf(params) !== 'manufacture' && LIMITS_AS_SHOWN.includes(params.style)) return Math.round(((typeof own === 'number' ? own : own.inside) + outerBoards(params, side) * limitBoard(params)) * 100) / 100;
    if (BOX_HELD.includes(params.style) && sizeModeOf(params) !== 'manufacture') {
        const box = typeof own === 'object' ? grownMax(own, limitBoard(params)) : own ?? Infinity;
        return Math.round(Math.min(2000, box + sizeModeOffsets(params, stock)[side]) * 100) / 100;
    }
    if (sizeModeOf(params) === 'manufacture' || typeof own !== 'number') return formDimensionMax(params, side);
    return LIMITS_BOTH_WAYS.includes(params.style) ? Math.round(Math.min(own, own + sizeModeOffsets(params, stock)[side]) * 100) / 100 : undefined;
}

/**
 * The smallest size the form takes for a side, as Pacdora's (mm). Only what is typed is brought up to it: a saved design
 * under it stays as it is and `validateParams` goes by the shared limit.
 */
export function formDimensionMin(params: LimitParams, side: 'length' | 'width' | 'depth'): number {
    const own = PACDORA_DIMENSION_MIN[params.style]?.[side];
    if (!own) return dimensionLimits(params, side).min;
    const t = limitBoard(params);
    return Math.round((own.inside + (own.boards ?? 0) * t + (own.room ?? 0) * insideRoom(t)) * 100) / 100;
}

/**
 * The smallest size the form takes for a side in the box's size mode (sizeMode.ts), mm. Read on 128024 in 0.5 mm board: 60 x 40 x 20
 * typed as Inner, and as Outer that size with what the outside is larger (62.9 x 42.4 x 22.4), where Manufacture asks a board's room more.
 */
export function shownDimensionMin(params: BoxParams, side: 'length' | 'width' | 'depth', stock?: string, typed = true): number {
    const mode = sizeModeOf(params);
    if (mode === 'manufacture') return formDimensionMin(params, side);
    const least = PACDORA_DIMENSION_MIN[params.style]?.[side]?.inside ?? smallestSide(params.style, side);
    if (LIMITS_AS_SHOWN.includes(params.style)) return Math.round((least + outerBoards(params, side) * limitBoard(params)) * 100) / 100;
    if (mode === 'inner' && !BOX_HELD.includes(params.style)) return least;
    // 128024 takes a number down to 61 or 41 on flute, 60.4 or 40.4 on 0.5 mm paper, and draws its least with it (64 and 43 on N-flute, 62.9 and 42.4 on that paper): what goes along goes by the number (typeSize).
    if (typed && params.style === 'gift-sleeve-128024' && side !== 'depth') return Math.round((least + giftSleeve128024LeastOver(limitBoard(params))) * 100) / 100;
    // 150440 as Outer takes a width as much over its least as a length, not as much as its outside is wider: 41, 42 and 43 of 1 typed on E-, B- and
    // C-flute, where 42.5, 45 and 47 is 40 in Manufacture. The page then cuts it in 350 g white, which shows no less than 40.9 (31 December 2026).
    if (typed && params.style === 'flip-top-fixed' && side === 'width') return Math.round((least + sizeModeOffsets(params, stock).length) * 100) / 100;
    // 10201801 as Outer stays higher by its dust flaps' drop: 21.4 is shown on 0.5 mm, 23 on N-flute, 26 on B-flute; and what is typed is
    // brought up to a tenth: 40.3 x 20.3 x 21.2 on 0.46 mm kraft, where the sums are 40.32, 20.32 and 21.24 (31 December 2026).
    if (typed && params.style === 'ampoule-lock-top') {
        const drop = side === 'depth' ? ampouleLockTopBoard(limitBoard(params), stock ?? params.measuredEditorStock).dustDrop : 0;
        return Math.round((least + drop + sizeModeOffsets(params, stock, true)[side]) * 10) / 10;
    }
    return Math.round((least + sizeModeOffsets(params, stock, typed)[side]) * 100) / 100;
}

/** 184130 keeps them: 30 x 30 x 15 as Inner is still 30 x 30 x 15 as Outer, where 30.4 x 30.4 x 15.4 is the least typed (31 December 2026). */
const KEEPS_UNDER_LEAST: readonly BoxStyle[] = ['rotating-gift'];
/**
 * So do 360130 (40 x 40 x 20 as Inner on 1 mm board, then Outer: still 40 x 40 x 20, drawn 38 x 38 x 18; and 2008 x 2008 x 1008 as Outer on
 * 4 mm board with 1 mm typed after it) and 366012 (30 wide and 20 high as Inner, then Outer), the same day.
 */
const KEEPS_NUMBERS: readonly BoxStyle[] = [...KEEPS_UNDER_LEAST, 'rigid-flip-top-luxury', 'rigid-box-with-lid'];

/**
 * A box in a size mode with no number under that mode's least. Pacdora raises them by itself when the mode is picked: 80 x 40 x 20 as
 * Inner becomes 80.4 x 40.9 x 20.4 as Outer (150440, read 31 December 2026). Nor over its most: 2000 x 2000 as Outer on B-flute was drawn
 * as the largest Inner when that was picked (150440, the same day).
 */
export function raisedToLeast(params: BoxParams, stock?: string): BoxParams {
    if (sizeModeOf(params) === 'manufacture' || KEEPS_NUMBERS.includes(params.style)) return params;
    return (['length', 'width', 'depth'] as const).reduce((p, side) => {
        const least = shownDimensionMin(p, side, stock, p.style !== 'flip-top-fixed' && p.style !== 'ampoule-lock-top');
        const most = shownDimensionMax(p, side, stock), shown = toMm(shownSize(p, stock)[side], p.unit);
        // 10201801 raises only its height, to 20 in Manufacture: 40 x 20 x 20 as Inner on 350 g kraft is 40 x 20 x 20.78 as Outer (31 December 2026).
        const raises = p.style !== 'ampoule-lock-top' || side === 'depth';
        const held = raises && shown < shownDimensionMin(p, side, stock, false) - ROUNDING ? least : most !== undefined && shown > most + ROUNDING ? most : undefined;
        return held === undefined ? p : { ...p, ...typeSize(p, side, fromMm(held, p.unit), stock) };
    }, params);
}

/** Sizes in inches are kept to 4 decimals, so a limit in mm comes back up to this much (mm) off. */
const ROUNDING = 0.002;
const outside = (mm: number, { min, max }: { min: number; max: number }) => mm < min - ROUNDING || mm > max + ROUNDING;


/** The rigid boxes whose board range was read low enough to stand for itself: what it offers is not refused as too thick. */
const OWN_BOARD_RANGE: readonly BoxStyle[] = ['rigid-box-with-lid', 'rigid-luxury-360090', 'rigid-flip-top-luxury', 'rigid-book-handle', 'rigid-lotion-flip-top'];
/** Up to a millimetre under a step too: boxes were saved with the next board there before the steps were read to a tenth (31 December 2026). */
const inOwnBoardRange = (params: BoxParams, t: number) => {
    const more = fromMm(1, params.unit), larger = { ...params, length: params.length + more, width: params.width + more };
    return OWN_BOARD_RANGE.includes(params.style) && t <= Math.max(...[params, larger].map((box) => rigidBoardRange(box)?.max ?? 0)) + ROUNDING;
};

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
        const mm = sizeToMm(value, params);
        // Pacdora 158230 flip-top lock box: width is 11.1 mm by design, below the
        // usual 20 mm minimum — the 20-1200 check does not apply to its width.
        if (params.flipTop158230 && key === 'width') continue;
        const drawerBound = drawerLimits?.[key];
        if (drawerBound) {
            if (outside(mm, drawerBound)) errors.push(`${label} must be between ${drawerBound.min} and ${drawerBound.max} mm.`);
            continue;
        }
        // 110080 is a flat carton whose factory width is only 10 mm.
        const limits = params.style === 'tuck-round-lock' && key === 'width' ? { ...dimensionLimits(params, key), min: 5 } : dimensionLimits(params, key);
        // The least of 184130 may be the number shown as Outer, its Manufacture size a little under it (KEEPS_UNDER_LEAST).
        // So may 10201801's width: 20 as Inner is kept as Outer and drawn 19.68 wide on 350 g kraft (raisedToLeast).
        if ((KEEPS_UNDER_LEAST.includes(params.style) || (params.style === 'ampoule-lock-top' && key === 'width')) && sizeModeOf(params) === 'outer') limits.min -= sizeModeOffsets(params, material)[key];
        // And its most the number shown as Inner, kept from another mode: 2004 left from Outer on A-flute was drawn so (31 December 2026).
        if (KEEPS_UNDER_LEAST.includes(params.style) && sizeModeOf(params) === 'inner') limits.max -= sizeModeOffsets(params, material)[key];
        const asShown = LIMITS_AS_SHOWN.includes(params.style) && sizeModeOf(params) !== 'manufacture';
        if (outside(asShown ? mm + sizeModeOffsets(params, material)[key] : mm, limits)) {
            // The limits are the Manufacture size's, said in the numbers of the box's size mode.
            const off = (limit: number) => (asShown || sizeModeOf(params) === 'manufacture' ? 0 : sizeModeOffsets(heightShownTwice(params, key) ? { ...params, [key]: fromMm(limit, params.unit) } : params, material)[key]);
            const said = (limit: number) => (off(limit) ? Math.round((limit + off(limit)) * 100) / 100 : limit);
            errors.push(`${label} must be ${limits.max === Infinity ? `at least ${said(limits.min)}` : `between ${said(limits.min)} and ${said(limits.max)}`} mm.`);
        }
    }
    if (params.construction === 'rigid' && params.rigid) {
        const r = params.rigid;
        const depth = sizeToMm(params.depth, params);
        // The magnetic gift box's turn-ins are on its cover, not on the tray's walls: the generator fits them to it.
        // The 361011 profile's turn-in (30 mm) is likewise internal and has no
        // editor field, so a shallower Manufacture depth must not fail on it.
        const turnInLimit = params.style === 'rigid-magnetic-gift' || params.style === 'rigid-square-drawer' || params.style === 'rigid-book-handle' || params.style === 'rigid-lotion-flip-top' || params.style === 'rigid-jewelry' || params.style === 'rigid-jewelry-drawer' || params.style === 'rigid-jewelry-gift' || params.style === 'rigid-flip-magnetic' || params.style === 'rigid-lined-lid' || params.style === 'rigid-flip-top-luxury' || params.style === 'rigid-box-with-lid' || params.style === 'rigid-luxury-360090' || params.style === 'rigid-luxury-360151' || params.rigidCoreProfile === 36101111
            // 36201104 and 36201105 turn in by the depth less the board (drawerCovered3620.ts).
            || params.rigidCoreProfile === 36201104 || params.rigidCoreProfile === 36201105
            // 36010102 fits its own (squareBook36010101.ts).
            || params.rigidCoreProfile === 36010102
            || params.squarePerfume36018008 || params.snapCover362110 || params.bookLuxury360091
            // The long-tube drawers fit their turn-in to the depth (longTube.ts).
            || params.style === 'drawer-gift-36021001' || params.style === 'long-sleeve-drawer'
            || (params.style === 'rigid-magnetic' && params.rigidCoreProfile === 361011) ? Infinity : depth;
        if (r.turnIn !== undefined && (toMm(r.turnIn, params.unit) < 5 || toMm(r.turnIn, params.unit) >= turnInLimit)) {
            errors.push('Turn-in must be at least 5 mm and less than the depth.');
        }
        if (r.lidDepth !== undefined && toMm(r.lidDepth, params.unit) < 5) {
            errors.push('Lid depth must be at least 5 mm.');
        }
        // 36201102 takes up to 7 mm over 300 mm of length (squareDrawer36201102BoardTop).
        const boardLimit = params.style === 'rigid-square-drawer' ? 7 : 6;
        if (r.boardThickness !== undefined && (r.boardThickness <= 0 || sizeToMm(r.boardThickness, params) > boardLimit + (boardLimit > 6 ? ROUNDING : 0))) {
            errors.push(`Chipboard must be thicker than 0 and at most ${boardLimit} mm.`);
        }
        // Pacdora 36101111 clamps height to a minimum of 22 mm (watched 2026-12-24).
        if (params.rigidCoreProfile === 36101111 && depth < 22 - ROUNDING) {
            errors.push('Height must be at least 22 mm for this box.');
        }
        // Pacdora 36101111 custom thickness is 0.5-3 mm.
        if (params.rigidCoreProfile === 36101111 && r.boardThickness !== undefined
            && (toMm(r.boardThickness, params.unit) < 0.5 - ROUNDING || toMm(r.boardThickness, params.unit) > 3 + ROUNDING)) {
            errors.push('Board thickness must be between 0.5 and 3 mm for this box.');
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
    // Pacdora 151040 live 2026-12-29: shrinking the width to 90.9 pulled
    // the depth down to 45.45 with it, and depth 60.45 at width 100.9
    // was clamped back to 50.45 — depth is capped at half the width.
    if (params.style === 'magnet-flip-top-151040' && errors.length === 0 && params.depth > params.width / 2) {
        errors.push('For this magnet flip-top box the depth can be at most half the width.');
    }
    // Pacdora 112043 draws a width above the length as the length (80.6 typed at 70.6 long came out 70.6).
    if ((params.style === 'tuck-end-handle' || params.style === 'ampoule-lock-top') && errors.length === 0 && sizeToMm(params.width, params) > sizeToMm(params.length, params) + ROUNDING) {
        errors.push('For this box the width can be at most the length.');
    }
    // Pacdora 16302001 is square, its height from its length to twice that: it draws any other size as the nearest it allows.
    if (params.style === 'gift-sleeve-128024' && errors.length === 0) errors.push(...giftSleeve128024Limits(params));
    if (params.style === 'slide-square-gift' && errors.length === 0) errors.push(...slideSquareGift16302001Limits(params));
    // Pacdora 156000 takes no height above the width or the length: either typed below the height lowers the height to it.
    if (params.style === 'fefco-0471' && errors.length === 0) {
        const [L, W, H] = [params.length, params.width, params.depth].map((v) => sizeToMm(v, params));
        if (H > W + ROUNDING) errors.push('For this box the height can be at most the width.');
        if (H > L + ROUNDING) errors.push('For this box the height can be at most the length.');
    }
    // Its triangle walls lean: lower than half its side they would lie flat, and Pacdora stops at the side itself.
    if (params.style === 'triangle-twist' && errors.length === 0) {
        const [S, H] = [params.length, params.depth].map((v) => toMm(v, params.unit));
        if (outside(H, { min: S / 2, max: S })) errors.push('The height must be between half the length and the length.');
    }
    if (params.style === 'cake-bag' && errors.length === 0) {
        const [L, W, D, t] = [params.length, params.width, params.depth, params.thickness].map((v) => toMm(v, params.unit));
        // Pacdora caps the drawn width at the length, so the pleats are sized off the capped width.
        if (2 * cakeBagPleat(Math.min(W, L), D, t) > L) errors.push('The bag is too short for its width and height: the folds of its two sides would meet inside.');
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
    const t = sizeToMm(params.thickness, params);
    if (params.cake161012) {
        const stock = material ?? params.measuredEditorStock;
        if (stock && /^(white|kraft|art)-custom$/.test(stock) && (t < 0.1 || t > 0.5))
            errors.push('Custom paper thickness must be between 0.1 and 0.5 mm.');
        if ((stock === 'white-350g' && Math.abs(t - 0.5) > 1e-6) || (stock === 'kraft-120g' && Math.abs(t - 0.14) > 1e-6))
            errors.push('Thickness is fixed for this paper grade.');
    }
    if (params.sleevePen36201107 && (t < 0.5 || t > 5)) errors.push('Sleeve pen board thickness must be between 0.5 and 5 mm.');
    // The measured 310190 multiwall sheets exceed the usual 10 mm limit,
    // and its custom corrugated board runs to 15 mm at the preset, so an
    // edited or custom caliper there is as valid as a captured one. The
    // 13 mm BAA profile also reaches a quarter of the 52 mm depth.
    const insertStock = material ?? params.measuredEditorStock;
    const sixGridMost = isSteppedCarton(params.style) ? boxMaxThickness(params) : null;
    const thickInsert = t > LIMITS.thickness.max && t <= 15 && (
        (params.style === 'insert-tuck' && (insertStock === 'corrugated-custom' || isTuck310190(params, insertStock)))
        || params.style === 'tuck-lid-110090' || params.style === 'christmas-heart-112060')
    // 204030 and 203010 open every flute over 600 mm long, up to 15 mm; its own list by size (boxStock.ts) holds the board.
        || (sixGridMost !== null && t <= sixGridMost + ROUNDING);
    // 110080 lists multiwall flutes up to AAA (15 mm) and its factory width is
    // only 10 mm; listed grades beyond white 300/350/400g are unverified.
    // 157080 corrugated is enabled only to B-flute (3 mm); past that greyed.
    const roundLockThick = params.style === 'tuck-round-lock' && t <= 15;
    const renovateThick = params.style === 'flip-top-renovate' && t <= 3;
    // 150120 lists multiwall flutes up to AAA (15 mm); those grades are listed
    // on Pacdora but were not individually verified (see sleeve-tuck-front.ts).
    const sleeveTuckFrontThick = params.style === 'sleeve-tuck-front' && t <= 15;
    if (!isSteppedCarton(params.style) && measuredCartonStock(params) && params.measuredEditorStock === 'corrugated-bcb' && t !== 10) {
        errors.push('This carton requires 10 mm BCB-flute board.');
    } else if (!Number.isFinite(t) || (!thickInsert && !roundLockThick && !renovateThick && !sleeveTuckFrontThick && outside(t, LIMITS.thickness))) {
        errors.push(`Thickness must be between ${LIMITS.thickness.min} and ${LIMITS.thickness.max} mm.`);
    // 36201102 draws 301 x 301 x 20 mm in 7 mm board; its own range (boardRange.ts) holds the board.
    // So do 366012, 360090 and 360130 at their least height of 20 mm in 5 mm board, and 184130 20 and 21 mm high in A-flute.
    } else if (!thickInsert && !roundLockThick && !renovateThick && !sleeveTuckFrontThick && params.style !== 'rigid-square-drawer' && !inOwnBoardRange(params, t) && !(params.style === 'rotating-gift' && t <= (boardTopAsShown(params) ?? 0) + ROUNDING) && errors.length === 0 && t * (params.style === 'heart-lock' ? 3 : 4) >= Math.min(sizeToMm(params.width, params), sizeToMm(params.depth, params))) {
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
    // New Pacdora boxes clamp in their generators (112031 W=L; 158230 clampFlipTop158230Dims;
    // 362110 L>=41 W>=31 H>=41) — no hard errors here, matching Pacdora's silent clamping.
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
    const newRigidGift = params.rigidCoreProfile === 360150 || params.rigidCoreProfile === 360012;
    // Pacdora 36101111: six measured sheets. Its cover is a wrap-around strip
    // (front flap, top, back, bottom under the tray) hinged at the tray's top
    // back edge, like the magnetic box without magnets, so the generic
    // magnetic assembly is the 3D preview. Its sizes take the inside size,
    // hence length/width/depth reduced by the board thickness.
    const measured = params.catalogueNet && generateCatalogueNet(params, material);
    const generated = measured ?? (params.christmas112031 ? generateChristmas112031(params)
        : params.flipTop158230 ? generateFlipTop158230(params)
        : params.squarePerfume36018008 ? generateSquarePerfume36018008(params)
        : params.snapCover362110 ? generateSnapCover362110Dieline(params)
        : params.bookLuxury360091 ? generateBookLuxury360091Dieline(params)
        : params.tuckBottle110430 ? generateTuck110430(params)
        : params.hanging102052 ? generateHanging102052(params)
        : params.rigidCoreProfile === 36101111 ? generateRigid36101111(params, generateRigidMagnetic({
        ...params, style: 'rigid-magnetic', rigidCoreProfile: undefined,
        length: params.length - 2 * params.thickness, width: params.width - 2 * params.thickness,
        depth: params.depth - params.thickness,
        rigid: { boardThickness: params.thickness, turnIn: 29.6, magnet: false },
    })) : newRigidGift ? generateRigidGiftProfile(params, generator({
        ...params, rigidCoreProfile: undefined,
        length: params.length - 2 * params.thickness, width: params.width - 2 * params.thickness,
        depth: params.depth - params.thickness,
    })) : generator(asDrawn(carryMaterial ? { ...params, measuredEditorStock: material } : params)));
    // Rigid templates measured live on Pacdora carry its outer dimensions
    // (rigidOuter.ts); the sheet itself is unchanged.
    const outer = rigidOuterDimensions(params);
    const entered = {
        length: toMm(params.length, params.unit),
        width: toMm(params.width, params.unit),
        depth: toMm(params.depth, params.unit),
    };
    const result = outer
        ? { ...generated, sizes: { inner: entered, knife: entered, foldOffset: 0, ...generated.sizes, outer } }
        : generated;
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
    if (result.assemblyDieline && result.partPaths?.[part]) {
        const box = bounds(panels.map(panel => panel.polygon));
        return {
            ...result.partPaths[part], panels: panels.map(panel => ({
                ...panel, polygon: translate(panel.polygon, -box.minX, -box.minY),
            })),
            safePath: part.endsWith('-board') ? '' : polygonsToPath(offset(panels.map(panel => translate(panel.polygon, -box.minX, -box.minY)), -3)), overallSize: { width: box.width, height: box.height },
            bleed: result.partPaths[part].bleedPath ? 3 : 0, dxfBleed: true,
        };
    }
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
