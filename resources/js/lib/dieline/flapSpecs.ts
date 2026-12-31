import { squareLidTop } from './boardRange';
import { dividerFoldsBoard, dividerFoldsDrawn } from './dividerFoldsBoard';
import { treeHolidaySpecs } from './treeHoliday181600';
import { fefco0421Board, fefco0421Drawn, fefco0421Locks } from './fefco0421Board';
import { fefco0429Board, fefco0429Corner, fefco0429Locks } from './fefco0429Board';
import { folder151011Stock } from './styles/folder151011Stock';
import { cakeHandle, cakeNotch, diagonalStep, glueStep, longStep, insetStep, snapNotch, snapRadius, snapShoulder, snapTongues, tuckStep } from './pacdoraSteps';
import { publicRscProfile } from './styles/rsc200010';
import { editorCartonGrade, publicHscProfile } from './styles/editorCartonProfile';
import { giftSleeve128022Grade } from './styles/giftSleeve128022Profile';
import { divider310260Stock } from './styles/divider310260Profile';
import { support310140Row } from './styles/support310140Profile';
import { snap153080Row } from './styles/snap153080Profile';
import { cake11229001Row } from './styles/cake11229001Profile';
import { gift15001103Row } from './styles/gift15001103Profile';
import { flipInsert150170Details } from './styles/flipInsert150170Profile';
import { squareStock } from './styles/square15001001Stock';
import { game160160Board, game160160Stock } from './styles/game160160Profile';
import { lockLid160024Grade } from './styles/lockLid160024Profile';
import { bakery156221Board, bakery156221Flaps } from './styles/bakery156221Editor';
import { house113000Profile } from './styles/house113000Profile';
import { hex161080Profile } from './styles/hex161080Profile';
import { easy152210Stock } from './styles/easy152210Profile';
import { roof112047Stock } from './styles/roof112047Profile';
import { bleedFor, foldsAsFlute, jointTrim } from './boardKind';
import { toMm } from './geometry';
import { displayRim, flipCoverProfile, flipCoverRim } from './flipCoverBoard';
import type { BoxParams, FlapKey } from '../../types/design';
import { buckleLockFlaps } from './styles/buckleLock156410';
import { heartLidFlaps } from './styles/tuckLid110090Rules';
import { flipTopHandle156200Sizes } from './styles/flipTopHandle156200Rules';
import { dims, piecewiseMeasured } from './styles/parts';
import { sealEndProfile } from './styles/sealEnd116011';
import { measuredCakeBag } from './styles/cakeBag18022001';
import { measured0409Stock } from './styles/fefco0409-profile';
import { fourCorner120100Grade, isFourCorner120100 } from './styles/fourCorner120100Profile';
import { giftWindowFlute, giftWindowProfile } from './styles/giftWindow112046Profile';
import { tuckEndHandle112043Flaps } from './styles/tuckEndHandle112043Profile';
import { fromMm } from './geometry';
import { giftSleeve128024Flaps } from './styles/giftSleeve128024Flaps';
import { LOCK_END_KEYS, lockEnd203010Details } from './styles/lockEnd203010Profile';
import type { Range } from './styles/lockEnd203010Drawing';
import { rotatingGift184130Details } from './styles/rotatingGift184130Profile';
import { ampouleLockTopFlaps } from './styles/ampouleLockTop10201801Flaps';
import { flipTopFixedFlaps } from './styles/flipTopFixed150440Profile';
import { gussetedPolygonTubeFlaps } from './styles/gussetedPolygonTube181230Profile';
import { hangingFlipTopWindow102051Board } from './styles/hangingFlipTopWindow102051Profile';
import { flipTopFolio156260Details, flipTopFolio156260Holds } from './styles/flipTopFolio156260Profile';
import { fefco0471Mailer156000Details, fefco0471Shown } from './styles/fefco0471Mailer156000Profile';
import { flipTopFolioFit, flipTopFolioSlot } from './styles/flipTopFolioDrawing';
import { tuck110430FlapDefaults } from './styles/tuck-110430';
import { flipTop158230FlapDefaults } from './styles/flip-top-158230';
import { polygonal181220Piece } from './styles/polygonal-lid-181220';
import { squareLidBoard, squareLidFlaps, squareLidRightDed } from './styles/square-lid-base';
import { fourSided151240Specs } from './styles/four-sided-corner-flip-top';
import { doubleEars161013Specs } from './styles/double-ears-lid-base';
import { rhombus111100Specs } from './styles/rhombus-lid-base-111100';
import { flowerBase163020 } from './styles/flower-lid-base';
import { backOpen106010Specs } from './styles/backOpen106010Flaps';
import { christmasHeart112060Rules } from './styles/christmasHeart112060Rules';
import { favor112100Specs } from './styles/favor112100Rules';
import { drawerCovered3620 } from './styles/drawerCovered3620';
import { rigidSizes } from './styles/rigid';
import { openGiftSizes } from './styles/openGift36011001Rules';
import { longTubeCaseLength, longTubeFlaps } from './styles/longTube';
import { magnetFlipTop151040Specs } from './styles/magnet-flip-top-151040';
import { ownTelescopeTurnIn, telescopeTurnIn } from './styles/telescopeWrap';
import { jewelry36018003, squareJewelry36018006, squareJewelryFlaps, vslotCoverFlaps } from './styles/vslotCover';

/**
 * The flap sizes of the boxes other than the tuck end cartons: which there are, how large each is when
 * the customer has set none, and how far each can go on this box. The generators draw from these same
 * numbers (resolveFlaps), so a box nobody has touched looks as it always did.
 *
 * Names and groups follow Pacdora's Details tab on the same box, in plain words. Pacdora has no such
 * tab on its bakery and hang tab boxes: there the parts people ask about are offered.
 */

/** `code`: what Pacdora calls the size, which has only codes for the smaller ones. */
export type FlapField = { key: FlapKey; label: string; code?: string; readOnly?: boolean };
/** `own`: the group has no size of its own on Pacdora; the first of its sizes then has its row with the others. */
export type FlapGroup = { key: string; label: string; size: FlapKey; more: FlapField[]; own?: Omit<FlapField, 'key'> };
/** Sets a size's limits (mm, degrees) and gives the size the box has: the customer's, or `base`. */
/** `drawn`: the number as the box's own drawing has it, where that has already taken what was typed. */
export type TakeFlap = (key: FlapKey, base: number, min: number, max: number, drawn?: number) => number;
export type FlapSpec = { groups: (params: BoxParams) => FlapGroup[]; solve: (params: BoxParams, take: TakeFlap) => void };

const DEG = Math.PI / 180;
/** How much longer and wider the board game box's lid is than its base: the double walls of both, and room between them. */
export const rollLidGrowth = (t: number) => 9 * t + 0.5;
/**
 * Box with lid and finger holes (160161): what its fold line offset and shoulders are in a board, read on Pacdora
 * at 1, 1.2, 1.4–1.8, 2, 2.6, 2.7, 3, 3.7, 4 and 5 mm. In between it is the same rule, not a reading.
 */
export const fingerLidOffset = (t: number) => Math.max(1, t < 3 ? Math.round(t) : Math.floor(t) + 1) / 2;
/** How much longer and wider its lid is than its base, crease to crease. */
export const fingerLidGrowth = (t: number, shoulder: number, offset: number) => 2 * shoulder + 2 * t + offset;
/** How much longer and wider the lid with lock tabs is than its base, crease to crease: the base's end flaps are outside its side walls. */
export const lockLidGrowth = (t: number, offset = t) => ({ length: 4 * t + 2 * (offset - t), width: 5 * t });
/** The end flaps of a lid too low for them to lock (that box, read at lid heights of 13 to 75 mm; their length is fitted to the total of the cuts). */
export const plainLockFlap = (height: number) => 0.6 * height;
/** How much longer than its lock tabs that box's slits are, at each end. */
export const lockSlitRoom = (t: number, lidHeight: number) => Math.min(Math.max(1, t), 4, lidHeight * 0.1);
/** The insert of the flip top box 150170: its panel, as long as the box and as wide, and how deep its flaps are. */
export function linerPanel(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    const height = W - t;
    // Deeper flaps would not swing in past the back wall.
    return { length: L - 12 * t, height, deep: flipInsert150170Details(params)?.linerDepth ?? Math.min(D - (5 / 3) * t, height * 0.7) };
}
/** The cake box's roof (11229001): how long its slopes are, how high it rises, and how far in from the ends the ridge stops. */
export function cakeGableRoof(params: BoxParams, f: { closureAngle: number; tabAngle: number }) {
    const { W, t } = dims(params);
    // The two handles stand back to back in the middle: thicker board leaves the slopes less to span.
    // On Pacdora's sheet they stay as long: 11229001 is as high in every board.
    const half = W / 2 - (params.measuredPaperPreset ? 0 : Math.max(0, t - 0.5));
    const rise = half * Math.tan(f.closureAngle * DEG);
    return { roof: half / Math.cos(f.closureAngle * DEG), rise, inset: rise * Math.tan(f.tabAngle * DEG) };
}
/** How far above the ridge the middle of that box's handle knobs is: where its ends, leaning in, pass behind them. */
export const cakeGableKnob = (t: number, f: { hookRadius: number; rootRadius: number; tabAngle: number }) =>
    (2 * (f.hookRadius + f.rootRadius) + 1.214 * Math.max(0.5, t)) / Math.tan(f.tabAngle * DEG);
/** How much longer the sides of a hexagon lid are than its base's: room for three boards and 1 mm between their walls. */
export const hexLidGrowth = (t: number) => ((3 * t + 1) * 2) / Math.sqrt(3);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const atan = (v: number) => Math.atan(v) / DEG;
/** The steepest end (degrees) a glue flap `glue` wide on a wall `height` tall can have, up to 45. */
const endAngle = (glue: number, height: number) => Math.min(45, atan((height * 0.4) / glue));

const only = (key: FlapKey, label: string): FlapGroup => ({ key, label, size: key, more: [] });
const size = (code: string, key: FlapKey, label: string): FlapField => ({ key, label, code });
const GLUE: FlapGroup = { key: 'glue', label: 'Glue flap', size: 'glue', more: [{ key: 'glueAngle', label: 'End angle' }] };
const PACDORA_GLUE: FlapGroup = { key: 'glue', label: 'Glue flap', size: 'glue', more: [size('GT', 'glueAngle', 'End angle')] };
const BLEED = only('bleed', 'Bleed');
const SLOT = only('slot', 'Slot width');
const FOLD_OFFSET = only('foldOffset', 'Fold line offset');
/** On the boxes whose groups are named just as Pacdora names them. */
const FOLD_LINE_OFFSET = only('foldOffset', 'Fold-line offset');

const doubleDoorOpen: FlapSpec = {
    groups: () => [
        { key: 'doorInnerTurnIn', label: 'Interior wrap turn-in', size: 'doorInnerTurnIn', more: [{ key: 'doorInnerEar', label: 'Interior corner ear width' }] },
        { key: 'doorOuterTurnIn', label: 'Exterior wrap turn-in', size: 'doorOuterTurnIn', more: [{ key: 'doorOuterEar', label: 'Exterior corner ear width' }] },
        { key: 'doorConnectionFlap', label: 'Connection paper glue flap', size: 'doorConnectionFlap', more: [{ key: 'glueAngle', label: 'Connection end taper' }] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const saved = params.rigid?.turnIn;
        const base = saved == null ? 15 : (params.unit === 'in' ? saved * 25.4 : saved);
        const innerMax = Math.max(6, Math.min(50, D + t - 2));
        const outerMax = Math.max(6, Math.min(50, D + t - 2, L / 2));
        take('doorInnerTurnIn', clamp(base, 6, innerMax), 6, innerMax);
        take('doorOuterTurnIn', clamp(base, 6, outerMax), 6, outerMax);
        take('doorInnerEar', Math.min(15, D - 2, W / 3), 1, Math.min(40, D - 2, W / 3));
        take('doorOuterEar', Math.min(15, D - 2, L / 3), 1, Math.min(40, D - 2, L / 3));
        const maxGlue = Math.max(6, Math.min(45, W * 0.45));
        const glue = take('doorConnectionFlap', clamp(base, 6, maxGlue), 6, maxGlue);
        const taper = Math.min(45, atan(W * 0.25 / (glue - 2)));
        take('glueAngle', Math.min(15, taper), 0, taper);
        take('bleed', 3, 0, 15);
    },
};
const doubleSnapLock: FlapSpec = {
    groups: () => [
        { key: 'dust', label: 'Corner flaps', size: 'dust', more: [] },
        { key: 'lockTab', label: 'Locking tabs and slots', size: 'lockTab', more: [size('SP', 'lockSpacing', 'Tab spacing'), size('SX', 'slot', 'Slot depth')] },
        { key: 'innerWall', label: 'Lid side flaps', size: 'innerWall', more: [] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const row = snap153080Row(params);
        const m = row && 'details' in row ? row.details : undefined;
        take('dust', m?.dust ?? Math.min(36.5, D * 0.75), 1, Math.max(2, D * 1.4));
        const usable = Math.max(4, W - 2 * t - 4);
        const spacing = take('lockSpacing', m?.lockSpacing ?? Math.min(80, usable * 0.56), Math.min(4, usable * 0.5), usable * 0.8);
        const maxTab = Math.max(1, Math.min(spacing - 2, usable - spacing));
        take('lockTab', m?.lockTab ?? Math.min(40, maxTab), 1, maxTab);
        take('slot', m?.slot ?? Math.max(t + 0.25, Math.min(5, L * 0.2)), t + 0.25, Math.max(t + 0.25, L * 0.28));
        take('innerWall', m?.innerWall ?? W / 2, Math.min(4, W / 3), W * 0.64);
        take('thumbDepth', m?.thumbDepth ?? Math.min(50, W / 3), 1, W / 2);
        take('lockOffset', m?.lockOffset ?? Math.min(5, D * 0.15), m ? 0 : 0.25, D / 4);
        const tuck = take('tuck', m?.tuck ?? D + t, 1, D * 1.2);
        take('lockNotch', m?.lockNotch ?? Math.min(3.75, tuck / 3), 0, tuck / 2);
        take('bleed', row?.bleedMm ?? 5, 0, 15);
    },
};
const insertsDividers: FlapSpec = {
    groups: () => [
        PACDORA_GLUE,
        { key: 'lockTab', label: 'Locking tabs and slots', size: 'lockTab', more: [size('D1', 'lockOffset', 'End band'), size('L2', 'lock', 'Return tab length')] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const glue = take('glue', Math.min(18, W * 0.6, D * 0.6), 1, Math.min(W * 0.8, D * 0.8));
        take('glueAngle', Math.min(15, endAngle(glue, D)), 0, endAngle(glue, D));
        const profile = divider310260Stock(params);
        const bound = Math.max(1, Math.min(L, W - (profile?.trim ?? Math.max(0, t - 0.5))) - 1);
        take('lockTab', profile?.lock ?? Math.max(1, Math.min(bound, L / 2 - t)), 1, bound);
        take('lock', profile?.lock ?? Math.max(1, Math.min(bound, W / 2 - t)), 1, bound);
        take('lockOffset', Math.min(15, D / 4), 1, D / 2 - 1);
        take('bleed', 5, 0, 15);
    },
};

const dividerFolds: FlapSpec = {
    groups: () => [
        { key: 'cornerFlap', label: 'Corner flaps', size: 'cornerFlap', more: [size('CB', 'glue', 'Centre band')] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t: board } = dims(params);
        // Fitted to Pacdora's project/knife answers of 2026-12-30 (docs/divider-folds-311030.md): N, its min and its max.
        const { over, band: between } = dividerFoldsBoard(dividerFoldsDrawn(board, L, W, D), params.measuredEditorStock, board);
        const band = take('glue', between, 0.5, Math.max(between, Math.min(30, W / 4)));
        const most = Math.max(5, Math.min(Math.round(W / 2), D + band / 2 - over));
        take('cornerFlap', Math.min(most, Math.max(5, Math.round(W / 4))), 5, most);
        take('bleed', 5, 0, 15);
    },
};

/** 310330: bleed 5 on E and N. Its other sizes follow the box (styles/divider-monolithic.ts). */
const dividerMonolithic: FlapSpec = {
    groups: () => [BLEED],
    solve(_params, take) {
        take('bleed', 5, 0, 15);
    },
};

/**
 * Inserts/dividers 310370 only: Pacdora's Flap Details at the reference size
 * (200.6 x 200.6 x 40.6 mm, t=0.5) are W2=160, C=20, W4=40.5, r=60,
 * offset=0.5 and bleed=3. These are the DXF generator's own fixed sizes, so
 * they are shown read-only (min=max): editing them must not distort the
 * exact geometry, hex spokes or per-material overall sizes. Other sizes
 * scale with the generator's own proportions; the offset and bleed stay at
 * the DXF's 0.5 / 3 mm. Generic inserts-dividers keeps the spec above.
 */
const inserts310370: FlapSpec = {
    groups: () => [
        { key: 'linerHeight', label: 'W2 Divider width', size: 'linerHeight', more: [
            { ...size('C', 'endFlap', 'End flap'), readOnly: true },
            { ...size('W4', 'innerWall', 'Wall width'), readOnly: true },
        ] },
        { key: 'holeRadius', label: 'r Round opening radius', size: 'holeRadius', more: [
            { key: 'foldOffset', label: 'Offset', readOnly: true },
        ] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const w2 = L * 160 / 200.6;
        take('linerHeight', w2, w2, w2);
        const c = Math.max(8, D * 20 / 40.6);
        take('endFlap', c, c, c);
        const w4 = D * 40.5 / 40.6;
        take('innerWall', w4, w4, w4);
        const r = Math.min(L, W) * 60 / 200.6;
        take('holeRadius', r, r, r);
        take('foldOffset', 0.5, 0.5, 0.5);
        take('bleed', 3, 3, 3);
    },
};

/* ------------------------------------------------------------------ slotted corrugated boxes */

export type SlottedKind = 'rsc' | 'hsc' | 'fol';

export const slottedKind = (params: BoxParams): SlottedKind =>
    params.style === 'full-overlap' ? 'fol' : params.style === 'half-slotted' ? 'hsc' : (params.options?.flaps ?? 'rsc');

/**
 * How many layers of `foldOffset` each wall's flap creases lie past the side walls': on a full
 * overlap box (Pacdora 200030) the back flap shuts over the side flaps and the front one over that.
 */
export const slottedLayers = (kind: SlottedKind) => ({ back: 1, front: kind === 'fol' ? 2 : 1 });

const slotted: FlapSpec = {
    groups: (params) => [
        GLUE,
        only('flapMain', slottedKind(params) === 'fol' ? 'Back & front flaps' : 'Main flaps'),
        ...(slottedKind(params) === 'fol' ? [only('flapSide', 'Upper side flaps'), only('flapSideBottom', 'Lower side flaps')] : [only('flapSide', 'Side flaps')]),
        SLOT,
        FOLD_OFFSET,
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const kind = slottedKind(params);
        const grade = publicRscProfile(params) ?? publicHscProfile(params) ?? editorCartonGrade(params);
        if (grade) {
            const field = take;
            const settings: Partial<Record<FlapKey, number>> = { ...grade.details, bleed: grade.bleedMm };
            take = (key, base, min, max) => {
                const value = settings[key] ?? base;
                return field(key, value, Math.min(min, value), Math.max(max, value));
            };
        }
        // Pacdora's numbers are for 3 mm board; here they follow the board's thickness.
        const k = t / 3;
        const layers = slottedLayers(kind).front;
        take('slot', 2 * Math.min(Math.max(t, 0.5), W / 8, L / 8), 1, Math.min(30, W / 4, L / 4));
        const offset = Math.min(2 * k, D / (8 * layers));
        const step = take('foldOffset', offset, 0, Math.min(15, D / (8 * layers)));
        const main = kind === 'fol' ? W - 2 * k : W / 2 + k;
        // Flaps that meet in the middle can only be shorter; on the open box they have a layer each.
        take('flapMain', main, kind === 'fol' ? W * 0.55 : Math.min(15, W * 0.3), kind === 'hsc' ? W - 2 * t : main);
        // All flaps end level, unless the side flaps would then run into each other.
        const level = offset + main;
        const side = kind === 'hsc' ? level : Math.min(level, Math.max(L / 2 - 1, 10));
        const longest = kind === 'hsc' ? Math.max(level, L / 2 - 1) : Math.max(L / 2 - 1, 10);
        for (const key of ['flapSide', 'flapSideBottom'] as const) take(key, side, Math.min(15, L * 0.15), longest);
        const sideWall = D - (kind === 'hsc' ? 1 : 2) * layers * step;
        const glue = take('glue', clamp(Math.min(W, D) * 0.35, 25, 45), 15, Math.min(90, W * 0.6));
        take('glueAngle', Math.min(15, atan(sideWall / 4 / glue)), 0, endAngle(glue, sideWall));
        take('bleed', 5, 0, 15);
    },
};

/* ------------------------------------------------------------------------- five panel folder */

const fivePanel: FlapSpec = {
    groups: () => [
        // Pacdora calls these D1, W1, N and R.
        { key: 'lidDepth', label: 'Lid depth', size: 'lidDepth', more: [{ key: 'lidFlap', label: 'Lid flap depth' }] },
        { key: 'cornerFlap', label: 'Corner flaps', size: 'cornerFlap', more: [{ key: 'slotRadius', label: 'Slot end radius' }] },
        FOLD_OFFSET,
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const profile = folder151011Stock(params);
        const offset = take('foldOffset', Math.min(t, D * 0.1, L * 0.02), 0, Math.min(8, D * 0.15, L * 0.04));
        // The lid lies over the tray: a board at its far end, and half of one for the fold.
        take('lidDepth', W + 1.5 * t, W * 0.9, W + Math.max(10, 4 * t));
        take('lidFlap', Math.min(D * 0.5, D - 1), Math.min(10, D * 0.25), D - 1);
        take('cornerFlap', profile ? W / 2 : D + offset, Math.min(12, D * 0.3), Math.max(D + offset, W / 2 - 1));
        // The C and BE stocks on this 400 × 120 × 80 preset both have 2 mm slot radii.
        take('slotRadius', profile ? (offset === 4 ? 2 : Math.min(1.5, 2 * offset)) : Math.min(1.5, D * 0.08, W * 0.04), 0.3, Math.min(8, D * 0.12, W * 0.08));
        // Pacdora 151011 Details uses 5 mm on the measured E/B, white and kraft presets.
        take('bleed', 5, 0, 15);
    },
};

/* ---------------------------------------------------------------------------------- FEFCO 0409 */

const fefco0409: FlapSpec = {
    groups: () => [
        { key: 'fefcoCorner', label: 'Corner flaps', size: 'cornerFlap', more: [
            { key: 'fefcoCornerAngle', label: 'Side taper angle' }, { key: 'fefcoCornerRadius', label: 'Outer corner radius' },
        ] },
        { key: 'fefcoThumb', label: 'Thumb cut', size: 'fefcoThumbDepth', more: [
            { key: 'fefcoThumbRadius', label: 'Thumb cut radius' }, { key: 'fefcoThumbOffset', label: 'Distance from top crease' },
        ] },
        only('lidDepth', 'Lid height'),
        only('foldOffset', 'Fold-line offset'),
        only('fefcoSecondLayerOffset', 'Second layer offset'),
        BLEED,
    ],
    solve(params, take) {
        const { L, D, t } = dims(params);
        const span = Math.max(20, L - 2 * t);
        // Pacdora 151010, manufacture mode: measured at E 1.5, B 3, C 4, white 0.50 and kraft 0.46 mm.
        const measuredStock = measured0409Stock(params);
        const thumb = measuredStock === '151010-a5' && Math.abs(L - 273) < 1e-6 ? 7 : 8;
        const corner = take('cornerFlap', measuredStock ? D + 2 : D + Math.round(t * 2 / 3) / 2, Math.max(5, D * 0.35), Math.min(L * 0.48, D * 1.75));
        take('fefcoCornerAngle', 3, 0, 15);
        take('fefcoCornerRadius', Math.min(t, Math.max(1.5, t / 2)), 0, Math.min(10, corner / 5, D / 3));
        take('fefcoThumbDepth', thumb, 0, Math.min(20, D * 0.5));
        take('fefcoThumbRadius', thumb, 0, Math.min(20, D * 0.5));
        take('fefcoThumbOffset', span / 2, 0, span);
        take('lidDepth', D, Math.max(5, D * 0.5), Math.max(D, D * 1.5));
        take('foldOffset', t, 0, Math.min(10, D * 0.25));
        take('fefcoSecondLayerOffset', 2.5 * t, 0, Math.min(30, D * 0.35));
        take('bleed', 5, 0, 15);
    },
};

/* -------------------------------------------------------------------------- four corner tray */

const fourCorner: FlapSpec = {
    groups: () => [
        // Pacdora calls these F, T1, R1, X and Y.
        {
            key: 'tab',
            label: 'Corner flaps',
            size: 'tab',
            more: [
                { key: 'tabAngle', label: 'Side angle' },
                { key: 'tabRadius', label: 'Corner radius' },
            ],
        },
        { key: 'thumb', label: 'Thumb cut', size: 'thumbWidth', more: [{ key: 'thumbDepth', label: 'Depth' }] },
        FOLD_OFFSET,
        only('foldAngle', 'Corner crease'),
        only('slotRadius', 'Slot end radius'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const measured = isFourCorner120100(params) ? fourCorner120100Grade(params) : undefined;
        const corner = measured?.offset ?? Math.min(1.5, D * 0.03, L * 0.01, W * 0.01);
        const offset = take('foldOffset', corner, 0, Math.min(6, D * 0.1, L * 0.03, W * 0.03));
        take('slotRadius', measured?.radius ?? corner, 0.2, Math.max(measured?.radius ?? 0, Math.min(6, D * 0.1, W * 0.04)));
        const tab = take('tab', measured?.tab ?? D + offset, Math.min(12, D * 0.4), Math.max(D + offset, W / 2 - 1));
        const angle = take('tabAngle', 3, 0, Math.min(15, atan((W * 0.2) / D), atan((D * 0.2) / tab)));
        // Both rounds have to fit on the flap's free edge.
        take('tabRadius', Math.min(5, D * 0.1), 0, Math.min(25, (D - 2 * tab * Math.tan(angle * DEG)) * 0.42, tab * 0.45));
        const width = take('thumbWidth', Math.min(15, L * 0.1, D * 0.3), 4, Math.min(80, L * 0.4));
        take('thumbDepth', width / 2, 2, Math.min(40, D * 0.45));
        take('foldAngle', D > L / 2 ? atan(D / (L / 2)) : 45, 30, 60);
        take('bleed', measured?.bleedMm ?? 3, 0, 15);
    },
};

/* --------------------------------------------------------------------------- seal end carton */

/**
 * Measures read off Pacdora's seal end carton (116011) at 120.6 × 60.6 × 160.6 mm, 0.5 mm board:
 * 14.878 × 12.0551 in overall. One size only: `band` and `dust` as shares are our reading of it.
 */
export const SEAL_END = {
    /** Glue flap width, also of its piece along the top; its end edges lean by `glueLean` deg. */
    glue: 16,
    glueLean: 15,
    /** The top glue piece's lower edge leans this far off the wall crease, clear of the gusset (deg). */
    topGlueLean: 35,
    /** Height of the slanted top band (share of W, whole mm). */
    band: 0.7,
    /** Height of the ridge above the band. */
    ridge: 20,
    /** The front's seal tab turns over the ridge on a strip this wide, then runs down behind it. */
    fold: 3,
    tab: 20,
    /** Bottom dust flaps: height as a share of the front seal flap, lean, and step in from the creases. */
    dust: 2 / 3,
    dustLean: 8,
    dustInset: 1,
    /** Lean of the back seal flap's sides (deg); the front one is straight. */
    backLean: 3,
    corner: 6,
} as const;

/** Sizes typed in inches are rounded to four places: back to the hundredth of a mm they stand for. */
export function sealEndDims(params: BoxParams) {
    const size = dims(params);
    const [L, W, D, t] = [size.L, size.W, size.D, size.t].map((v) => Math.round(v * 100) / 100);
    return { L, W, D, t };
}

const sealEnd: FlapSpec = {
    groups: () => [
        {
            key: 'roof',
            label: 'Gable top',
            size: 'roof',
            more: [
                // Pacdora calls these D1 (the roof), D2 and D3.
                { key: 'ridge', label: 'Ridge height' },
                { key: 'ridgeTab', label: 'Seal tab height' },
            ],
        },
        {
            key: 'closure',
            label: 'Closure flaps',
            size: 'closure',
            more: [
                { key: 'closureAngle', label: 'Back flap side angle' },
                { key: 'closureRadius', label: 'Corner radius' },
            ],
        },
        {
            key: 'dust',
            label: 'Closure side flaps',
            size: 'dust',
            more: [
                { key: 'dustAngle', label: 'Side angle' },
                { key: 'dustRadius', label: 'Corner radius' },
                { key: 'dustGap', label: 'Side gap' },
            ],
        },
        GLUE,
        only('roofGlue', 'Gable glue flap'),
        FOLD_OFFSET,
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = sealEndDims(params);
        const measured = sealEndProfile(params);
        // The two roof halves have to reach the middle.
        take('roof', Math.max(Math.round(W * SEAL_END.band), W * 0.65), W * 0.56, W * 1.2);
        const ridge = take('ridge', SEAL_END.ridge, 5, 60);
        // The tab runs down behind the ridge, not past it onto the roof.
        take('ridgeTab', SEAL_END.tab, 5, ridge);
        const closure = take('closure', W - t, W * 0.5, W - t);
        const closureAngle = take('closureAngle', SEAL_END.backLean, 0, Math.min(20, atan((L * 0.2) / closure)));
        take('closureRadius', Math.min(SEAL_END.corner, (W - 2 * t) * 0.4, L * 0.2), 0, Math.min(40, closure * 0.4, (L - 2 * closure * Math.tan(closureAngle * DEG)) * 0.4));
        const gap = take('dustGap', measured ? t : SEAL_END.dustInset, 0, Math.min(6, W * 0.1));
        const dust = take('dust', measured ? 40 : Math.min((W - t) * SEAL_END.dust, L * 0.495), Math.min(10, L * 0.15), Math.min(W - t, L * 0.495));
        const angle = take('dustAngle', SEAL_END.dustLean, 0, Math.min(25, atan(((W - 2 * gap) * 0.3) / dust)));
        const free = W - 2 * gap - 2 * dust * Math.tan(angle * DEG);
        take('dustRadius', measured ? (W === 60.6 ? 6 : 8) : Math.min(SEAL_END.corner, dust * 0.4, (W - 2 * gap) * 0.2), 0, Math.min(40, dust * 0.4, free * 0.4));
        const glue = take('glue', Math.min(SEAL_END.glue, W * 0.4), 8, Math.min(40, W * 0.45));
        take('glueAngle', Math.min(SEAL_END.glueLean, atan(D / 4 / glue)), 0, endAngle(glue, D));
        take('roofGlue', Math.min(SEAL_END.glue, W * 0.4), 8, Math.min(40, W * 0.45));
        take('foldOffset', t, 0, 3);
        take('bleed', measured?.bleedMm ?? 5, 0, 15);
    },
};

/* ------------------------------------------------------------------------------- popcorn box */

/** Pacdora 112910: 64 × 64 × 106 mm, each wall 6.5 mm wider at the top on either side. */
const POPCORN = { height: 106, taper: 6.5, glue: 16, glueAngle: 15 } as const;
/** How far each wall widens on either side, per mm of its height. */
export const POPCORN_TAPER = POPCORN.taper / POPCORN.height;

/** Whether the side flaps reach far enough to have tabs that go in through the notch. */
export function popcornHasTabs(L: number, W: number, notchDepth = W / 4) {
    return Math.min(L / 2, W / 2 + notchDepth) - L / 4 >= 0.15 * W;
}

/** 112910 Manufacture, 64 × 64 × 106 mm. The tongue clearance changes
 * separately from the side tab width. The same rules hold for a custom board between the samples. */
export function popcornProfile(params: BoxParams) {
    if (!params.flapSizes?.standard || Object.entries(params.flapSizes).some(([key, v]) => key !== 'standard' && v !== undefined)) return;
    const { L, W, D, t } = dims(params);
    // What the board does was read at 80 × 76 × 106 too, and is the same.
    if ((L !== 64 || W !== 64 || D !== 106) && !params.measuredPaperPreset) return;
    const custom = !!params.measuredPaperPreset && /-custom$/.test(params.measuredEditorStock ?? '') && t >= .2 && t <= 3;
    const gap = [.2, .26, .27, .32, .33, .35, .42, .46, .5, .55, 1, 1.2, 1.5, 3].find((v) => Math.abs(t - v) < 1e-6) ?? (custom ? t : undefined);
    // Selecting corrugated board preserves the folding construction family.
    if (!gap || (params.construction !== 'folding' && !(gap >= 1 && params.construction === 'corrugated'))) return;
    const tongueGap = gap <= .5 ? gap : gap / 2 + (gap >= 2 ? 1 : .5);
    const board = custom ? params.measuredEditorStock!.startsWith('corrugated-') : gap >= 1;
    return { gap, tongueGap, sideTrim: gap > 1 ? 1 : 0, bleed: board ? 5 : 3 };
}

const popcorn: FlapSpec = {
    groups: (params) => {
        const { L, W } = dims(params);
        return [
            GLUE,
            { key: 'opening', label: 'Front opening', size: 'topFront', more: [{ key: 'topSide', label: 'Side opening' }] },
            {
                key: 'snapLock',
                label: 'Snap lock bottom',
                size: 'notchDepth',
                // Pacdora calls these K1 (the notch), K2, KL, KR and KR1.
                more: [
                    ...(popcornHasTabs(L, W)
                        ? ([
                              { key: 'sideTab', label: 'Side tab width' },
                              { key: 'sideTabReach', label: 'Side tab reach' },
                              { key: 'sideTabRadius', label: 'Side tab radius' },
                          ] as FlapField[])
                        : []),
                    { key: 'tongueRadius', label: 'Tongue radius' },
                ],
            },
            BLEED,
        ];
    },
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const profile = popcornProfile(params);
        const gap = profile?.gap ?? Math.max(0.5, t);
        // The walls do not lean inwards. Outwards the sheet fans out, and the bottom flaps turn towards
        // each other by as much: at most so far that the back one's slope still clears its neighbour.
        const fan = Math.min(20, atan(L / 2 / W) * 0.85);
        const most = 2 * D * Math.tan((fan / 2) * DEG);
        // The catalogue's box, read at fourteen sizes: the front opens by a fifth, and the sides are as wide at the top
        // as the front, unless that makes them lean out by more than 15° in all, or inwards.
        const stepped = !!params.measuredPaperPreset;
        const front = stepped ? Math.round(1.2 * L) : L + 2 * D * POPCORN_TAPER;
        const beside = !stepped ? W + 2 * D * POPCORN_TAPER
            : Math.max(W, Math.min(front, W + D * Math.tan(15 * DEG)));
        take('topFront', front, L, Math.max(L + most, front));
        take('topSide', beside, W, Math.max(W + most, beside));
        const depth = take('notchDepth', stepped ? snapNotch(W) : W / 4, W * 0.15, W * 0.42);
        // The side flaps reach the middle; their tabs start at the notch's edge, to go in through it too.
        const side = (popcornHasTabs(L, W) ? Math.min(L / 2, W / 2 + W / 4) : W / 2) + gap / 2;
        const widest = Math.max(4, side - (L / 4 + gap / 2) - (profile?.sideTrim ?? 0));
        const tab = take('sideTab', widest, Math.min(6, widest * 0.6), widest);
        const reach = take('sideTabReach', Math.min(6, widest * 0.45, W * 0.12), 2, Math.min(15, W * 0.2));
        take('sideTabRadius', Math.min(6, widest * 0.45, W * 0.12), 0, Math.min(reach, tab * 0.48));
        take('tongueRadius', Math.min(stepped ? Math.round(depth / 3) : 5, (W / 4) * 0.45, (L / 4 - gap) * 0.45), 0, Math.min(depth * 0.45, (L / 4 - gap) * 0.9));
        // At exactly 250 and 400 mm round, boxes no longer than wide already had the next wider flap (100 × 150, 200 × 200).
        const step = glueStep(L + W + (L > W ? 0 : 0.01));
        const glue = take('glue', stepped ? step : Math.min(POPCORN.glue, W * 0.4), 8, Math.max(Math.min(40, W * 0.45), stepped ? step : 0));
        take('glueAngle', Math.min(POPCORN.glueAngle, atan(D / 4 / glue)), 0, endAngle(glue, D));
        take('bleed', profile?.bleed ?? 3, 0, 15);
    },
};

/* -------------------------------------------------------------------------- roofing cord box */

/**
 * What Pacdora's 0.5 mm sheets leave for the board wherever flaps or walls meet: a board's
 * thickness, and the same 0.5 mm on thinner stock.
 */
export const boardGap = (t: number) => Math.max(0.5, t);

/** Pacdora 18022001 (160 × 100.6 × 100.6 mm). A hand is as big on any bag, so its sizes only shrink where they must. */
const cakeBag: FlapSpec = {
    groups: () => [
        GLUE,
        {
            key: 'handle',
            label: 'Handle opening',
            size: 'handleWidth',
            more: [
                { key: 'handleHeight', label: 'Opening height' },
                { key: 'handleRadius', label: 'Opening radius' },
                { key: 'handleTop', label: 'Opening to top edge' },
            ],
        },
        only('handleCorner', 'Handle corner radius'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W: enteredW, D, t } = dims(params);
        // Pacdora caps the drawn width at the length (see cakeBagWidth in styles/cake-bag.ts).
        const W = Math.min(enteredW, L);
        const half = W / 2 - Math.min(2 * t, W / 10);
        const edge = Math.hypot(D, half);
        // The strip starts up the wall beside it and, glued, stays clear of the one on the other side.
        const widest = Math.min(40, L * 0.35, D * 0.5, edge * 0.4);
        // Pacdora 2026-12-31 (W50 H100.6, also H200 at L160): G=13 at L160, 17 at L200/240, 20 at L320/400.
        const pacdoraGlue = L <= 160 ? 13 : L <= 240 ? 17 : 20;
        const glue = take('glue', Math.min(pacdoraGlue, widest), Math.min(5, widest), widest);
        take('glueAngle', 15, 0, Math.min(45, atan((edge * 0.4) / glue)));

        // Pacdora B=80 at L160, 90 at L200-400 (2026-12-31).
        const width = take('handleWidth', Math.min(L <= 160 ? 80 : 90, L * 0.6), Math.min(15, L * 0.3), L * 0.85);
        const height = take('handleHeight', Math.min(20, width / 2), Math.min(8, width / 2), 50);
        take('handleRadius', Math.min(7, height * 0.35), 0.5, Math.min(width, height) / 2);
        const top = take('handleTop', 20, 8, 60);
        take('handleCorner', 6, 0, Math.min((L - width) / 2 + top, L / 2, top + height));
        take('bleed', measuredCakeBag(params)?.bleed ?? 3, 0, 15);
    },
};

/* ------------------------------------------------------------------- tuck top display box */

/** Pacdora 15130001 (103 × 107 × 73 mm, 0.5 mm board). */
const tuckTopDisplay: FlapSpec = {
    // Pacdora has no flap details on it: they follow the box.
    groups: () => [],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        // The two flaps of the lid's front and its sides are as deep as each other; none reaches the table.
        const lid = take('lidFlap', Math.min(L / 2, W / 2, D * 0.75), Math.min(12, D * 0.3), D - 2 * t);
        take('thumbRadius', Math.min(7.5, L * 0.1, lid * 0.3), Math.min(4, L * 0.05), Math.min(15, L * 0.2, lid * 0.5));
        // The front and back flaps share a side wall, end to end. The front one swings between its two layers: no longer than the wall is high.
        const front = take('cornerFlap', Math.min(W / 2 - t, D * 0.9), Math.min(12, D * 0.3), Math.min(W / 2 - t, D * 0.95));
        const tall = D - 3 * t;
        take('cornerRadius', Math.min(14, front * 0.3, tall * 0.3), 0.5, Math.min(front, tall) * 0.5);
        take('backFlap', Math.min(W / 2, D), Math.min(12, W * 0.2), W / 2);
        take('lockLength', Math.max(Math.floor(W * 0.4), W * 0.35), Math.min(10, W * 0.2), W * 0.7);
        take('bleed', 3, 0, 15);
    },
};

/* ------------------------------------------------------------------------ cube folding box */

/**
 * How deep the round flaps on the cube box's lid can be: they swing in about the lid's crease, so no
 * point of theirs may be further from it than the front is (Pacdora's just touch it). `cut` is the
 * corner cut off them.
 */
function cubeEarLimit(params: BoxParams, cut: number): number {
    const { W, t } = dims(params);
    const from = 2 + t + cut;
    const b = W - t - from;
    const most = (reach: number) => {
        // The oval is at (from + b cos a, reach sin a) from the crease.
        const k = reach * reach - b * b;
        const cos = k > 0 ? Math.min(1, (from * b) / k) : 1;
        return Math.hypot(from + b * cos, reach * Math.sqrt(1 - cos * cos));
    };
    let [low, high] = [0, 2 * W];
    for (let i = 0; i < 40; i++) {
        const reach = (low + high) / 2;
        if (most(reach) <= W * 1.0015) low = reach;
        else high = reach;
    }
    return low;
}

/** Pacdora 101612 (100.6 × 100.6 × 91.6 mm, 0.5 mm board); groups, order and codes are its own. */
const cube: FlapSpec = {
    groups: () => [
        {
            key: 'flapMain',
            label: 'Inner closure flaps',
            size: 'flapMain',
            more: [size('WX', 'innerGap', 'Side gap'), size('WS', 'innerFoot', 'Foot height'), size('WT', 'closureAngle', 'Side angle'), size('WR', 'innerRadius', 'Corner radius')],
        },
        { key: 'closure', label: 'Outer closure flaps', size: 'closure', more: [size('WR1', 'outerRadius', 'Corner radius')] },
        {
            key: 'flapSide',
            label: 'Dust flap',
            size: 'flapSide',
            more: [size('AS', 'dustFoot', 'Foot height'), size('AX', 'dustGap', 'Side gap'), size('ATT', 'dustAngle', 'Side angle'), size('WRR', 'dustRadius', 'Corner radius')],
        },
        PACDORA_GLUE,
        { key: 'wing', label: 'Lid side flaps', size: 'wing', more: [size('L2', 'innerChamfer', 'Corner cut')] },
        { key: 'tuck', label: 'Inner side panels', size: 'tuck', more: [size('FR', 'tuckRadius', 'Corner radius')] },
        {
            key: 'lidTab',
            label: 'Locking tabs and slots',
            size: 'lidTab',
            more: [
                size('SL1', 'tongueRise', 'Shoulder height'),
                size('SW1', 'lidTabWidth', 'Width at the crease'),
                size('SW2', 'tongueShoulder', 'Width at the shoulder'),
                size('SW3', 'tongueTip', 'Width at the tip'),
                size('SW4', 'slotLength', 'Slot length'),
                size('OF3', 'slitLength', 'End cut length'),
                size('SA', 'slotHeight', 'Slot height'),
                size('SR', 'lidTabRadius', 'Tip radius'),
                size('SR1', 'tongueRadius', 'Shoulder radius'),
            ],
        },
        { key: 'thumbRadius', label: 'Thumb cut', size: 'thumbRadius', more: [size('Y', 'thumbDepth', 'Depth')] },
        only('foldOffset', 'Layer height offset'),
        only('secondOffset', 'Second layer height offset'),
        only('cornerRadius', 'Corner radius'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        // The bottom's creases: the back's under the front's, the dust flaps' under both.
        const offset = take('foldOffset', t, t, Math.max(2 * t, Math.min(3, D * 0.04)));
        take('secondOffset', 2 * t, offset + t, Math.max(4 * t, Math.min(6, D * 0.08)));
        const relief = take('cornerRadius', t, t, 2 * t);
        const glue = take('glue', Math.min(16, W * 0.16), Math.min(6, W * 0.1), Math.min(40, W * 0.45));
        take('glueAngle', 15, 0, endAngle(glue, D));
        // The tongue slides down behind the front; the thumb cut shows its middle.
        const width = take('lidTabWidth', Math.min(25, L * 0.25), Math.min(10, L * 0.2), L * 0.6);
        const tongue = take('lidTab', Math.min(13, W * 0.13, D * 0.3), 5, Math.max(5, Math.min(25, D * 0.4, W * 0.3)));
        const rise = take('tongueRise', 1.5, 1.1, Math.max(1.5, Math.min(3, tongue * 0.3)));
        const shoulder = take('tongueShoulder', width + 2.5, width + 0.5, width + 4);
        const tip = take('tongueTip', width - 3, width * 0.65, width);
        take('lidTabRadius', Math.min(4, tongue * 0.31, width * 0.16), 0.5, Math.min((tongue - rise) * 0.6, tip * 0.38));
        take('tongueRadius', Math.min(1, rise * 0.7), 0.2, Math.min(rise * 0.9, 2));
        const slot = take('slotLength', width + 1.5, width + 0.6, Math.max(width + 1.5, shoulder + 2));
        take('slotHeight', 2 * t, 1.5 * t, Math.max(3 * t, 2));
        take('slitLength', t, 0, Math.max(t, 3));
        const thumb = take('thumbRadius', Math.min(8, width * 0.32, D * 0.2), Math.min(3, width * 0.2), Math.min(slot / 2, D * 0.4));
        take('thumbDepth', thumb, Math.min(3, thumb), Math.max(thumb, D * 0.35));
        const tuck = take('tuck', Math.min(20, W * 0.2), Math.min(8, W * 0.1), W * 0.45);
        take('tuckRadius', tuck / 2, 0.5, Math.min(tuck * 0.8, L * 0.2));
        // The round flaps stand along the side walls, down to the bottom.
        const cut = Math.min(20, W * 0.2, D * 0.4);
        const deepest = Math.min(D - t, cubeEarLimit(params, cut));
        const ear = take('wing', deepest, Math.min(15, deepest * 0.5), deepest);
        take('innerChamfer', Math.min(cut, ear * 0.45), 0.5, Math.min(cut, ear * 0.45));
        const outer = take('closure', W - 1.2 * t, W * 0.55, W - 1.2 * t);
        const corner = (key: FlapKey, flap: number, across: number) => take(key, Math.min(3, L * (33 / 100.6) * 0.2), 0.5, Math.max(0.5, Math.min(20, (flap - 6) * 0.45, across * 0.2)));
        corner('outerRadius', outer, L);
        const inner = take('flapMain', W - Math.min(3.6, W * 0.036) - 2 * t, W * 0.3, W - Math.min(3.6, W * 0.036) - 2 * t);
        take('innerGap', 2 * t, Math.max(relief, 1.5 * t), Math.max(2 * t, Math.min(6, L * 0.06)));
        take('innerFoot', 3, Math.min(3, relief + t), 8);
        take('closureAngle', 3, 0, Math.min(15, atan((L * 0.2) / inner)));
        corner('innerRadius', inner, L);
        const dust = take('flapSide', L * (33 / 100.6), Math.min(10, L * 0.15), L / 2 - 0.5);
        const foot = take('dustFoot', 3 + t, Math.min(3 + t, 2 * relief + t), Math.max(3 + t, dust * 0.3));
        take('dustGap', 1 + 2 * t, Math.min(1 + 2 * t, relief + t), Math.max(1 + 2 * t, Math.min(10, W * 0.1)));
        take('dustAngle', 0, 0, Math.min(20, atan((W * 0.2) / dust)));
        take('dustRadius', Math.min(3, dust * 0.2), 0.5, Math.max(0.5, Math.min(20, (dust - foot) * 0.45, W * 0.2)));
        take('bleed', 3, 0, 15);
    },
};

/** Pacdora 112047 (70 × 50 × 60 mm); everything but the rounds and the cord holes is a share of the box. */
const cordGable: FlapSpec = {
    groups: () => [
        GLUE,
        {
            key: 'snapLock',
            label: 'Snap lock bottom',
            size: 'notchWidth',
            more: [
                { key: 'notchDepth', label: 'Notch depth' },
                { key: 'sideTab', label: 'Side tab length' },
                { key: 'tabAngle', label: 'Side tab angle' },
                { key: 'sideTabRadius', label: 'Side tab radius' },
                { key: 'tongueRadius', label: 'Notch & tongue radius' },
                { key: 'lockGap', label: 'Flap gap' },
            ],
        },
        // Pacdora calls these D1 and D2.
        {
            key: 'roof',
            label: 'Roof slope',
            size: 'roof',
            more: [
                { key: 'ridge', label: 'Cord band height' },
                { key: 'gableHeight', label: 'Gable end height' },
            ],
        },
        // RR and SX.
        { key: 'cord', label: 'Cord holes', size: 'cordSpacing', more: [{ key: 'cordRadius', label: 'Hole radius' }] },
        only('roofGlue', 'Gable wing width'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const board = boardGap(t);
        const profile = roof112047Stock(params);
        const glue = take('glue', clamp(W * 0.26, 8, 20), 6, Math.min(40, W * 0.45));
        take('glueAngle', Math.min(15, atan(D / 4 / glue)), 0, endAngle(glue, D - 1.5 * board));

        // The slopes meet over the middle, so each is longer than half the width.
        const roof = take('roof', W * 0.8, W * 0.62, W * 1.4);
        const band = take('ridge', clamp(W * 0.27, 10, 30), Math.min(8, W * 0.2), Math.max(40, W * 0.5));
        // The gable ends stop under the slopes, which lie on their wings: two boards, measured upright.
        const under = Math.sqrt(roof * roof - Math.max(0, W / 2 - board) ** 2) - (2 * board * roof) / (W / 2);
        const measuredPeak = profile && profile.scores[0][1] - profile.scores[13][3];
        const peak = take('gableHeight', measuredPeak ?? Math.round(under * 10) / 10, under * 0.6, Math.max(under, measuredPeak ?? 0));
        const widest = (peak * (W / 2)) / Math.hypot(peak, W / 2);
        take('roofGlue', Math.min(W * 0.3, widest * 0.9), Math.min(5, widest * 0.4), widest * 0.95);

        const radius = take('cordRadius', Math.min(2, band * 0.2, L * 0.04), Math.min(1, L * 0.03), Math.min(8, band * 0.35, L * 0.1));
        take('cordSpacing', L * 0.4, 2 * radius + 4, L - 2 * radius - 8);

        const gap = take('lockGap', profile ? (profile.t > 2.5 ? 2 : profile.t > 1.35 ? 1 : .5) : Math.min(board, L * 0.02),
            Math.min(0.3, L * 0.01), Math.min(4, L * 0.04, W * 0.05));
        // The tongue and both side flaps' tabs go through the notch together.
        const notch = take('notchWidth', Math.round(L * 0.34 * 2) / 2, L * 0.25, L * 0.5);
        const depth = take('notchDepth', clamp(W * 0.28, 5, 30), Math.min(5, W * 0.15), W * 0.42);
        const room = notch / 2 - Math.max(0.5, gap);
        const tab = take('sideTab', Math.min(W * 0.2, room), Math.min(3, room * 0.5), room);
        const straight = !!profile && profile.t > 2.5;
        take('tabAngle', straight ? 0 : 15, straight ? 0 : 5, Math.min(35, atan((depth * 0.7) / tab)));
        take('sideTabRadius', Math.min(4, tab * 0.4), 0, Math.min(15, tab * 0.55, W * 0.15));
        take('tongueRadius', Math.min(4, depth * 0.45, notch * 0.4), 0, Math.min(depth * 0.45, notch * 0.44, (L - notch) / 2 * 0.44));
        take('bleed', profile?.bleedMm ?? 5, 0, 15);
    },
};

/* ------------------------------------------------------------------------ flip top gift box */

/**
 * Pacdora 15001103 (304 × 304 × 101 mm, 1.5 mm E-flute); the groups are its own. Also the open square
 * mailer, the same cut in 150 × 150 × 50 mm (15001001): only a few of its flaps scale otherwise. And the
 * box with a rectangular insert (150170, 313 × 202 × 62 mm), which has one more group: Pacdora names and
 * sorts its sizes a little otherwise.
 */
const flipTopGift: FlapSpec = {
    groups: ({ style }) => [
        {
            key: 'cornerFlap',
            label: 'Corner flaps',
            size: 'cornerFlap',
            more: [size('NX', 'gapWidth', 'Gap beside the wall'), size('NY', 'gapHeight', 'Gap at the foot'), { ...size('R', 'gapRadius', 'Gap end radius'), readOnly: true }],
        },
        {
            key: 'lockCount',
            label: 'Locking tabs and slots',
            size: 'lockCount',
            more: [size('SW', 'slot', 'Slot length'), size('SP', 'lockSpacing', 'Spacing'), ...(style === 'flip-top-insert' || style === 'flip-top-gift' ? [size('SW1', 'lockTab', 'Tab length')] : []), size('CR', 'slotRadius', 'Slot corner radius')], 
        },
        { key: 'innerWall', label: 'Inner side panels', size: 'innerWall', more: [size('D2', 'innerBody', 'Width before the tabs'), ...(style === 'flip-top-insert' ? [] : [size('SX', 'innerSetback', 'End setback')])] },
        {
            key: 'lidFlap',
            label: 'Lid side flaps',
            size: 'lidFlap',
            more: [
                size('MT', 'dustAngle', style === 'flip-top-insert' ? 'Side angle' : 'Side angle, front'),
                size('MR', 'dustRadius', 'Corner radius'),
                ...(style === 'flip-top-insert' ? [] : [size('MT1', 'backAngle', 'Side angle, back')]),
                size('R1', 'rootRadius', 'Radius at the crease'),
                size('R2', 'stepRadius', 'Lid corner radius'),
                ...(style === 'flip-top-insert' ? [size('R5', 'linerRadius', 'Liner flap corner radius')] : []),
            ],
        },
        { key: 'wing', label: 'Front flap side flaps', size: 'wing', more: [size('TRR', 'wingRadius', 'Corner radius')] },
        ...(style === 'flip-top-insert'
            ? [
                  {
                      key: 'liner',
                      label: 'Liner',
                      size: 'linerStrip' as const,
                      more: [
                          size('DT', 'linerAngle', 'Side flap angle'),
                          size('DT1', 'linerEndAngle', 'End flap angle'),
                          size('W2', 'linerHeight', 'Opening width'),
                          size('L1', 'linerLength', 'Opening length'),
                          size('D3', 'linerWall', 'Opening depth'),
                          size('L3', 'linerStripLength', 'End strip length'),
                          size('R3', 'linerThumb', 'Thumb cut radius'),
                          size('R4', 'linerThumbDepth', 'Thumb cut depth'),
                      ],
                  },
              ]
            : []),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const gift = gift15001103Row(params);
        const measuredSquare = squareStock(params)?.details;
        const measuredInsert = flipInsert150170Details(params);
        const m = measuredSquare ?? measuredInsert ?? gift?.details;
        const square = params.style === 'square-mailer';
        const insert = params.style === 'flip-top-insert';
        const giftBox = params.style === 'flip-top-gift';
        const whole = (v: number) => Math.round(v);
        // The back and front corner flaps lie along the same side wall, end to end.
        // 15001103 (2026-12-31): N is 0.4W (10 at W20, 122 at W304, 200 at
        // W500) capped at 2D (202 at W600/W912, D101); other boxes unchanged.
        const giftRound = (v: number) => Number.isInteger(W) ? Math.round(v) : v;
        take('cornerFlap', giftBox ? Math.min(2 * D, giftRound(Math.max(10, W * 0.4))) : Math.min(whole(W * 0.4), (W - 10) / 2), Math.min(12, W * 0.2), giftBox ? Math.max(2 * D, (W - 6) / 2) : (W - 6) / 2);
        const gap = clamp(2 * t, 1.5, 5);
        take('gapWidth', gap, gap * 0.8, gap * 1.3);
        const foot = take('gapHeight', gap, gap * 0.6, Math.max(gap * 1.5, Math.min(12, D * 0.12)));
        take('gapRadius', foot / 2, foot / 2, foot / 2);
        const least = Math.min(10, W * 0.12);
        // 15001103 locking count K by width (2026-12-31): K1 at W20/50/100,
        // K2 at W200/234.5/304, K3 at W500/912 (L304), K4 at 800x600x300.
        // Tier boundaries and the length cap are fitted, not probed.
        const giftCount = Math.max(1, Math.min(W < 150 ? 1 : W < 400 ? 2 : W < 550 ? 3 : 4, Math.max(2, Math.floor(L / 100)))); // K2 at 123.4x234.5 too (2026-12-31)
        const count = take('lockCount', giftBox ? giftCount : 2, 1, giftBox ? 4 : Math.max(2, Math.min(4, Math.floor((W - 12) / (least + 8)))));
        const longest = Math.min(W * 0.35, (W - 24) / 2, (W - 12 - (count - 1) * 4) / count);
        // 15001103 slot SW: 0.4W at K1 (8/20/40), else W/(2K+1) (40 at
        // W200, 61 at W304, 71 at W500, 130 at W912); spacing SP is
        // W/(K+0.5) (80/122/142/260) and tab SW1 is SW-1, all read
        // 2026-12-31. Other boxes keep their own slot rule.
        const giftSlot = giftRound(count <= 1 ? W * 0.4 : W / (2 * count + 1));
        const slot = take('slot', giftBox ? giftSlot : Math.max(Math.min(whole(W * 0.2), (W - 24) / 2), W * 0.12), giftBox ? Math.min(least, giftSlot) : Math.min(least, longest), giftBox ? Math.max(longest, giftSlot) : longest);
        const widest = (W - slot - 12) / Math.max(1, count - 1);
        take('lockSpacing', giftBox ? 2 * slot : clamp(insert ? 2 * slot : whole(W * 0.4), slot + 4, Math.max(slot + 4, W - slot - 12)), giftBox ? slot : slot + 4, giftBox ? Math.max(widest, 2 * slot) : widest); 
        if (insert || giftBox) take('lockTab', slot - 1, slot * 0.6, slot - 0.5);
        const round = clamp((10 / 3) * t, 2.5, 20) / 2;
        // 15001103: paper slots are open slits (radius 0); corrugated slot
        // radius is half the rim. Its inner body is D - 1.5 * half(t) and the
        // whole inner wall steps past D as in flipTopGiftSizes, at any size.
        const tr = Math.round(t * 100) / 100;
        const halfT = Math.round(2 * tr + 1e-6) / 2;
        const giftSlotR = tr <= 0.8 ? 0 : flipCoverRim(t) / 2;
        take('slotRadius', m?.slotRadius ?? (giftBox ? giftSlotR : round), Math.min(0.5, m?.slotRadius ?? (giftBox ? giftSlotR : round)), Math.max(m?.slotRadius ?? 0, giftBox ? giftSlotR : round));
        // The inner wall stands on the base with its tabs through the slots: not longer, nor so short that they come out.
        const tab = clamp(2.5 * t, 2, 5.5);
        const inner = m?.innerBody ?? (giftBox ? D - 1.5 * halfT : D - 1.5 * t);
        const body = take('innerBody', inner, inner - Math.min(3, tab * 0.6), inner + 0.1);
        const giftInnerWall = D + (tr <= 0.8 ? (t < 0.25 ? 1.5 : t < 0.4 ? 0.75 : t < 0.65 ? 1.25 : 1) : t > 1.5 ? 2 : 1.5);
        take('innerWall', m?.innerWall ?? (giftBox ? giftInnerWall : inner + tab), body + 1.5, Math.max(measuredSquare?.innerWall ?? measuredInsert?.innerWall ?? 0, body + tab + 0.5, giftBox ? giftInnerWall : 0));
        const setback = m?.innerSetback ?? clamp(t, 0.8, 3);
        take('innerSetback', setback, setback * 0.5, setback * 3);
        const reach = m?.lidFlap ?? Math.min(D - t, (L - (20 / 3) * t) * 0.38);
        const flap = take('lidFlap', reach, Math.min(15, reach * 0.4), reach);
        const free = W * 0.6;
        const lean = Math.min(20, atan((free * 0.5) / flap));
        const steepest = Math.min(35, atan((free * 0.6) / flap));
        const angle = take('dustAngle', lean, 5, steepest);
        // The lid with an insert under it has one angle for both ends.
        const back = insert ? take('backAngle', angle, angle, angle) : take('backAngle', lean - 1, Math.min(4, lean - 1), steepest);
        const edge = W - 2 * flap * Math.tan(Math.max(angle, back) * DEG);
        take('dustRadius', measuredSquare?.dustRadius ?? measuredInsert?.dustRadius ?? Math.min(15, flap * (square ? 0.31 : 0.25), edge * 0.25), 0, Math.min(50, flap * 0.5, edge * 0.4));
        const root = m?.rootRadius ?? clamp(t, 0.5, insert ? 5 : 3);
        take('rootRadius', root, Math.min(0.3, root), Math.min(root * 3, flap * 0.15));
        const step = m?.stepRadius ?? clamp((2 / 3) * t, 0.5, 2);
        take('stepRadius', step, Math.min(0.3, step), step + 0.5);
        const wing = take('wing', m?.wing ?? Math.min(whole(square || insert ? Math.max(D * 0.9 - 4, D * 0.6) : D * 0.86), (W - 10) * 0.4), Math.min(12, D * 0.3), (W - 10) * 0.45);
        take('wingRadius', m?.wingRadius ?? Math.min(whole(square ? D * 0.22 : wing * 0.25), Math.min(wing, D) * 0.4), 0, Math.min(wing, D) * 0.42);
        if (insert) solveLiner(params, take);
        // 15001103 carries a 5 mm bleed on paper and corrugated alike (all 24 measured stocks).
        take('bleed', gift?.bleedMm ?? 5, 0, 15);
    },
};

/** Its W2, L1 and L3 follow the insert, and its D3 the box's height; the two doors leave room for the thumb cuts between them. */
function solveLiner(params: BoxParams, take: TakeFlap) {
    const m = flipInsert150170Details(params);
    const { W, t } = dims(params);
    const { length, height, deep } = linerPanel(params);
    // The far ends of the side flaps swing in just past the back wall: on a deep box they are cut back further.
    const past = atan(Math.max(0, height - Math.sqrt(Math.max(0, (W - 2 * t) ** 2 - deep ** 2))) / deep);
    const steepest = (crease: number) => Math.min(35, atan((crease * 0.32) / deep));
    const angle = take('linerAngle', Math.max(15, past), past, Math.max(past, steepest(height)));
    const end = take('linerEndAngle', Math.min(15, steepest(length)), Math.min(5, steepest(length)), steepest(length));
    const edge = Math.min(height - 2 * deep * Math.tan(angle * DEG), length - 2 * deep * Math.tan(end * DEG));
    const most = Math.min(deep * 0.6, edge * 0.45);
    take('linerRadius', m?.linerRadius ?? Math.min(12, most), 0, most);

    const radius = Math.min(10, length * 0.05, height * 0.06);
    const thumb = take('linerThumb', radius, Math.min(4, radius), Math.min(15, length * 0.08));
    const floor = deep - t;
    const strip = clamp(2 * (Math.min(floor, length * 0.42 - thumb - 4) + thumb + 4), length * 0.6, length * 0.84);
    const opening = take('linerLength', m?.linerLength ?? Math.max(length * 0.8, strip + length * 0.08), length * 0.5, length * 0.92);
    const ends = take('linerStripLength', m?.linerStripLength ?? Math.min(strip, opening - 4), Math.min(opening - 4, Math.max(2 * thumb + 20, length * 0.4)), opening - 4);
    const deepest = Math.min(floor + t / 2, ends / 2 - thumb - 1);
    take('linerWall', m?.linerWall ?? Math.min(floor, deepest), Math.min(8, deepest), deepest);
    const whole = Math.round(height * 0.75);
    const wide = take('linerHeight', m?.linerHeight ?? whole * 0.8, Math.min(20, height * 0.3), height * 0.74);
    const depth = take('linerThumbDepth', radius, Math.min(4, radius), Math.max(radius, Math.min(15, (height - wide) / 2 - Math.min(whole * 0.1, (height - wide) * 0.3) - 4)));
    const room = (height - wide) / 2 - depth - 3;
    take('linerStrip', m?.linerStrip ?? Math.min(whole * 0.1, room), Math.min(3, room), room);
}

/* ---------------------------------------------------------------------- hexagon box with lid */

const hexLidBase: FlapSpec = {
    groups: () => [
        { key: 'tab', label: 'Base fold-in flaps', size: 'tab', more: [{ key: 'tabAngle', label: 'End angle (lid too)' }] },
        only('innerWall', 'Base inner walls'),
        only('cornerFlap', 'Base corner flaps'),
        only('lidDepth', 'Lid height'),
        only('lidInnerWall', 'Lid inner walls'),
        only('lidCornerFlap', 'Lid corner flaps'),
        only('lidTab', 'Lid fold-in flaps'),
        only('innerRelief', 'Inner wall relief'),
        only('foldOffset', 'Fold line offset'),
        only('partGap', 'Space between lid & base'),
        BLEED,
    ],
    solve(params, take) {
        const { L, D, t } = dims(params);
        const reference = hex161080Profile(params);
        const lidSide = L + (reference?.growth ?? hexLidGrowth(t));
        // 5 mm less than the base shows at the foot of the box; a shallow one shows less.
        const lidHeight = take('lidDepth', D - Math.min(5, D * (reference ? 0.2 : 0.12)), Math.max(10, D * 0.2), D);
        const offset = take('foldOffset', Math.min(t, L * 0.05), 0, Math.min(3, L * 0.08));
        // The flaps of neighbouring inner walls meet on the base at 30°: steeper ones leave a gap.
        const reach = Math.min(L * 0.5, (L - 2 * offset) * 0.35);
        const angle = take('tabAngle', 30, 30, Math.min(60, atan((L - 2 * offset - 8) / 2 / Math.min(12, reach))));
        const longest = Math.min(reach, (L - 2 * offset - 6) / 2 / Math.tan(angle * DEG));
        // Read on the catalogue's box at sides of 61.6, 100, 150 and 300 mm.
        const fold = reference ? Math.max(12, 6 + 0.08 * L) : 12;
        take('tab', Math.min(fold, longest), Math.min(5, longest * 0.4), longest);
        take('lidTab', Math.min(fold, longest), Math.min(5, longest * 0.4), longest);
        let shortest = Infinity;
        const tray = (inner: FlapKey, corner: FlapKey, side: number, height: number) => {
            const wall = height - t;
            take(inner, wall, Math.max(6, wall * 0.4), wall);
            shortest = Math.min(shortest, Math.max(6, wall * 0.4));
            // Two flaps share a wall, and each is cut along the next wall's edge, so a low wall has short ones.
            const most = Math.min(side * 0.48, height * 0.85);
            take(corner, Math.min(Math.round(side * 0.42), most), Math.min(6, most * 0.5), most);
        };
        tray('innerWall', 'cornerFlap', L, D);
        tray('lidInnerWall', 'lidCornerFlap', lidSide, lidHeight);
        take('innerRelief', reference?.relief ?? Math.min(2, shortest * 0.3), Math.min(0.5, shortest * 0.1), Math.min(10, shortest * 0.6));
        take('partGap', 20, 10, 100);
        take('bleed', reference?.bleed ?? 5, 0, 5);
    },
};

/* ---------------------------------------------------------------- box with lid, auto lock bottom */

/** Pacdora 161130 (80.6 × 80.6 × 160.8 mm): its groups, names and codes, in its order. */
const autoLockLid: FlapSpec = {
    groups: () => [
        { key: 'glue', label: 'Side panel glue flaps', size: 'glue', more: [size('GT', 'glueAngle', 'End angle')] },
        {
            key: 'autoLock',
            label: 'Auto-lock bottom',
            size: 'autoHook',
            more: [
                size('BT', 'autoAngle', 'Hook side angle'), size('BY1', 'autoStep', 'Hook step'), size('BR1', 'autoRadius', 'Hook radius'),
                size('BX1', 'autoTabGap', 'Glue tab side gap'), size('BX2', 'autoGiftDiagonal', 'Diagonal fold setback'), size('BT2', 'autoSideAngle', 'Side flap angle'),
                size('BR', 'autoRelief', 'Corner relief radius'), size('RY', 'autoGap', 'Corner relief offset'), size('R', 'wallRadius', 'Rim slit radius'),
            ],
        },
        {
            key: 'lidCorner',
            label: 'Lid corner flaps',
            size: 'lidCornerFlap',
            more: [size('NX', 'notchWidth', 'Notch width'), size('NY', 'notchDepth', 'Notch depth'), size('R1', 'tabRadius', 'Notch radius')],
        },
        { key: 'lidTab', label: 'Lid fold-in tuck flap', size: 'lidTab', more: [size('CT', 'tabAngle', 'End angle')] },
        only('innerWall', 'Body rim fold length'),
        only('lidEndFlap', 'Lid end flap length'),
        only('lidDepth', 'Lid height'),
        only('foldOffset', 'Fold offset'),
        only('partGap', 'Part spacing'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const board = t > 1 ? Math.round(t) : t;
        const least = Math.min(L, W);
        const glue = take('glue', glueStep(L + W), 5, Math.max(glueStep(L + W), Math.min(40, W * 0.6)));
        take('glueAngle', 15, 0, endAngle(glue, D));

        const half = W / 2;
        const hook = take('autoHook', Math.floor(W * 0.6 + 1e-6) / 2, W * 0.15, W * 0.36);
        take('autoAngle', 5, 0, 12);
        const corner = Math.min(4, Math.floor(hook / 3));
        take('autoStep', corner, 1, Math.max(1, hook * 0.4));
        const radius = take('autoRadius', corner, 0.5, Math.max(1, hook * 0.4));
        const inset = take('autoTabGap', insetStep(W), 0.5, Math.max(insetStep(W), Math.min(6, W * 0.07)));
        take('autoGiftDiagonal', diagonalStep(W), Math.max(2 * inset, 3), Math.max(2 * inset + 1, diagonalStep(W), Math.min(16, (half - radius) * 0.5)));
        take('autoSideAngle', 20, 0, Math.min(35, atan((W * 0.3) / half)));
        const relief = take('autoRelief', 0.5, 0.2, 1.5);
        take('autoGap', 0.3, 0, relief * 0.9);

        const lidHeight = take('lidDepth', Math.min(Math.max(10, D / 4), W + 5), Math.min(10, D * 0.3), Math.max(12, D - 1));
        const rim = take('innerWall', Math.max(5, D / 10), 3, Math.max(5, Math.min(D * 0.45, half)));
        take('wallRadius', Math.min(1 + board, rim * 0.5), 0.5, Math.max(0.5, Math.min(5, rim * 0.5, least * 0.1)));

        // As on Pacdora the corner flaps go by the length alone: on a long, low lid they run on past the end flaps.
        const room = Math.min(D - 3, Math.round(L * 0.4));
        take('lidCornerFlap', room, Math.min(6, room * 0.5), room);
        const nx = take('notchWidth', Math.min(2 + board, lidHeight * 0.25), 2 * board, Math.max(2 * board + 0.5, lidHeight * 0.25));
        const ny = take('notchDepth', Math.min(2 + board, lidHeight * 0.25), 2 * board, Math.max(2 * board + 0.5, Math.min(room * 0.45, lidHeight * 0.25)));
        const offset = take('foldOffset', board, 0.1, Math.min(3, lidHeight * 0.1));
        take('tabRadius', Math.min(board, offset), 0.1, Math.max(0.1, Math.min(offset, nx / 2, ny / 2)));
        const tab = take('lidTab', L < 135 ? 10 : 15, 3, Math.max(L < 135 ? 10 : 15, Math.min(25, least * 0.35)));
        take('tabAngle', 15, 0, Math.min(45, atan((L * 0.3) / tab)));
        const end = Math.min((W + 5) * 0.48, 2 * lidHeight);
        take('lidEndFlap', Math.min(Math.round((W + 5) * 0.4), Math.floor(2 * lidHeight)), Math.min(6, end * 0.4), end);
        take('partGap', 20, 10, 100);
        take('bleed', bleedFor(params, t), 0, 5);
    },
};

/* ---------------------------------------------------------------------------- gift box with window */

/**
 * Pacdora 112046 (180 × 100 × 210 mm): its groups, names and codes, in its order. S1 is 0 on every board and
 * Pacdora draws nothing for it; K2 is what K1 and K3 leave. Both are shown, not set.
 */
const giftWindow: FlapSpec = {
    groups: (params) => [
        { key: 'glue', label: 'Glue flap', size: 'glue', more: [size('GT', 'glueAngle', 'End angle'), size('G1', 'roofGlue', 'Gable glue flap')] },
        {
            key: 'lock',
            label: 'Snap-lock bottom',
            size: 'lock',
            more: [
                { ...size('S1', 'lockOffset', 'Offset'), readOnly: true },
                size('K3', 'autoHook', 'Hook height'), size('MT', 'autoAngle', 'Hook angle'), size('MR', 'lockRadius', 'Corner radius'),
                size('BR', 'autoRelief', 'Corner relief radius'), size('RY', 'autoGap', 'Corner relief offset'), size('M', 'slotWidth', 'Slot width'),
                ...(giftWindowProfile(params).wide ? [size('M2', 'lockLength', 'Hook reach'), { ...size('K2', 'flapSide', 'Depth to the hook'), readOnly: true }] : []),
            ],
        },
        {
            key: 'gable',
            label: 'Gable top',
            size: 'gableHeight',
            more: [size('SD', 'notchDepth', 'Drop of the other walls'), size('D3', 'roof', 'Rounded part of the lid'), size('D2', 'closure', 'Straight part of the lid')],
        },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const { delta, mt, br, ry, wide } = giftWindowProfile(params);
        const half = W / 2;
        const glue = take('glue', glueStep(L + W), Math.min(5, W * 0.1), Math.max(glueStep(L + W), Math.min(40, W * 0.45, D * 0.6)));
        take('glueAngle', 15, 0, endAngle(glue, D));
        take('roofGlue', glueStep(L + W), Math.min(5, W * 0.1), Math.max(glueStep(L + W), Math.min(40, W * 0.45)));

        const lock = take('lock', snapNotch(W), Math.min(6, W * 0.1), W * 0.45);
        take('lockOffset', 0, 0, 0);
        const radius = take('lockRadius', snapRadius(lock), 0.5, Math.max(snapRadius(lock), Math.min(lock * 0.48, W * 0.12, L * 0.12)));
        const slot = L - 2 * snapShoulder(L, W);
        // The side flaps lock beside the slot: as deep as its shoulder is wide, and their hook below that.
        const beside = snapShoulder(L, W) + 0.5 - delta;
        take('autoHook', Math.min(half + lock - beside, Math.round(slot * 0.4)), radius + 0.5, lock + half * 0.6);
        take('autoAngle', mt, 0, 30);
        const relief = take('autoRelief', br, 0.2, Math.min(4, W * 0.08));
        take('autoGap', ry, 0, relief * 0.9);
        take('slotWidth', slot, L * 0.15, L - 2 * radius - 2 * relief - 2);
        take('lockLength', half + (wide ? br : 0), half * 0.6, W - relief - 2 * radius - 1);
        take('flapSide', beside, beside, beside);

        const rise = Math.min(300, Math.round(D * 0.75));
        const gable = take('gableHeight', rise, Math.min(half * 1.1, D * 0.75), Math.max(W * 3, D));
        take('notchDepth', 2 * t, 0, Math.min(20, gable - half * 1.05));
        take('roof', Math.min(gable / 2, L / 2), Math.min(5, L * 0.1), Math.max(W * 2, gable));
        take('closure', rise - Math.min(rise / 2, L / 2), 1, Math.max(W * 2, gable));
        take('bleed', giftWindowFlute(params) ? 5 : 3, 0, 10);
    },
};

/* ------------------------------------------------ four-sided corner flip top (151240) */

const fourSidedCornerFlipTop: FlapSpec = {
    groups: () => [
        { key: 'cornerFlap', label: 'Corner flap', size: 'cornerFlap', more: [
            size('C', 'shoulder', 'Step at the wall end'), size('C2', 'relief', 'Corner nick')] },
        { key: 'lidFlap', label: 'Lid side wing and front tuck', size: 'lidFlap', more: [
            size('A', 'dust', 'Wing tip length'), size('F2', 'innerWall', 'Locking strip'), size('SX', 'innerSetback', 'Strip end setback')] },
        { key: 'lockCount', label: 'Lock tabs and slots', size: 'lockCount', more: [
            size('SW1', 'lidTabWidth', 'Tab length'), size('SP', 'lockSpacing', 'Slot spacing')] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const own = fourSided151240Specs(L, W, D, t), set = params.flapSizes ?? {}, mm = params.unit === 'in' ? 25.4 : 1;
        // Older designs saved the corner reach alone (its step was 6 mm less) and the tuck as its panel, a board deeper than F.
        const c1 = Number(set.cornerFlap), tuck = Number(set.tuck);
        const [c, cMin, cMax] = own.C;
        const step = take('shoulder', c1 && set.shoulder === undefined ? c1 * mm - 6 : c, cMin, cMax);
        take('cornerFlap', ...own.C1(step));
        take('relief', ...own.C2);
        const [f, fMin, fMax] = own.F;
        const wing = take('lidFlap', tuck && set.lidFlap === undefined ? tuck * mm - Math.min(0.8, t) : f, fMin, fMax);
        take('dust', ...own.A(wing));
        take('innerWall', ...own.F2(wing));
        take('innerSetback', ...own.SX);
        const count = Math.round(take('lockCount', ...own.K));
        const slot = own.SW(count);
        take('lidTabWidth', slot - 1, slot - 2, slot);
        take('lockSpacing', ...own.SP(count, slot));
        // Paper custom runs to 0.8 mm and still bleeds 3; only corrugated bleeds 5.
        take('bleed', (params.measuredEditorStock ? params.measuredEditorStock.startsWith('corrugated-') : t >= 0.8) ? 5 : 3, 0, 10);
    },
};
/* ---------------------------------------------------------------------- open gift box (36011001) */

const openGift36011001: FlapSpec = {
    groups: () => [
        only('giftTurnIn', 'Tray turn-in'),
        only('giftEar', 'Tray ears'),
        only('glue', 'Glue flap'),
        only('giftFlap', 'Cover flap'),
        only('giftMagnet', 'Magnet hole radius'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t: caliper } = dims(params);
        const t = params.rigid?.boardThickness === undefined ? caliper : params.rigid.boardThickness * (params.unit === 'in' ? 25.4 : 1);
        // Pacdora lists no Details for this box: these are its drawings' own sizes (knife-36011001.json), the limits ours.
        const own = openGiftSizes(L, W, D, t);
        take('giftTurnIn', own.glue + own.groove, 5, Math.max(own.glue + own.groove, D * 0.8));
        take('giftEar', own.ear, 5, Math.max(own.ear, D * 0.8));
        take('glue', own.glue, 5, 40);
        take('giftFlap', own.straight, 5, Math.max(own.straight, D));
        take('giftMagnet', 7.5, 1, 15);
        take('bleed', 3, 0, 10);
    },
};

/* ------------------------------------------------- luxury jewelry gift box (36208001) */

const halfCenterOpen36208001: FlapSpec = {
    groups: () => [
        only('giftTurnIn', 'Turn-in'),
        only('giftEar', 'Corner ear'),
        only('glue', 'Connection flap'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        // Turn-ins, corner ears and connection flaps alike, as on the telescope boxes: 15, 20 on a long box, at most
        // half the depth or the width (knife data 2026-12-30). Pacdora shows no Details here: the limits are ours.
        const own = telescopeTurnIn(L, W, D);
        take('giftTurnIn', own, Math.min(5, own), Math.max(10, D * 0.8));
        take('giftEar', own, Math.min(5, own), Math.max(10, D * 0.8));
        take('glue', own, Math.min(5, own), 40);
        take('bleed', 3, 0, 10);
    },
};

/* ---------------------------------------------------------------------- flower lid box (163020) */

const flowerLidBase: FlapSpec = {
    groups: () => [
        only('petalDepth', 'Flower petal depth'),
        only('petalRadius', 'Petal lobe radius'),
        only('cornerFlap', 'Base corner flaps'),
        only('partGap', 'Space between lid & base'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        // The petal reaches the full depth, its lobes are quarter-width semicircles; the base's
        // corner flaps follow the floor (Pacdora has no Details on this box).
        take('petalDepth', D, Math.max(10, D * 0.4), D * 1.5);
        take('petalRadius', Math.min(L, W) / 4, 2, Math.min(L, W) / 4);
        take('cornerFlap', flowerBase163020(L, W, D, t).wing - 0.5, 5, Math.max(10, D * 0.8, flowerBase163020(L, W, D, t).wing));
        take('partGap', 20, 10, 100);
        take('bleed', 3, 0, 10);
    },
};

/* ------------------------------------------------- box with lid, body lotion (36601009, rigid) */

const lotionLid36601009: FlapSpec = {
    groups: () => [only('innerWall', 'Wrap turn-in'), BLEED],
    solve(params, take) {
        // Pacdora's turn-in goes by the size (15 mm at the default); 3 mm bleed on the wrap sheets.
        const { L, W, D } = dims(params);
        const own = ownTelescopeTurnIn(params.rigid?.turnIn === undefined ? undefined : params.rigid.turnIn * (params.unit === 'in' ? 25.4 : 1));
        take('innerWall', own ?? telescopeTurnIn(L, W, D), 5, 40);
        take('bleed', 3, 0, 10);
    },
};

/* ---------------------------------------------------------------------- square box with lid (188260) */

// From the Pacdora DXFs at 120 x 120 x 161: 16 mm divider glue flaps, lid tuck
// 14.25 mm on white-350g t=0.5 and 14 mm on corrugated t>=1 (the tuck crease
// stays 15 mm from the tip; the step grows), 60 mm base dust flaps (the lid
// pair is drawn 3.316 mm shorter), bleed 3 mm paper / 5 mm corrugated.
// Bounds are local; Pacdora's flap min/max are unverified.
const squareLidBase: FlapSpec = {
    groups: () => [
        only('glue', 'Glue flap'),
        only('tuck', 'Tuck flap'),
        only('dust', 'Dust flap'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        // Pacdora lists no Details for 188260. These are its drawings' own sizes, read 2026-12-30 at 20 to 360 mm
        // (knife-188260.json); they step with the box like 10001001's. The limits are ours.
        const own = squareLidFlaps(L, W, D);
        const drawn = Math.min(t, squareLidTop(L, W, D));
        const glueMax = Math.max(1, W / 2 - squareLidRightDed(drawn) - 1);
        const glue = Math.min(glueMax, glueStep(L + W / 2));
        take('glue', glue, Math.min(8, glue), Math.max(glue, Math.min(50, glueMax)));
        const tuck = own.tip - squareLidBoard(drawn).drop; // up to the lid's shoulders
        take('tuck', tuck, Math.min(8, tuck), Math.max(tuck, 40));
        take('dust', own.dust, Math.min(15, own.dust), Math.max(own.dust, 90, W * 0.75));
        // Bleed 3 paper / 5 corrugated, decided by the stock when known:
        // custom white/kraft now run to t=0.8 (live 2026-12-28), so the
        // old t > 0.6 rule gave paper customs the corrugated 5 mm bleed
        // at t=0.7/0.8. Thickness only decides when no stock is recorded
        // (saved designs, the corrugated-custom t=0.8 DXF sheet).
        const stock = params.measuredEditorStock;
        take('bleed', stock ? (stock.startsWith('corrugated-') ? 5 : 3) : t > 0.6 ? 5 : 3, 0, 10);
    },
};

/* ---------------------------------------------------------------------- long sleeve drawer (360210) */

const longSleeveDrawer: FlapSpec = {
    groups: () => [
        only('outerLength', 'Sleeve length'),
        only('tab', 'Turn-in tabs'),
        only('wing', 'Corner wings'),
        only('glue', 'Seam flap'),
        only('partGap', 'Space between sheets'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const own = longTubeFlaps(L, W, D, params.rigid?.boardThickness !== undefined
            ? toMm(params.rigid.boardThickness, params.unit) : toMm(params.thickness, params.unit));
        // DXF at 304 x 84 x 84, t = 2: sleeve board 274 (30 of drawer showing),
        // turn-ins 30, corner wings 20, seam flap 23, bleed 3; other sizes by
        // Pacdora's knife rules (longTube.ts). Bounds are local
        // (Pacdora flap min/max unverified for 360210).
        take('outerLength', longTubeCaseLength(L), Math.min(L * 0.4, longTubeCaseLength(L)), Math.max(L, longTubeCaseLength(L)));
        take('tab', own.glue, 8, Math.max(own.glue, Math.min(W, D) * 0.6));
        take('wing', own.side, 6, Math.max(own.side, Math.min(W, D) * 0.45));
        take('glue', own.turnIn, 8, 40);
        take('partGap', 60, 10, 160);
        take('bleed', 3, 0, 10);
    },
};

/* ---------------------------------------------------------------------- polygonal lid box (181220) */

const polygonalLid181220: FlapSpec = {
    groups: () => [
        only('polygonSides', 'Polygon sides (quantity)'),
        only('lidDepth', 'Lid height'),
        only('lidFlap', 'Lid fold-in flaps'),
        only('dust', 'Base fold-in flaps'),
        { key: 'glue', label: 'Glue flaps', size: 'glue', more: [{ key: 'glueAngle', label: 'Glue flap end angle' }] },
        only('telescopeFit', 'Lid oversize (apothem)'),
        only('partGap', 'Space between lid & base'),
        BLEED,
    ],
    solve(params, take) {
        const { L, D, t } = dims(params);
        // Pacdora 181220's own Details with their limits, read 2026-12-30 (N, D1, L2, A1, A, G, GT, OH).
        // Pacdora stops at 9 sides; a design saved here with more keeps them.
        const asked = Number(params.flapSizes?.polygonSides);
        const sides = Math.max(3, Math.round(take('polygonSides', 5, 3, asked > 9 ? Math.min(12, asked) : 9)));
        const lidMax = Math.max(1, D - t);
        const lidDepth = take('lidDepth', Math.min(lidMax, Math.max(10, Math.floor(D / 5 + 1e-6))), Math.min(10, lidMax), lidMax);
        const fit = take('telescopeFit', 4 * t, 3 * t, 6 * t);
        const base = polygonal181220Piece(L, D, sides, t);
        take('lidFlap', ...polygonal181220Piece(L + fit, lidDepth, sides, t).flap);
        take('dust', ...base.flap);
        take('glue', ...base.glue);
        take('glueAngle', ...base.glueAngle);
        take('partGap', 30, 10, 50);
        const corrugated = params.measuredEditorStock
            ? params.measuredEditorStock.startsWith('corrugated-')
            : params.construction === 'corrugated' || t > 0.8;
        take('bleed', corrugated ? 5 : 3, 0, 15);
    },
};

/* ---------------------------------------------------------------------- double ears lid box (161013) */

const doubleEarsLidBase: FlapSpec = {
    groups: () => [
        only('cornerFlap', 'Base ears'),
        only('lidCornerFlap', 'Lid ears'),
        only('innerWall', 'Base inner walls'),
        only('lidDepth', 'Lid height'),
        only('lidInnerWall', 'Lid inner walls'),
        only('tab', 'Base fold-in flaps'),
        only('lidTab', 'Lid fold-in flaps'),
        only('partGap', 'Space between base & lid'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        // Pacdora 161013's own Details with their limits (die-line/knife, 2026-12-30): ears a third of the floor's width,
        // tips 15 or 20 by the length, lid walls 2 deeper than the base, 20 between the pieces.
        const spec = doubleEars161013Specs(L, W, D, t);
        take('cornerFlap', ...spec.ear);
        take('lidCornerFlap', ...spec.lidEar);
        take('innerWall', D - t, Math.min(Math.max(5, D * 0.4), D - t), D);
        const lidDepth = take('lidDepth', D + 2, Math.min(15, D + 2), D + 2);
        take('lidInnerWall', lidDepth - t, Math.min(Math.max(5, lidDepth * 0.4), lidDepth - t), lidDepth);
        take('tab', ...spec.tip);
        take('lidTab', ...spec.lidTip);
        take('partGap', 20, 10, 30);
        // Bleed: 3 mm paper (three white-350g DXFs, and Pacdora's own project
        // default read again 2026-12-31), 5 mm corrugated (N DXF). N board here
        // is 0.8 mm, a thickness custom paper also reaches, so go by the stock
        // and by the thickness only for a design saved without one.
        take('bleed', (params.measuredEditorStock ? params.measuredEditorStock.startsWith('corrugated-') : t >= 0.8) ? 5 : 3, 0, 15);
    },
};

/* ---------------------------------------------------------------------- board game box with lid */

const rollLidBase: FlapSpec = {
    groups: () => [
        only('slot', 'Corner slots'),
        only('cornerFlap', 'Base corner flaps'),
        only('endFlap', 'Base end flaps'),
        only('lidCornerFlap', 'Lid corner flaps'),
        only('lidEndFlap', 'Lid end flaps'),
        only('shoulder', 'Shoulder width'),
        only('tab', 'Base fold-in flaps'),
        only('lidTab', 'Lid fold-in flaps'),
        only('lidDepth', 'Lid height'),
        only('foldOffset', 'Fold line offset'),
        only('partGap', 'Space between lid & base'),
        BLEED,
    ],
    solve(params, field) {
        const { L, W, D, t } = dims(params);
        const row = game160160Stock(params) ?? game160160Board(params);
        const details: Partial<Record<FlapKey, number>> | undefined = row?.details;
        const take: TakeFlap = (key, base, min, max) => {
            const value = details?.[key];
            return value === undefined ? field(key, base, min, max)
                : field(key, value, Math.min(min, value), Math.max(max, value));
        };
        const grow = row?.grow ?? rollLidGrowth(t);
        // The outer wall's fold, the flap behind it and the inner wall: three boards and a little room.
        const shoulder = take('shoulder', 3 * t + 0.5, 2 * t + 0.2, Math.min(4 * t + 6, Math.min(L, W) * 0.08));
        const offset = take('foldOffset', Math.min(1, t), 0.1, Math.min(shoulder * 0.9, 3));
        take('slot', Math.max(offset + 0.5, 2 * t), offset + 0.2, Math.min(D * 0.2, offset + 8));
        // Over the base's rim, with a fold-in flap of the lid in between.
        const lidHeight = take('lidDepth', D + 2 * t, Math.max(8 * t, D * 0.3), D + 2 * t);
        const tray = (corner: FlapKey, end: FlapKey, tab: FlapKey, length: number, width: number, height: number) => {
            // Two of them on each wall, with the fold-in flaps' corners between.
            const longest = (side: number) => side * 0.47;
            // On the sheet the corner flap ends below the end flap.
            const room = Math.min(longest(length), height + shoulder + 2 * offset - 1);
            take(corner, Math.min(height + offset, room), Math.min(8, room * 0.4), room);
            take(end, Math.min(D, longest(width)), Math.min(8, longest(width) * 0.4), longest(width));
            const widest = Math.min(40, (width - 2 * shoulder) * 0.4);
            take(tab, Math.min(15, widest), Math.min(5, widest * 0.4), widest);
        };
        tray('cornerFlap', 'endFlap', 'tab', L, W, D);
        tray('lidCornerFlap', 'lidEndFlap', 'lidTab', L + grow, W + grow, lidHeight);
        take('partGap', 20, 10, 100);
        take('bleed', 5, 0, 5);
    },
};

/* ------------------------------------------------------------------- box with lid and finger holes */

/** Pacdora 160161 (361 × 261 × 52 mm): its groups are the board game box's, with the slot's round and depth and the finger holes, and no lid height. */
const fingerLidBase: FlapSpec = {
    groups: () => [
        { key: 'slot', label: 'Shared tray and lid slots', size: 'slot', more: [size('R', 'slotRadius', 'Slot corner radius'), size('NY', 'slotDepth', 'Slot depth')] },
        only('cornerFlap', 'Tray corner flap length'),
        only('endFlap', 'Tray end flap length'),
        only('lidCornerFlap', 'Lid corner flap length'),
        only('lidEndFlap', 'Lid end flap length'),
        only('shoulder', 'Shared tray and lid fold shoulder width'),
        only('tab', 'Tray fold-in tuck flap width'),
        only('lidTab', 'Lid fold-in tuck flap length'),
        only('thumbRadius', 'Lid thumb notch radius'),
        only('foldOffset', 'Fold-line offset'),
        only('partGap', 'Part spacing'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const shoulder = take('shoulder', Math.max(1, Math.round(3 * t)), 2 * t + 0.2, Math.min(4 * t + 6, Math.min(L, W) * 0.08));
        const offset = take('foldOffset', fingerLidOffset(t), 0.1, Math.min(shoulder * 0.9, 3));
        const slot = take('slot', Math.min(3, D * 0.2), 0.5, Math.min(D * 0.2, offset + 8));
        const radius = take('slotRadius', Math.min(offset, 1.5, slot / 2), 0.1, Math.min(offset, slot / 2));
        // A slot as wide as its round has no slanting side: Pacdora then gives its depth as 0.
        const deep = Math.min(D * 0.2, offset + 8);
        take('slotDepth', 2 * radius >= slot - 0.01 ? 0 : Math.min(3, deep), 0, deep);
        const grow = fingerLidGrowth(t, shoulder, offset);
        const lidHeight = D + 2 * t;
        const tray = (corner: FlapKey, end: FlapKey, tab: FlapKey, length: number, width: number, height: number, share: number, tenth: number) => {
            // As on the board game box: two of them on each wall, and on the sheet the corner flap ends below the end flap.
            const longest = (side: number) => side * 0.5;
            const room = Math.min(longest(length), height + shoulder + 2 * offset - 1);
            take(corner, Math.min(height + offset, Math.round(length * share - 0.01), room), Math.min(8, room * 0.4), room);
            take(end, Math.min(height - t + offset, Math.round(width * 0.4)), Math.min(8, longest(width) * 0.4), longest(width));
            const widest = Math.min(40, (width - 2 * shoulder) * 0.4);
            take(tab, Math.min(15, Math.round(tenth), widest), Math.min(5, widest * 0.4), widest);
        };
        tray('cornerFlap', 'endFlap', 'tab', L, W, D, 0.5, L / 10);
        tray('lidCornerFlap', 'lidEndFlap', 'lidTab', L + grow, W + grow, lidHeight, 0.4, L / 10 + 1);
        const hole = Math.min(25, (lidHeight - t) * 0.45, W * 0.2);
        take('thumbRadius', Math.min(7.5, hole), Math.min(3, hole * 0.5), hole);
        take('partGap', 20, 10, 100);
        take('bleed', 5, 0, 5);
    },
};

/* ----------------------------------------------------------------- box with lid, four fold corners */

/** Pacdora 160170 (201.6 × 201.6 × 50.6 mm): its groups, names and codes, in its order. */
const fourFoldLidBase: FlapSpec = {
    groups: () => [
        { key: 'tab', label: 'Support tabs', size: 'tab', more: [size('CX', 'tabStep', 'End gap'), size('CT', 'tabAngle', 'End angle')] },
        { key: 'lidDepth', label: 'Lid', size: 'lidDepth', more: [size('TR', 'slotRadius', 'Slot corner radius'), size('X', 'tuckGap', 'Fold-in flap end gap')] },
        { key: 'lidCornerFlap', label: 'Lid inner flaps', size: 'lidCornerFlap', more: [size('TWR', 'cornerRadius', 'Corner radius')] },
        only('cornerFlap', 'Tray corner flap length'),
        only('slot', 'Shared tray and lid slot width'),
        only('lidTab', 'Lid fold-in tuck flap length'),
        only('foldOffset', 'Fold-root chamfer relief'),
        only('backAngle', 'Side panel slope angle'),
        only('partGap', 'Part spacing'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const least = Math.min(L, W);
        const offset = take('foldOffset', Math.min(t, D * 0.03, least * 0.02), 0.1, Math.min(3, D * 0.08, least * 0.04));
        // A tenth of the width, and 15 mm at least.
        const tab = take('tab', Math.max(15, Math.round(W / 10)), Math.min(5, least / 16), Math.max(15, Math.round(W / 10), Math.min(40, least * 0.35)));
        const step = take('tabStep', Math.min(1, 3 * t), 0, Math.min(10, least * 0.05));
        take('tabAngle', 15, 0, Math.min(45, atan((least / 2 - 2 * offset - step) * 0.7 / tab)));

        const height = take('lidDepth', D + 3, Math.max(8, D * 0.3), D + 20);
        take('slotRadius', offset, 0.1, offset);
        const gap = take('tuckGap', 2 * t, 0, Math.min(10, least * 0.05));
        const slot = take('slot', 2, 2 * offset, Math.max(2, 2 * offset, Math.min(10, D * 0.2, height * 0.2)));
        // Two of them on each side wall: they stop short of each other.
        const longest = (W + 5) * 0.48;
        const lidFlap = take('lidCornerFlap', Math.min(Math.round((W + 5) / 3), 2 * D + 25.5), Math.min(8, longest * 0.4), longest);
        const most = Math.min(lidFlap - 1, (height - slot - 1) / 2) * 0.95;
        take('cornerRadius', Math.min(Math.round(height / 7), most), 0, most);
        const longestBase = W * 0.48;
        take('cornerFlap', Math.min(Math.round(W / 3), 2 * D), Math.min(8, longestBase * 0.4), longestBase);
        const widest = Math.min(40, least * 0.35, (least + 5) / 2 - 2 * offset - gap - 2);
        take('lidTab', Math.min(L + 5 < 200 ? 10 : 20, Math.round((W + 5) / 3)), Math.min(5, widest * 0.4), widest);
        // On a high tray the corners lean in further, so that two of them on one wall stop at its middle.
        const lean = Math.max(10, Math.ceil(atan((2 * D) / L - 1) - 1e-6));
        take('backAngle', lean, 0, Math.max(30, lean));
        take('partGap', 20, 10, 100);
        take('bleed', 3, 0, 5);
    },
};

/* ------------------------------------------------------------------------------ sweet box with lid */

/** Pacdora 16101202: the lid is this much longer and wider than the box (mm), in every paper. */
export const sweetLidGrowth = (_t: number) => 5;

/** Pacdora 16101202 (300 × 200 × 50 mm): its groups, names and codes, in its order. */
const sweetLidBase: FlapSpec = {
    groups: () => [
        { key: 'cornerFlap', label: 'Tray inner flaps', size: 'cornerFlap', more: [size('WR', 'wallRadius', 'Corner radius')] },
        { key: 'lidCornerFlap', label: 'Lid inner flaps', size: 'lidCornerFlap', more: [size('TWR', 'cornerRadius', 'Corner radius')] },
        only('tab', 'Tray fold-in tuck flap length'),
        only('lidTab', 'Lid fold-in tuck flap length'),
        only('lidDepth', 'Lid height'),
        only('foldOffset', 'Fold offset'),
        only('partGap', 'Part spacing'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const least = Math.min(L, W);
        const offset = take('foldOffset', t, 0.1, Math.min(3, D * 0.08, least * 0.04));
        const height = take('lidDepth', Math.round(D * 0.75), Math.max(8, D * 0.3), D + 20);
        const flap = (key: 'cornerFlap' | 'lidCornerFlap', radius: 'wallRadius' | 'cornerRadius', width: number, wall: number) => {
            // Never further than the double wall it stands in; 10 mm at least.
            const usual = Math.min(Math.max(10, Math.round(width / 3)), 2 * wall - t);
            // Two of them on each side wall: they stop short of each other.
            const longest = Math.max(usual, width * 0.48);
            const length = take(key, usual, Math.min(8, longest * 0.4), longest);
            const most = Math.min(length, wall - offset) / 2;
            take(radius, Math.min(Math.round(wall / 7), Math.floor(most)), 0, most);
        };
        flap('cornerFlap', 'wallRadius', W, D);
        flap('lidCornerFlap', 'cornerRadius', W + 5, height);
        // On a narrow box about a third of its width, so that the two that face each other keep apart.
        const tuck = (key: 'tab' | 'lidTab', usual: number, width: number) => {
            const length = Math.min(usual, Math.round(0.35 * (width - 4)));
            const widest = Math.max(length, Math.min(40, least * 0.35));
            take(key, length, Math.min(5, widest * 0.4), widest);
        };
        tuck('tab', 10, W);
        tuck('lidTab', L > 200 ? 20 : 15, W + 5);
        take('partGap', 20, 10, 100);
        take('bleed', 3, 0, 5);
    },
};

/* --------------------------------------------------------------------------- one piece folder */

/** 151110's relief radius at the boards it was worked out for from Pacdora's crease lengths, 2026-12-23 (board, radius). In between is a straight line, not a reading. */
const FOLDER_RELIEF: [number, number][] = [[0.2, 0.25], [0.27, 0.35], [0.35, 0.45], [0.42, 0.55], [0.5, 0.65], [0.55, 0.65], [1, 1.2], [1.2, 1.45], [1.5, 1.8], [2, 2.4], [3, 3]];
const folderRelief = (t: number) => {
    const i = FOLDER_RELIEF.findIndex(([at]) => t <= at);
    if (i < 0) return t;
    const [at, radius] = FOLDER_RELIEF[i];
    if (!i) return radius;
    const [before, from] = FOLDER_RELIEF[i - 1];
    return from + ((radius - from) * (t - before)) / (at - before);
};
/** What the folds take off the inside besides two boards: rounded to 0.1 mm in paperboard and to 1 mm in flute. */
export const folderRoom = (t: number) => (folderLocks(t) ? Math.round(12 * t) / 10 : Math.round(1.2 * t));
/** Only paperboard has the locking tab, and the tuck strip with its slot. */
export const folderLocks = (t: number) => !foldsAsFlute(t);

/**
 * Pacdora 103090: the parts that follow the board and not the box, read off its Details panel and its cut and crease
 * lengths at 0.27, 0.5, 0.55, 1, 1.2, 1.5, 3 and 4 mm. In between it is the same rule, not a reading.
 */
export const backOpenBoard = (t: number) => ({
    offset: t > 0.5 && t < 0.95 ? step05(0.62 * t) : fingerLidOffset(t),
    /** The slits for the lock tab. */
    slit: t <= 1.5 ? Math.max(1, Math.ceil(2 * t - 1e-6)) : Math.min(5, 1.5 * t),
    gap: t > 3 ? 6 : t > 2 ? 5 : 3,
    corner: t > 3 ? { radius: 2.5, raise: 1.7 } : t > 2 ? { radius: 2, raise: 1.3 } : t > 1.25 ? { radius: 1, raise: 0.7 } : { radius: 0.5, raise: 0.3 },
    /** The last side wall, at the glue joint, is this much narrower. */
    trim: jointTrim(t),
    shoulderGap: 0.5,
});

/**
 * Pacdora 112043 (120.6 × 60.6 × 200.6 mm): its Details panel, group by group. Every size comes out of the drawing's own
 * rules (tuckEndHandle112043Details), its limits are Pacdora's (tuckEndHandle112043Flaps). MR1 and BR take nothing there.
 */
const tuckEndHandle: FlapSpec = {
    groups: () => {
        const fixed = (code: string, key: FlapKey, label: string): FlapField => ({ ...size(code, key, label), readOnly: true });
        return [
            { key: 'glue', label: 'Glue flap', size: 'glue', more: [size('GT', 'glueAngle', 'End angle')] },
            {
                key: 'snapLock',
                label: 'Snap-lock bottom',
                size: 'notchDepth',
                more: [
                    size('S1', 'lockCount', 'Notches past the first'), size('K3', 'sideTab', 'Side flap foot'), size('MT', 'autoAngle', 'Side flap angle'), size('MR', 'sideTabRadius', 'Corner radius'),
                    fixed('MR1', 'tongueRadius', 'Tongue corner radius'), fixed('BR', 'baseRadius', 'Base corner radius'), size('RY', 'baseRaise', 'Base corner offset'),
                ],
            },
            { key: 'gableTop', label: 'Gable top', size: 'roof', more: [size('T', 'tuckAngle', 'Tuck side angle'), size('R', 'tuckRadius', 'Tuck corner radius'), size('SD', 'ridge', 'Ridge')] },
            { key: 'lockTab', label: 'Locking tabs and slots', size: 'thumbWidth', more: [size('Y', 'thumbDepth', 'Thumb cut height'), size('SP', 'lockOffset', 'Thumb cut from the edge')] },
            {
                key: 'handle',
                label: 'Carrying handle',
                size: 'handleWidth',
                more: [size('SW', 'handleHeight', 'Slot height'), size('R1', 'handleRadius', 'Slot corner radius'), size('SP1', 'handleTop', 'Slot from the tuck crease')],
            },
            BLEED,
        ];
    },
    solve(params, take) {
        tuckEndHandle112043Flaps(params, take);
    },
};

/** Pacdora 181230: its Details tab, which has names and no codes. */
const gussetedPolygonTube: FlapSpec = {
    groups: () => [
        { key: 'polygonSides', label: 'Number of polygon sides', size: 'polygonSides', more: [] },
        { key: 'dust', label: 'Dust flap length', size: 'dust', more: [] },
        {
            key: 'glue', label: 'Shared body and lid glue-flap width', size: 'glue',
            more: [{ key: 'glueAngle', label: 'Side panel glue flap angle' }, { key: 'lidGlueAngle', label: 'Lid glue flap angle' }],
        },
        BLEED,
    ],
    solve(params, take) {
        gussetedPolygonTubeFlaps(params, take);
    },
};

/** Pacdora 150440 (333 x 101 x 41 mm): the groups, codes and order of its Details tab, and its own limits (flipTopFixedFlaps). */
const flipTopFixed: FlapSpec = {
    groups: () => [
        { key: 'liner', label: 'Liner', size: 'liner', more: [size('SD1', 'platform', 'Edge beside the tongue'), size('L2', 'innerWall', 'Shelf length'), size('L3', 'endFlap', 'Liner flap end'), size('R1', 'rootRadius', 'Round under the lid ear')] },
        { key: 'cornerFlap', label: 'Corner flaps', size: 'cornerFlap', more: [size('NX', 'gapWidth', 'Gap at the foot'), size('R', 'gapRadius', 'Gap end radius')] },
        { key: 'wing', label: 'Front flap side flaps', size: 'wing', more: [size('TRR', 'wingRadius', 'Side flap corner radius')] },
        BLEED,
    ],
    solve(params, take) {
        flipTopFixedFlaps(params, take);
    },
};

/** Pacdora 203010 (322 x 204 x 102 mm): the groups, codes and order of its Details panel, and its own limits, 30 December 2026. */
const lockEnd: FlapSpec = {
    groups: (params) => {
        const count = resolveLockEndCount(params);
        return [
            { key: 'cornerFlap', label: 'Tray corner flaps', size: 'cornerFlap', more: [size('NX', 'notchWidth', 'Gap along the crease'), size('R', 'dustRelief', 'Corner relief radius'), size('NY', 'notchDepth', 'Gap off the crease')] },
            { key: 'lockCount', label: 'Tray tabs and slots', size: 'lockCount', more: [
                // Pacdora hides what cannot change: the spacing of a single slot, the length of three or more.
                ...(count <= 2 ? [size('SW', 'slot', 'Slot length')] : []), ...(count > 1 ? [size('SP', 'lockSpacing', 'Slot spacing')] : []),
                size('SW1', 'tab', 'Tab width'), size('CR', 'slotRadius', 'Slot corner radius'),
            ] },
            { key: 'innerWall', label: 'Tray inner side panels', size: 'innerWall', more: [size('D2', 'flapSide', 'Panel without its tabs'), size('SX', 'innerRelief', 'Side setback')] },
            only('lidDepth', 'Lid height'),
            only('lidFlap', 'Lid fold-in tuck flap length'),
            only('lidCornerFlap', 'Lid corner flap length'),
            only('relief', 'Inward-fold relief'),
            only('partGap', 'Part spacing'),
            BLEED,
        ];
    },
    solve(params, take) {
        const { W, board, rules: u, limits: m } = lockEnd203010Details(params);
        const within = (rule: keyof typeof LOCK_END_KEYS, [min, max]: Range) => take(LOCK_END_KEYS[rule], u[rule], Math.min(min, u[rule]), Math.max(max, u[rule]));
        within('baseEar', m.baseEar);
        const gapX = within('gapX', m.gapX), [, round] = m.relief(gapX);
        // NY comes down with NX (5 at most where NX is 3) and is no less than the board: its own is 6 on 5 and 6 mm, 6.5, 7 and 8 on those boards and
        // 9 on 10 mm (31 December 2026; its point lies on a straight line, so the drawing says it only in its path).
        const [least, most] = m.gapY(gapX);
        take('notchDepth', Math.min(most, Math.max(least, u.gapY)), least, most);
        take('dustRelief', Math.min(u.relief, round), 0, round);
        const count = Math.round(within('slots', m.slots));
        if (count === u.slots) {
            const length = within('slotLength', count === 2 ? m.slotLength(2) : [u.slotLength, u.slotLength]);
            const pitch = within('pitch', m.pitch(count, length)), [least, most] = m.tabLength(length);
            // With a spacing of the user's own a tab is as wide as its slot, until its width is set as well.
            const own = Math.abs(pitch - u.pitch) > 1e-6 ? length : u.tabLength;
            take('tab', Math.min(most, Math.max(least, own)), least, most);
        } else {
            // Another count: every measure keeps its value as far as the new count's limits let it.
            const kept = (key: 'slot' | 'lockSpacing' | 'tab', own: number, [min, max]: Range) => take(key, Math.min(max, Math.max(min, own)), min, max);
            // A single tab starts at two fifths of the width.
            const length = kept('slot', count === 1 ? Math.round(.4 * W) : u.slotLength, m.slotLength(count));
            kept('lockSpacing', u.slots === 1 ? Infinity : u.pitch, m.pitch(count, length));
            kept('tab', u.tabLength, m.tabLength(length));
        }
        within('slotR', m.slotR);
        within('inner', m.inner);
        within('innerWall', m.innerWall);
        within('step', m.step);
        const high = within('lidHeight', m.lidHeight);
        const kept = (rule: 'lidFlap' | 'lidEar', [min, max]: Range) => take(LOCK_END_KEYS[rule], Math.min(max, Math.max(min, u[rule])), min, max);
        if (high === u.lidHeight) { within('lidFlap', m.lidFlap(high)); within('lidEar', m.lidEar(high)); }
        else { kept('lidFlap', m.lidFlap(high)); kept('lidEar', m.lidEar(high)); }
        within('earRelief', m.earRelief);
        within('pieceGap', m.pieceGap);
        // 5 on every stock; typed, 2 and 3 are drawn at 5 on E-flute and 40 at 10, and 1 at 3 on 350 g white (31 December 2026).
        const paper = !!params.measuredEditorStock && !params.measuredEditorStock.startsWith('corrugated-');
        take('bleed', board.bleedMm, paper ? 3 : board.bleedMm, 10);
    },
};

/** How many slots a side of the box has, as set or by its size. */
function resolveLockEndCount(params: BoxParams): number {
    const { rules, limits } = lockEnd203010Details(params), set = Number(params.flapSizes?.lockCount ?? rules.slots);
    return Math.min(limits.slots[1], Math.max(limits.slots[0], Math.round(Number.isFinite(set) ? set : rules.slots)));
}

/** Pacdora 204030 (304 × 204 × 130 mm, 1.5 mm E-flute): every line follows the size and the board; the bleed is the customer's. */
const sixGrid: FlapSpec = {
    groups: () => [BLEED],
    solve(_params, take) {
        take('bleed', 5, 0, 10);
    },
};

/** Pacdora 184130 has no Details tab: every line follows the size and the board. Only the bleed is the customer's, 3 mm on paper and 5 on flute. */
const rotatingGift: FlapSpec = {
    groups: () => [BLEED],
    solve(params, take) {
        take('bleed', rotatingGift184130Details(params).board.bleedMm, 0, 10);
    },
};

/** Pacdora 16302001 has no Details tab: every flap, tongue and petal follows the size and the board. Only the bleed is the customer's. */
const slideSquareGift: FlapSpec = {
    groups: () => [BLEED],
    solve(_params, take) {
        take('bleed', 3, 0, 10);
    },
};

/** Pacdora 102051 (120 × 20 × 160 mm): it has no Details tab, so no flap sizes are shown. Only the export's bleed can be set: the board's own unless given. */
const hangingFlipTopWindow: FlapSpec = {
    groups: () => [],
    solve(params, take) {
        take('bleed', hangingFlipTopWindow102051Board(params).bleedMm, 0, 10);
    },
};

/**
 * Pacdora 156260 (211 × 302 × 62 mm, 1.5 mm E-flute): its Details panel, group by group. Every size comes out of the
 * drawing's own rules (flipTopFolio156260Details). Pacdora's limits were not read: the ones here keep the drawing whole.
 * NX reads the same as NY on every stock it was read on and nothing in the drawing is that long: it is shown as Pacdora
 * shows it and is not ours to change. One number is both the depth of a tuck flap and the width of a wing, as on Pacdora.
 * What "Thumb cut" and R3 each measure was read off the half round only: here the first is how far the cut reaches into
 * the lid and R3 the radius of its round end.
 */
const flipTopFolio: FlapSpec = {
    groups: () => [
        {
            key: 'cornerFlap',
            label: 'Corner flaps',
            size: 'cornerFlap',
            more: [{ ...size('NX', 'gapWidth', 'Gap beside the wall'), readOnly: true }, size('NY', 'gapHeight', 'Gap at the foot'), size('R', 'gapRadius', 'Gap end radius')],
        },
        { key: 'lockCount', label: 'Locking tabs and slots', size: 'lockCount', more: [size('SP', 'lockSpacing', 'Slot spacing, middle to middle'), size('SX', 'innerSetback', 'Inner wall end step')] },
        {
            key: 'lidFlap',
            label: 'Lid side flaps',
            size: 'lidFlap',
            more: [
                size('MT', 'dustAngle', 'Side flap angle'), size('MR', 'dustRadius', 'Side flap corner radius'),
                size('MT1', 'backAngle', 'Tuck flap side angle'), size('MR1', 'tuckRadius', 'Tuck flap corner radius'), size('R1', 'rootRadius', 'Radius at the crease'),
            ],
        },
        { key: 'thumbDepth', label: 'Thumb cut', size: 'thumbDepth', more: [size('R3', 'thumbRadius', 'Thumb cut radius')] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, H, board, values: v } = flipTopFolio156260Details(params);
        // The box's own size is always inside its limits.
        const within = (key: keyof typeof v, min: number, max: number) => take(key, v[key], Math.min(min, v[key]), Math.max(max, v[key]));
        // A size that must fit what the customer has set before it: the box's own where that still fits.
        const fitted = (key: keyof typeof v, min: number, max: number) => take(key, clamp(v[key], Math.min(min, max), max), Math.min(min, max), max);
        // Once a number was typed Pacdora holds the others (useEditorStore, HOLDS_DETAILS), and NX, which cannot be typed here, is among
        // them only then: such a box goes by the limits its held numbers showed on Pacdora (31 December 2026). NX is never under the
        // board (3 became 5 on A-flute, 2 became 4 on C-flute); NY not under the 3 mm of flute (2 became 3 on C-flute); a corner flap not
        // over the box's own (129.5 became 96.5 at 45 high and 126.5 on 350 g kraft). A box saved before that keeps the limits it had.
        const holds = flipTopFolio156260Holds(params);
        if (holds) take('gapWidth', v.gapWidth, Math.min(board.t, v.gapWidth), Math.max(12, v.gapWidth));
        else take('gapWidth', v.gapWidth, v.gapWidth, v.gapWidth);
        // The corner flaps of the two ends lie along the same side wall, end to end.
        within('cornerFlap', Math.min(10, W / 4), holds ? v.cornerFlap : W / 2 - board.t);
        const gap = within('gapHeight', holds ? (board.t <= 0.5 ? 2 : 3) : 1, Math.min(12, H * 0.2));
        fitted('gapRadius', 0, Math.min(board.end, gap / 2));
        // Each slot and each stretch of crease between two of them is at least 10 mm long.
        const count = take('lockCount', v.lockCount, 1, Math.max(v.lockCount, Math.floor((W / 10 - 1) / 2)));
        if (holds) {
            // The slots' length goes by the width and their number; their spacing leaves 10 mm between them and at each corner (ours).
            const long = flipTopFolioSlot(W, count);
            take('lockSpacing', 2 * long, Math.min(2 * long, long + 10), Math.max(2 * long, (W - 20 - long) / Math.max(1, count - 1)));
        } else {
            const pitch = count === v.lockCount ? v.lockSpacing : 2 * Math.floor(W / (2 * count + 1));
            take('lockSpacing', pitch, Math.min(pitch, 20), Math.max(pitch, (2 * (W - 20)) / (2 * count - 1)));
        }
        within('innerSetback', 0, Math.min(10, H * 0.1));
        // A deeper flap would not go into the box.
        const flap = within('lidFlap', Math.min(10, H / 2), v.lidFlap);
        const fit = flipTopFolioFit(L, W, board, flap);
        const wing = take('dustAngle', Math.min(v.dustAngle, fit.wingSteepest), Math.min(5, fit.wingSteepest), fit.wingSteepest);
        fitted('dustRadius', 0, fit.wingRadius(wing));
        const tuck = take('backAngle', Math.min(v.backAngle, fit.tuckSteepest), 0, fit.tuckSteepest);
        fitted('tuckRadius', 0, fit.tuckRadius(tuck));
        within('rootRadius', 0, board.slot - board.end);
        const depth = within('thumbDepth', 2, Math.min(30, fit.lid / 3));
        fitted('thumbRadius', 1, Math.min(depth, fit.across / 4));
        within('bleed', 0, 10);
    },
};

/** The most bleed Pacdora's Details field takes, mm: 40 on 203010, an inch on 156000 and 20 on 156260 became 10 (31 December 2026). */
const BLEED_MOST = 10;
/**
 * A bleed typed, held to what Pacdora's own field takes: 3 to 10 mm on paper, 5 to 10 on flute. For the boxes on which a saved design may
 * have less, so that the limit stands here and not in the drawing. Only where the field and its limits were seen on the page.
 */
export function heldBleed(params: BoxParams, typed: number, stock: string): number {
    if (params.style !== 'fefco-0471' && params.style !== 'flip-top-folio') return typed;
    return fromMm(clamp(toMm(typed, params.unit), /^(white|kraft|art)/.test(stock) ? 3 : 5, BLEED_MOST), params.unit);
}

/**
 * Pacdora 156000 (165 × 102 × 83.5 mm, 1.5 mm E-flute): its Details panel, group by group. Every size comes out of the
 * drawing's own rules (fefco0471Mailer156000Details) and is the panel's number on all 20 stocks. Each can be typed, within the limits
 * read on the page (fefco0471Limits, 31 December 2026); the bleed from 3 to 10 mm on paper and 5 to 10 on flute (heldBleed). A box saved with less, from when it went down to 0, is drawn as it was saved.
 */
const fefco0471: FlapSpec = {
    groups: () => [
        { key: 'flapSideBottom', label: 'Folding bottom panel', size: 'flapSideBottom', more: [size('OF3', 'fefco0471FrontInset', 'Front side crease inset')] },
        { key: 'fefco0471SideFlap', label: 'Lid side flaps', size: 'fefco0471SideFlap', more: [size('TRH', 'dust', 'Lid ear length'), size('TRR', 'dustRadius', 'Lid ear corner radius')] },
        only('lockTab', 'Locking tab width'),
        only('foldOffset', 'Fold offset'),
        only('fefcoSecondLayerOffset', 'Second layer height offset'),
        only('secondOffset', 'Fold offset 2'),
        BLEED,
    ],
    solve(params, take) {
        const { values: v, limits, board } = fefco0471Mailer156000Details(params);
        for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
            // The drawing has already brought it inside its limits: here it is only written.
            const shown = fefco0471Shown(v[key]);
            take(key, shown, limits[key][0], limits[key][1], shown);
        }
        const saved = params.flapSizes?.bleed, least = board.flute ? 5 : 3;
        take('bleed', v.bleed, Math.min(least, saved == null ? least : Math.max(0, toMm(Number(saved), params.unit))), BLEED_MOST);
    },
};

/** On a long box the lid locks with two tabs side by side. */
export const backOpenLocks = (L: number) => (L < 405 ? 1 : 2);

/** Their middles from the middle of the lid: the same room beside each. */
export function backOpenSpots(L: number, tab: number): number[] {
    if (backOpenLocks(L) < 2) return [0];
    const off = (tab + (L - 2 * tab) / 3) / 2;
    return [-off, off];
}

/**
 * Where a side flap steps in beside the back wall, `at` up from its crease: 3 mm before the lock tab's slit, clear of
 * that slit, or further in where the flap reaches the tongue as well. A flap that ends before the slit has no step.
 */
export function backOpenJog(L: number, f: Record<'lockTab' | 'tongueTip' | 'tongueShoulder' | 'slotHeight' | 'dust', number>) {
    const middle = L / 2 + backOpenSpots(L, f.lockTab)[0];
    const start = middle - f.lockTab / 2;
    if (f.dust <= start) return { at: f.dust * 0.9, width: 0 };
    return { at: start - 3, width: f.dust > middle - f.tongueTip / 2 + 1e-6 ? f.tongueShoulder + 4 : f.slotHeight + 2 };
}

/** Pacdora 103090 (204 × 139 × 130 mm). What its codes SA, SD, X, Y, X1 and Y1 stand for was taken from the drawing. */
const tuckBackOpen: FlapSpec = {
    groups: () => [
        PACDORA_GLUE,
        {
            key: 'snapLock',
            label: 'Snap-lock bottom',
            size: 'notchDepth',
            more: [
                size('S1', 'shoulder', 'Shoulder width'), size('K3', 'sideTab', 'Side flap foot'), size('MT', 'autoAngle', 'Side flap hook angle'), size('MR', 'sideTabRadius', 'Corner radius'),
                size('MR1', 'tongueRadius', 'Tongue corner radius'), size('BR', 'baseRadius', 'Base corner radius'), size('RY', 'baseRaise', 'Base corner offset'),
            ],
        },
        {
            key: 'lockTab',
            label: 'Locking tab',
            size: 'tuck',
            more: [
                size('S', 'slotHeight', 'Slot width'), size('SW', 'lockTab', 'Tab width'), size('SW1', 'slotLength', 'Tab slot length'), size('SR', 'lockRadius', 'Tab corner radius'),
                size('SA', 'thumbWidth', 'Thumb cut width'), size('SD', 'thumbDepth', 'Thumb cut depth'), size('F', 'tongueRise', 'Tongue height'), size('F1', 'tongueShoulder', 'Tongue foot'),
                size('FR', 'tabRadius', 'Tongue corner radius'), size('SW4', 'slitLength', 'Tongue slit length'), size('X', 'lockGap', 'Room beside the tab'), size('Y', 'tabStep', 'Step beside the tab'), size('R1', 'cornerRadius', 'Flap corner radius'),
            ],
        },
        {
            key: 'handle',
            label: 'Carrying hole',
            size: 'handleWidth',
            more: [size('SW6', 'notchWidth', 'Finger cut width'), size('SD1', 'handleHeight', 'Hole height'), size('ST', 'slot', 'Strap slot width'), size('X1', 'outerLength', 'Lid hole length'), size('Y1', 'hookHeight', 'Finger cut depth')],
        },
        {
            key: 'dust',
            label: 'Side flap',
            size: 'dust',
            more: [size('NX', 'dustGap', 'Gap beside the flap'), size('R2', 'dustRadius', 'Corner radius'), size('A2', 'tabAngle', 'Notch angle'), size('ATT', 'dustAngle', 'Side angle')],
        },
        only('foldOffset', 'Offset'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const board = backOpenBoard(t);
        const glue = take('glue', glueStep(L + W), Math.min(8, W * 0.2), Math.max(glueStep(L + W), Math.min(45, W * 0.45)));
        take('glueAngle', Math.min(15, endAngle(glue, D)), 0, endAngle(glue, D));

        const offset = take('foldOffset', board.offset, 0, Math.min(2.5, W * 0.04));
        const gap = take('dustGap', board.gap, Math.max(1, 2 * offset * 1.05), Math.max(8, board.gap));

        // Snap lock bottom.
        const notch = take('notchDepth', Math.max(snapNotch(W), Math.round(W / 5)), Math.min(6, W * 0.08), W * 0.4);
        // The notch leaves half the width at each side, a third of the length at most.
        const shoulder = take('shoulder', snapShoulder(L, W) + 0.5, Math.min(W / 2, L * 0.15), L * 0.4);
        const tongues = snapTongues(L, W);
        const step = (L - 2 * shoulder) / (2 * tongues - 1);
        const steep = Math.min(45, atan((W * 0.15) / Math.max(1, notch)));
        take('autoAngle', Math.min(15, steep), 0, steep);
        const foot = take('sideTab', Math.min(notch - 0.5, Math.round(0.4 * (L - 2 * shoulder - 1)) - (t > 2 ? 1 : 0)), 2, Math.max(2, L / 2 - shoulder - 1));
        const corner = 0.48 * Math.min(notch, foot, step, shoulder);
        take('sideTabRadius', Math.min(snapRadius(notch), corner), 0, corner);
        const inner = 0.48 * Math.min(notch, step);
        take('tongueRadius', Math.min(snapRadius(notch), inner), 0, inner);
        const round = take('baseRadius', board.corner.radius, 0.3, 3);
        take('baseRaise', Math.min(board.corner.raise, round * 0.95), 0, round * 0.95);

        // The lid's tab, and the slit and tongue in the flap below that take it.
        const slit = take('slotHeight', board.slit, 0.5, 8);
        const tab = take('lockTab', Math.min(120, Math.round(L / 2 / backOpenLocks(L))), L * 0.2, (L * 0.7) / backOpenLocks(L));
        const high = take('tuck', Math.min(longStep(L), Math.round(D / 4)), Math.max(slit + 2, Math.min(10, D * 0.2)), Math.max(slit + 3, D * 0.6));
        take('lockRadius', Math.min(13, Math.round(high / 3)), 0, Math.min(high * 0.9, tab * 0.2));
        const grip = Math.min(38, Math.round(tab / 2));
        const slot = take('slotLength', grip + 2, Math.min(12, tab * 0.3), tab * 0.8);
        const thumb = take('thumbWidth', Math.min(16, Math.round(slot * 0.5)), 4, slot * 0.7);
        take('thumbDepth', thumb / 2, 1, Math.min(20, W * 0.15));
        const tongue = take('tongueTip', grip, tab * 0.15, tab * 0.7);
        const down = take('tongueShoulder', Math.min(25, Math.round(D / 4), Math.ceil(tab / 3)), 5, D * 0.5);
        take('tongueRise', Math.min(Math.floor(W / 4), Math.min(25, Math.round(D / 4), Math.ceil(tab / 3))), 5, W * 0.25);
        take('tabRadius', Math.round(down / 4), 0, tongue * 0.4);
        take('slitLength', Math.min(15, Math.round(tongue / 2)), 3, tongue * 0.8);
        take('lockGap', 2, 0, 6);
        take('tabStep', t > 2 ? 2 : 1, 0.2, 4);
        take('cornerRadius', 3, 0, 15);

        // Handle.
        const deep = take('handleHeight', 25, Math.min(10, W * 0.1), Math.max(25, W * 0.28));
        const wide = take('handleWidth', Math.min(110, Math.round(L * 0.6)), Math.min(110, L * 0.3), L * 0.7);
        const hole = take('outerLength', wide + 3, wide, wide + 12);
        take('slot', Math.min(5, deep * 0.3), 1, deep * 0.6);
        take('notchWidth', Math.min(50, Math.round(hole * 0.5)), hole * 0.2, hole * 0.8);
        take('hookHeight', 10, 0.5, Math.max(10, W * 0.12));

        // Side flaps.
        const dust = take('dust', Math.min(W, Math.round(L * 0.4), Math.round(L / 2 - Math.min(19, L / 8))), Math.min(W, L) * 0.35, Math.min(W, L * 0.48));
        const jog = backOpenJog(L, { lockTab: tab, tongueTip: tongue, tongueShoulder: down, slotHeight: slit, dust }).width;
        take('dustRadius', Math.min(3, jog / 2), 0, Math.min(6, dust * 0.08));
        take('tabAngle', 5, 0, 15);
        take('dustAngle', 0, 0, Math.min(8, atan((W * 0.12) / dust)));
        take('bleed', 5, 0, 15);
    },
};

/** Pacdora 120260: the parts that follow the board and not the box. */
export function ribbonTrayBoard(t: number, L: number) {
    /** What the front wall is lower by; the side walls twice this. */
    const lower = t < 0.95 ? Math.floor(0.66 * t * 20 + 1e-9) / 20 : Math.max(0.5, Math.round(1.2 * t) / 2);
    /** In a short box the thicker boards are not allowed for in full. */
    const step = L <= 40 ? 0.5 : L <= 60 ? 1 : L <= 160 ? 3 : L <= 210 ? 4 : 5;
    const offset = t > 0.5 ? Math.min(lower, step) : 0.5;
    const slit = Math.min(6, Math.max(2, Math.min(Math.round(2 * offset + 1), 2 * step)));
    /** `lid`: what the inner lid is shorter by than the floor. */
    return { lower, offset, slit, hole: Math.min(5, Math.max(3, slit)), lid: Math.min(t, step) };
}

/** Pacdora 120260 (121 × 123 × 83 mm, N flute): the groups, their order and the codes are its own. */
const ribbonTray: FlapSpec = {
    groups: () => [
        { key: 'cornerFlap', label: 'Tray flaps', size: 'cornerFlap', more: [size('NX', 'gapWidth', 'Gap beside the wall'), size('R', 'dustRelief', 'Gap end radius'), size('NY', 'gapHeight', 'Gap at the foot')] },
        { key: 'ribbon', label: 'Ribbon slots', size: 'holeRadius', own: { code: 'R2', label: 'Ribbon hole radius' }, more: [size('R3', 'thumbRadius', 'Dust flap notch radius'), size('SP', 'thumbDepth', 'Dust flap notch depth')] },
        only('dust', 'Dust flap length'),
        only('lidFlap', 'Inner lid length'),
        only('foldOffset', 'Fold offset'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const board = ribbonTrayBoard(t, L);
        const offset = take('foldOffset', board.offset, Math.min(0.1, board.offset), Math.max(board.offset, Math.min(3, D * 0.05, W * 0.04)));
        const fifth = Math.round(L / 5);
        // Two of them lie along the back wall, and two along the front one: they stay 10 mm apart.
        take('cornerFlap', Math.min(Math.round((2 * L) / 5), Math.floor((L - 10) / 2)), Math.min(10, L * 0.2), L * 0.48);
        const width = take('gapWidth', board.slit, 1, Math.max(board.slit, Math.min(10, D * 0.2)));
        const height = take('gapHeight', board.slit, 1, Math.max(board.slit, Math.min(10, L * 0.1)));
        take('dustRelief', Math.min(offset, width / 2, height / 2), 0.1, Math.min(offset, width / 2, height / 2));
        take('holeRadius', board.hole, 1, Math.min(15, L * 0.2, W * 0.1, D * 0.3));
        const inside = W - 2 * offset;
        const radius = take('thumbRadius', Math.min(Math.round(L / 3), inside / 2), Math.min(5, inside / 4), inside / 2);
        const dust = take('dust', fifth, Math.min(8, L * 0.1), L * 0.45);
        // Follows the length alone: in a long, narrow box it is more than the radius.
        const notch = Math.min(Math.round(L / 10), 2 * radius);
        take('thumbDepth', notch, 0, Math.max(notch, Math.min(radius, dust * 0.8)));
        take('lidFlap', W - board.lid, Math.min(20, W * 0.4), W - board.lid);
        take('bleed', 5, 0, 15);
    },
};

/**
 * Pacdora 150022 (300 × 200 × 60 mm): the groups and codes are its own. Read at 0.2 to 5 mm at that size, and at three
 * other sizes in 0.5 mm.
 */
const foldingDisplay: FlapSpec = {
    groups: () => [
        { key: 'cornerFlap', label: 'Corner flaps', size: 'cornerFlap', more: [size('NX', 'gapWidth', 'Gap beside the wall'), size('NY', 'gapHeight', 'Gap at the foot'), { ...size('R', 'dustRelief', 'Gap end radius'), readOnly: true }] },
        {
            key: 'lockCount',
            label: 'Locking tabs and slots',
            size: 'lockCount',
            more: [size('SW', 'slot', 'Slot length'), size('SP', 'lockSpacing', 'Spacing'), size('SW1', 'lockTab', 'Tab length'), { ...size('CR', 'slotRadius', 'Slot corner radius'), readOnly: true }],
        },
        { key: 'innerWall', label: 'Inner side panels', size: 'innerWall', more: [size('D2', 'sideBody', 'Width before the tabs'), size('SX', 'innerSetback', 'End setback')] },
        {
            key: 'lidFlap',
            label: 'Lid side flaps',
            size: 'lidFlap',
            more: [size('MT', 'dustAngle', 'Side angle'), size('MR', 'dustRadius', 'Corner radius'), size('MOF', 'dustOffset', 'Offset at the lid corner'), size('R1', 'rootRadius', 'Radius at the corner flap'), size('R2', 'baseRadius', 'Radius at the lid flap')],
        },
        { key: 'tuck', label: 'Lid front flap', size: 'tuck', more: [size('MR1', 'tuckRadius', 'Corner radius'), size('MT1', 'tuckAngle', 'Side angle')] },
        {
            key: 'catchReach',
            label: 'Safety catch',
            size: 'catchReach',
            more: [size('F2', 'catchDepth', 'Depth in the front wall'), size('KW', 'catchWidth', 'Width'), size('KW1', 'catchSlot', 'Slot length'), size('FR', 'catchRadius', 'Corner radius'), size('KD', 'catchNotch', 'Notch beside it')],
        },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const rim = displayRim(t);
        const near = (v: number, unit: number) => Math.round(v / unit + 1e-6) * unit;
        // The back and the front corner flaps lie along the same side wall, end to end.
        take('cornerFlap', Math.round(Math.min(W * 0.4, 2 * D)), Math.min(12, W * 0.2), W * 0.48);
        const gap = t <= 0.5 ? 2 : t < 3 ? 3 : t + 1;
        const beside = take('gapWidth', gap, gap * 0.8, gap * 1.5);
        const foot = take('gapHeight', gap, gap * 0.8, Math.max(gap * 1.5, Math.min(12, D * 0.12)));
        const round = Math.min(t < 1.5 ? near(t, 0.05) : gap / 2, beside / 2, foot / 2);
        take('dustRelief', round, round, round);

        const least = Math.min(10, W * 0.12);
        // One tab in the middle, two or three spread evenly.
        const own = W < 120 ? 1 : W < 350 ? 2 : 3;
        const count = take('lockCount', own, 1, Math.max(own, Math.min(4, Math.floor((W - 12) / (least + 8)))));
        const longest = Math.max(Math.round(W * 0.4) / count, Math.min(W * 0.35, (W - 12 - (count - 1) * 4) / count));
        const slot = take('slot', Math.min(Math.round(count > 1 ? W / (2 * count + 1) : W * 0.4), longest), Math.min(least, longest), longest);
        take('lockSpacing', clamp(2 * slot, slot + 4, Math.max(slot + 4, W - slot - 12)), slot + 4, Math.max(slot + 4, (W - slot - 12) / Math.max(1, count - 1)));
        take('lockTab', Math.max(slot - 1, slot * 0.6), slot * 0.6, slot - 0.5);
        take('slotRadius', rim / 2, rim / 2, rim / 2);

        // The inner wall stands on the base with its tabs through the slots: not longer, nor so short that they come out.
        const body = take('sideBody', D - 1.5 * near(t, 0.5), D - 1.5 * near(t, 0.5) - 2, D - 1.5 * near(t, 0.5) + (rim ? 0.1 : 0));
        take('innerWall', D + (t < 2 ? 1.5 : 2), body + 1.5, D + Math.max(2.5, t));
        const setback = t < 2.25 ? near(t, 0.1) : gap / 2;
        take('innerSetback', setback, setback * 0.5, setback * 3);

        const front = Math.floor(2 * (D - t) + 1e-6) / 2;
        const tuck = take('tuck', front, Math.min(15, front * 0.4), front);
        const lidLength = L - 2 * flipCoverRim(t);
        const steep = (length: number, deep: number) => Math.min(35, atan((length * 0.38) / deep));
        const lidAngle = take('tuckAngle', Math.min(20, steep(lidLength, tuck)), 0, steep(lidLength, tuck));
        // What is left of the front edge between two corners, measured at the side flaps' depth.
        const level = L - 6 * t - 2 * Math.min(front, W / 2) * Math.tan(lidAngle * DEG);
        take('tuckRadius', Math.min(15, tuck / 2, L < 50 ? 4 : Math.round(L / 10), Math.max(1, level / 4)), 0, Math.min(tuck * 0.6, L * 0.2));
        const flap = take('lidFlap', Math.min(front, W * 0.5), Math.min(15, front * 0.4), Math.min(front, L * 0.48));
        take('dustAngle', Math.min(20, steep(W - 2 * t, flap)), 0, steep(W - 2 * t, flap));
        take('dustRadius', Math.min(15, flap / 2, Math.ceil(W / 10 - 0.5)), 0, Math.min(flap * 0.6, W * 0.2));
        take('dustOffset', t, 0, 3 * t);
        // What is left between the back corner flap's crease and the lid's side is rounded, up to 0.75 mm.
        const root = t < 1.5 ? Math.min(0.75, flipCoverRim(t) - near(t, 0.05)) : gap / 2;
        take('rootRadius', root, Math.min(0.2, root), Math.max(root, flipCoverRim(t) - near(t, 0.05)));
        const lidRoot = t < 1.5 ? Math.min(0.75, 2 * root) : t < 2.25 ? gap / 2 : 0.75 * gap;
        take('baseRadius', lidRoot, Math.min(0.2, lidRoot), Math.max(lidRoot, 1.5 * lidRoot));

        // The catch: above 2 mm board Pacdora makes it 1 mm shorter.
        const shorter = t < 2.25 ? 0 : 1;
        const quarter = Math.max(10, Math.ceil(D / 4 - 0.5));
        const reach = take('catchReach', Math.min(Math.round(1.4 * quarter), longStep(L), Math.ceil(W / 2)) - shorter, 5, Math.max(14, D * 0.6));
        const deep = take('catchDepth', quarter - shorter, 3, D * 0.5);
        const width = take('catchWidth', Math.round((2 * L) / 7), L * 0.12, L * 0.5);
        take('catchSlot', width + 2 * t, width + t, width + 2 * t + 6);
        take('catchRadius', Math.min(Math.round(reach / 3), Math.round(width / 5)), 0, Math.min(reach * 0.9, width * 0.4));
        take('catchNotch', Math.min(Math.round((deep * 2) / 3), Math.ceil(width / 4 - 0.5)), 1, deep);
        take('bleed', bleedFor(params, t), 0, 15);
    },
};

/** To the nearest 0.05 mm, the way Pacdora draws its slits. */
const step05 = (v: number) => Math.round(v * 20 + 1e-9) / 20;
const half05 = (v: number) => Math.round(2 * v) / 2;

/**
 * Pacdora 103010: the parts that follow the board and not the box. Read off its .dxf (0.5 mm), its Details panel (0.5 and
 * 1.5 mm) and the sheet, cut and crease figures of 10 boards. In between it is the same rule, not a reading.
 */
export const snapBackBoard = (t: number) => {
    const { corner, trim } = backOpenBoard(t);
    const slit = step05(t);
    return {
        corner, trim, slit,
        /** How far the back's and the sides' tops lie below the lid's crease. */
        offset: t < 1 / 3 ? 0 : Math.min(t, 2),
        /** From the lid's shoulders to the crease of its tuck. */
        drop: t <= 0.5 ? Math.round(1.5 * t * 20) / 20 : step05(t),
        gap: t <= 0.5 ? step05(0.6 * t) : t,
        relief: t < 1 / 3 ? 0 : t <= 0.5 ? step05(1.3 * t) : t <= 2 ? step05(1.2 * t) : t,
        /** Board from about 1.3 mm up: the hooks' points stand past the middle of the side, and Pacdora lists M2 and K2. */
        past: t > 1.25 ? corner.radius : 0,
        hook: t > 2 ? 0 : 15,
        /** Room beside the front's tongue. */
        room: t <= 0.5 ? t / 2 : t <= 1.5 ? 0.5 : 1,
    };
};
/** Where the crease of the dust flap beside the back starts, in from the flap's foot: out of Pacdora's crease lengths, straight lines in between. */
const CREASE_IN: [number, number][] = [[0.27, 0], [0.35, 0.074], [0.42, 0.09], [0.5, 0.12], [0.55, 0.188], [1, 0.414], [1.2, 0.532], [1.5, 0.742], [3, 0.768]];
export const snapBackCreaseIn = (t: number) => {
    const i = CREASE_IN.findIndex(([at]) => at >= t);
    if (i <= 0) return i ? 0.768 : 0;
    const [[t0, v0], [t1, v1]] = [CREASE_IN[i - 1], CREASE_IN[i]];
    return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
};

/** The lid's tuck and the dust flaps of 103010 and 10001001, with Pacdora's codes. */
const TUCK_AND_DUST = (label: string): FlapGroup[] => [
    {
        key: 'tuck',
        label,
        size: 'tuck',
        more: [
            size('E', 'lock', 'Lock cut length'), size('CR', 'tuckRadius', 'Corner radius'), size('CT', 'tuckAngle', 'Side angle'), size('CX', 'tuckGap', 'Side gap'),
            size('Y1', 'lockOffset', 'Lock cut to crease'), size('Y2', 'lockNotch', 'Notch past crease'), size('CR1', 'lockRadius', 'Lock cut radius'),
        ],
    },
    {
        key: 'dust',
        label: 'Dust flap',
        size: 'dust',
        more: [
            size('AR', 'dustRadius', 'Corner radius'), size('ATT', 'dustAngle', 'Side angle'), size('AX1', 'dustGap', 'Side gap'), size('S', 'dustFoot', 'Side foot height'),
            size('NX', 'dustShoulderWidth', 'Shoulder width'), size('NY', 'dustShoulderHeight', 'Shoulder height'), size('AX', 'dustLidGap', 'Lid side gap'),
            size('AXX', 'dustLidTop', 'Lid side gap, top'), size('AS', 'dustLidFoot', 'Lid side foot height'), size('R', 'dustRelief', 'Corner relief radius'), size('OF', 'dustOffset', 'Crease below lid'),
        ],
    },
];

/** Their sizes and the glue flap's: how they follow the box was read on 103010 (from 120 mm long) and on 10001001 (from 20 mm). `own` is how far the tuck goes in. */
function solveTuckAndDust(params: BoxParams, take: TakeFlap, own: number) {
    const { L, W, D, t } = dims(params);
    const board = snapBackBoard(t);
    const glue = take('glue', glueStep(L + W), Math.min(6, W * 0.2), Math.max(glueStep(L + W), Math.min(45, W * 0.45)));
    take('glueAngle', Math.min(15, endAngle(glue, D)), 0, endAngle(glue, D));

    // The lid's tuck and its lock.
    const tuck = take('tuck', own, Math.min(6, D * 0.3), Math.max(own, Math.min(50, W * 0.6, D / 2 + 0.5)));
    const drop = take('lockOffset', Math.min(board.drop, tuck * 0.25), Math.min(0.2, tuck * 0.05), Math.min(4, tuck * 0.3));
    const cut = L < 65 ? 6 : L < 150 ? 8 : 11;
    const lock = take('lock', L < 30 || W <= 30 ? Math.min(cut, Math.max(3, Math.floor(L / 7))) : cut, Math.min(2, L * 0.05), L * 0.25);
    const beside = take('tuckGap', Math.min(board.slit, lock * 0.4), 0, Math.min(5, lock * 0.6));
    take('lockRadius', Math.min(board.slit, drop, (lock - beside) * 0.65), 0, Math.min(drop, (lock - beside) * 0.65));
    take('lockNotch', board.slit, 0, Math.min(5, W * 0.1));
    const side = tuck - drop;
    const lean = take('tuckAngle', 0, 0, Math.min(45, atan((L * 0.25) / side)));
    const edge = L - 2 * (beside + side * Math.tan(lean * DEG));
    const bend = Math.min(side * 0.8, edge * 0.44);
    take('tuckRadius', Math.min(Math.round(tuck / 2), bend), 0, bend);

    // Dust flaps: they lie in one plane, so each stops at the middle, but none is under 11 mm.
    const longest = Math.max(11, L / 2);
    const reachIn = W / 2 + tuck / 2;
    const dust = take('dust', Math.min(Math.ceil(reachIn - 1e-6), Math.floor(longest + 1e-6)), Math.min(12, longest * 0.5), longest);
    // Under 30 mm wide its gaps beside the lid are a millimetre smaller.
    const less = W < 30 ? 1 : 0;
    const gap = take('dustGap', board.gap, 0, Math.min(10, W * 0.12));
    const foot = take('dustFoot', L < 30 ? Math.round(L / 10) : L < 65 ? 4 : L < 150 ? 6 : 9, 0, dust * 0.4);
    // Up to 30 mm its shoulder is, and its corner nearly sharp.
    const small = W <= 30 ? 1 : 0;
    const wide = take('dustShoulderWidth', 3 - small, 0, W * 0.12);
    const high = take('dustShoulderHeight', 3 - small, 0, Math.max(3 - small, dust * 0.2));
    const offset = take('dustOffset', Math.min(board.offset, D * 0.05), 0, Math.min(3, D * 0.08));
    const relief = take('dustRelief', offset ? Math.max(board.relief, offset * 1.05) : 0, offset ? offset * 1.05 : 0, offset ? Math.min(5, W * 0.1) : 0);
    const at = Math.max(2 * relief, 0.5);
    const beside2 = take('dustLidGap', Math.max(at, 3 + board.slit - less), at, Math.max(at, W * 0.2));
    take('dustLidFoot', Math.max(at, 3 + board.slit - less), at, Math.max(at, dust * 0.5));
    const top = take('dustLidTop', Math.max(beside2, (t > 2 ? 5 : 4) + board.slit - less), 0, Math.max(beside2, W * 0.25));
    const run = dust - foot - high;
    const most = atan(((W - board.trim - gap - wide - top) * 0.45) / run);
    const slope = take('dustAngle', Math.min(W < 21 ? 0 : 13, most), 0, Math.min(45, most));
    const flat = W - board.trim - gap - wide - top - run * Math.tan(slope * DEG);
    const round = Math.min(run, flat * 0.8);
    take('dustRadius', Math.min(small ? 1 : Math.floor(reachIn / 4), round), 0, round);
}

/**
 * Pacdora 10001001 (60 × 60 × 60 mm): a tuck end box closed the same way at the top and the bottom.
 */
const squareBox: FlapSpec = {
    groups: () => [PACDORA_GLUE, ...TUCK_AND_DUST('Tuck flap'), BLEED],
    solve(params, take) {
        const { L, D, t } = dims(params);
        solveTuckAndDust(params, take, L < 40 ? Math.min(10, Math.floor(D / 4)) : L < 60 ? 11 : L < 100 ? 13 : tuckStep(L));
        take('bleed', bleedFor(params, t), 0, 15);
    },
};

/**
 * Pacdora 105110 (120.6 × 80.6 × 161.1 mm). It has no Details panel there, so nothing is offered; its tuck and dust flaps
 * take the sizes of 10001001, except that the lock is a straight cut and the dust flap's side beside the lid is straight.
 */
const frontOpen: FlapSpec = {
    groups: () => [],
    solve(params, take) {
        const { L, W } = dims(params);
        const sizes: Record<string, number> = {};
        squareBox.solve(params, (key, normal, min, max) => {
            const own = key === 'lockRadius' ? 0 : key === 'dustLidTop' ? sizes.dustLidGap : key === 'glue' ? glueStep(Math.round(L + W))
                : key === 'lock' ? (L < 30 ? Math.floor(L / 7) : L < 65 ? 6 : L < 150 ? 8 : 11) : key === 'dustAngle' ? Math.min(13, max)
                    : key === 'dustRadius' && W <= 30 ? Math.min(2, max) : normal;
            return (sizes[key] = take(key, own, min, max));
        });
    },
};

/**
 * Pacdora 103010 (120.6 × 60.6 × 161.6 mm). How the sizes follow the box was read at that size and at 160 × 60.6, 200 × 60.6
 * and 200 × 100 mm. S1 is 0 there and K2 is what K1 and K3 leave: both are shown, not set.
 */
const snapBackOpen: FlapSpec = {
    groups: (params) => {
        const { L, W, t } = dims(params);
        return [
            PACDORA_GLUE,
            ...TUCK_AND_DUST('Tuck flap and lock'),
            {
                key: 'snapLock',
                label: 'Snap-lock bottom',
                size: 'notchDepth',
                more: [
                    { ...size('S1', 'lockGap', 'Offset'), readOnly: true },
                    size('K3', 'sideTab', 'Side flap foot'), size('MT', 'autoAngle', 'Side flap hook angle'), size('MR', 'sideTabRadius', 'Corner radius'),
                    ...(snapTongues(L, W) > 1 ? [size('MR1', 'tongueRadius', 'Middle tab corner radius')] : []),
                    size('BR', 'baseRadius', 'Base corner radius'), size('RY', 'baseRaise', 'Base corner offset'), size('M', 'slotWidth', 'Notch width'),
                    ...(snapBackBoard(t).past ? [size('M2', 'lockLength', 'Hook reach'), { ...size('K2', 'flapSide', 'Depth to the hook'), readOnly: true }] : []),
                ],
            },
            BLEED,
        ];
    },
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const board = snapBackBoard(t);
        solveTuckAndDust(params, take, tuckStep(L));

        // Snap lock bottom.
        take('lockGap', 0, 0, 0);
        const notch = take('notchDepth', snapNotch(W), Math.min(6, W * 0.12), W * 0.45);
        const depth = W / 2 + notch;
        // The notch leaves half the width at each side, a third of the length at most.
        const shoulder = snapShoulder(L, W);
        const tongues = snapTongues(L, W);
        const slot = take('slotWidth', L - 2 * shoulder, L * 0.2, L - 2 * Math.min(8, L * 0.1));
        // The side flaps lock beside the notch, so they go as deep as its shoulder is wide, and their foot below that.
        const side2 = shoulder + half05(board.corner.raise - 0.2);
        const hook = take('sideTab', Math.min(depth - side2, Math.round(slot * 0.4)), Math.min(4, notch * 0.5), Math.max(depth - side2, Math.min(depth * 0.7, notch + W * 0.2)));
        take('flapSide', side2, side2, side2);
        const reach = take('lockLength', W / 2 + board.past, W * 0.3, W * 0.7);
        const steep = Math.min(30, atan((reach * 0.6) / hook));
        take('autoAngle', Math.min(board.hook, steep), 0, steep);
        const corner = 0.44 * Math.min(notch, hook, (L - slot) / 2, slot / (2 * tongues - 1));
        take('sideTabRadius', Math.min(notch < 6 ? 0 : snapRadius(notch), corner), 0, corner);
        take('tongueRadius', Math.min(snapRadius(notch), corner), 0, corner);
        const base = take('baseRadius', board.corner.radius, 0.3, 3);
        take('baseRaise', Math.min(board.corner.raise, base * 0.95), 0, base * 0.95);
        take('bleed', bleedFor(params, t), 0, 15);
    },
};

/** Pacdora 151110 (155 × 155 × 52 mm). Its codes NS and SA are not offered: what they move was not read. */
const onePieceFolder: FlapSpec = {
    groups: () => [
        { key: 'closure', label: 'Tuck flap', size: 'closure', more: [size('CR', 'closureRadius', 'Corner radius')] },
        {
            key: 'cornerFlap',
            label: 'Corner flaps',
            size: 'cornerFlap',
            more: [size('L1', 'lidDepth', 'Lid half length'), size('NX', 'notchWidth', 'Distance to the crease'), size('NR', 'relief', 'Relief radius'), size('R', 'cornerRadius', 'Support tab corner radius')],
        },
        { key: 'sideTab', label: 'Support tabs', size: 'sideTab', more: [size('DT', 'tabAngle', 'Side angle')] },
        {
            key: 'lockLength',
            label: 'Locking tabs and slots',
            size: 'lockLength',
            more: [
                size('SW1', 'tab', 'Tab width at the crease'), size('SW2', 'lockTab', 'Tab width'), size('SW3', 'tongueTip', 'Tab end width'), size('SW4', 'slotLength', 'Slot length'),
                size('SL1', 'lockGap', 'Tab neck'), size('SR', 'tabRadius', 'Tab corner radius'), size('OF3', 'slotHeight', 'Slot width'),
            ],
        },
        only('foldOffset', 'Fold offset'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const offset = take('foldOffset', Math.min(t, 2, D * 0.08), Math.min(0.1, t), Math.min(3, D * 0.08));
        const relief = take('relief', Math.max(folderRelief(t), offset * 1.05), offset * 1.02, Math.max(offset * 1.1, Math.min(6, D * 0.12)));
        const apart = Math.min(12, D * 0.3);
        const notch = take('notchWidth', Math.min(t + 3, apart), Math.min(relief + 0.5, apart), apart);
        // Two of them meet inside each side wall, and on the sheet each ends before the support tab beside it.
        const corner = Math.max(Math.min(D, Math.round(W / 4)), Math.min(W / 2 - 1, D + 2 * offset - 3));
        take('cornerFlap', Math.min(D, Math.round(W / 4)), Math.min(notch + 4, corner), corner);
        const lid = take('lidDepth', L / 2, L * 0.3, L / 2);
        // The flap beside the lid goes in no deeper than half the lid's length.
        const most = Math.min(D - t, Math.round(L / 2));
        const tall = take('sideTab', most, Math.min(8, D * 0.4), most);
        const run = lid - offset;
        const steepest = Math.min(60, Math.atan((run * 0.7) / tall) / DEG);
        const angle = take('tabAngle', Math.min(30, atan(L / 4 / tall)), 0, steepest);
        const flat = lid - tall * Math.tan(angle * DEG);
        const round = Math.min(tall * 0.45, (flat - offset) * 0.45);
        take('cornerRadius', Math.min(Math.round(Math.min(tall / 8, flat / 4 - 1)), round), 0, round);
        // Locks: on paperboard only (folderLocks), but always listed, as on Pacdora.
        const strip = take('closure', Math.min(19, lid * 0.6), Math.min(8, lid * 0.3), lid * 0.8);
        const bend = Math.min(strip - 0.5, W * 0.2);
        take('closureRadius', Math.min(strip / 2, bend), 0, bend);
        const share = Math.min(1, W / 90);
        const slot = take('slotLength', 43 * share, 14 * share, W * 0.7);
        const width = take('lockTab', Math.min(43 * share, slot), 12 * share, slot);
        take('tab', Math.min(39 * share, width), 10 * share, width);
        const tip = take('tongueTip', Math.min(35 * share, width), 8 * share, width);
        const long = take('lockLength', Math.min(17, lid * 0.6), 6, lid * 0.8);
        take('lockGap', 1.5, 0.5, Math.min(4, long * 0.3));
        take('tabRadius', Math.min(6, tip * 0.3, long * 0.4), 0, Math.min(tip * 0.45, long * 0.6));
        take('slotHeight', Math.min(3, strip * 0.3), 0.5, Math.min(6, strip * 0.4));
        take('bleed', 5, 0, 5);
    },
};

/* ------------------------------------------------------------------------ box with a locking lid */

/** Pacdora 160024 (302 × 302 × 251 mm). The end flaps are measured with their tabs. */
const lockLidBase: FlapSpec = {
    groups: () => [
        {
            key: 'tab',
            label: 'Tray tabs and slots',
            size: 'tab',
            more: [size('W1', 'lockLength', 'Tab width'), size('R1', 'tabTopRadius', 'Top corner radius'), size('R3', 'tabRadius', 'Lower corner radius'), size('R2', 'slitRadius', 'Slot corner radius')],
        },
        {
            key: 'lidTab',
            label: 'Lid tabs and slots',
            size: 'lidTab',
            more: [size('WW1', 'lidTabWidth', 'Tab width'), size('RR1', 'lidTabTopRadius', 'Top corner radius'), size('RR2', 'lidSlitRadius', 'Slot corner radius'), size('RR3', 'lidTabRadius', 'Lower corner radius')],
        },
        only('cornerFlap', 'Body folded flap length'),
        only('lidDepth', 'Lid height'),
        only('lidCornerFlap', 'Lid folded flap length'),
        FOLD_LINE_OFFSET,
        BLEED,
    ],
    solve(params, field) {
        const { L, W, D, t } = dims(params);
        const row = lockLid160024Grade(params);
        const details: Partial<Record<FlapKey, number>> | undefined = row && {
            foldOffset: row.base.offset, lidDepth: row.lid.height, bleed: row.bleedMm,
            cornerFlap: row.base.flap, tab: row.base.tab, lockLength: row.base.tabHeight,
            tabRadius: row.base.tabRadius, tabTopRadius: row.base.topRadius, slitRadius: row.base.slitRadius,
            lidCornerFlap: row.lid.flap, lidTab: row.lid.tab, lidTabWidth: row.lid.tabHeight,
            lidTabRadius: row.lid.tabRadius, lidTabTopRadius: row.lid.topRadius, lidSlitRadius: row.lid.slitRadius,
        };
        const take: TakeFlap = (key, base, min, max) => {
            const value = details?.[key];
            return value === undefined ? field(key, base, min, max)
                : field(key, value, Math.min(min, value), Math.max(max, value));
        };
        // How far outside the side walls the end flaps stand; the lid goes over them.
        const offset = take('foldOffset', t, t, 2 * t);
        const grow = lockLidGrowth(t, offset);
        const lidHeight = take('lidDepth', Math.max(Math.round(D / 3), Math.min(params.measuredPaperPreset ? 10 : 25, D)), Math.min(Math.max(10, 8 * t), D), D);
        const room = lockSlitRoom(t, lidHeight);
        const tray = ([flap, tab, across, radius, top, slit]: FlapKey[], length: number, width: number, height: number) => {
            const side = Math.min(length, width);
            // The flaps of the back and front walls share a side wall: flap and tab take a quarter of it.
            const own = Math.round(side / 12);
            // A lid lower than its flap and tab are long has no room for the lock: a plain flap within its height instead.
            if (params.measuredPaperPreset && flap === 'lidCornerFlap' && Math.max(side / 4 - own, 4 * t, side * 0.08) + own > height) {
                take(flap, plainLockFlap(height), Math.min(5, height * 0.3), Math.max(height - offset, height * 0.5));
                for (const key of [tab, across, radius, top, slit]) take(key, 0, 0, 0);
                return;
            }
            const deep = take(tab, own, side * 0.04, side * 0.16);
            const shortest = Math.max(4 * t, side * 0.08);
            take(flap, Math.max(side / 4 - own, shortest) + own, shortest + deep, Math.max(shortest + deep, Math.min(side * 0.3 + deep, width * 0.47)));
            const tall = take(across, Math.min(50, height / 3), Math.min(8, height * 0.2), height * 0.7 - 2 * room);
            const roundest = Math.min(deep, tall * 0.8);
            const lower = take(radius, Math.min(Math.round(deep * 0.65), roundest), Math.min(1, deep * 0.2), roundest);
            const upper = Math.min(6, deep * 0.3, tall - lower);
            take(top, upper, Math.min(0.5, upper), Math.min(deep * 0.9, tall - lower));
            const bend = Math.min(9, (deep + 2 * t) * 0.35, (tall + 2 * room) * 0.3);
            take(slit, bend, Math.min(1, bend), Math.max(bend, Math.min((deep + 2 * t) * 0.5, (tall + 2 * room) * 0.45)));
        };
        tray(['cornerFlap', 'tab', 'lockLength', 'tabRadius', 'tabTopRadius', 'slitRadius'], L, W, D);
        tray(['lidCornerFlap', 'lidTab', 'lidTabWidth', 'lidTabRadius', 'lidTabTopRadius', 'lidSlitRadius'], L + grow.length, W + grow.width, lidHeight);
        take('bleed', 5, 0, 5);
    },
};

/* ------------------------------------------------------------------------------ easy flip top box */

/**
 * Pacdora 152210 (100.6 × 150.6 × 101.1 mm, 0.5 mm board); groups, order and codes are its own. It shows no
 * number on the sheet for the locks' main size: here that is the step in the hooks.
 */
const flipTopEasy: FlapSpec = {
    groups: () => [
        {
            key: 'wing',
            label: 'Interlocking flaps',
            size: 'wing',
            more: [
                size('D3', 'tab', 'Tuck strip height'),
                size('OF1', 'tabStep', 'Tuck strip overhang'),
                size('DR', 'tabRadius', 'Tuck strip radius'),
                size('KC', 'notchWidth', 'Slot width'),
                size('WR', 'tuckRadius', 'Base flap radius'),
                size('BR', 'baseRadius', 'Base corner radius'),
                size('RY', 'baseRaise', 'Base corner offset'),
            ],
        },
        { key: 'dustGap', label: 'Dust flap', size: 'dustGap', more: [size('R', 'dustRelief', 'Corner relief radius'), size('AS', 'dustFoot', 'Foot height')] },
        { key: 'wingNotch', label: 'Locking tabs and slots', size: 'wingNotch', more: [size('LR', 'wingRadius', 'Hook corner radius'), size('CR', 'cornerRadius', 'Dust flap radius')] },
        FOLD_LINE_OFFSET,
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const tenth = (v: number) => Math.round(v * 10) / 10;
        const half = L / 2;
        const strip = take('tab', Math.min(12, D * 0.3, half * 0.5), Math.min(4, D * 0.1, half * 0.2), Math.min(30, D * 0.45, half * 0.7));
        const measured = easy152210Stock(params);
        const stepStock = Math.round(t * 20 + 1e-6) / 20;
        const tabStep = measured ? Math.round((t <= 1 ? t : t / 2) * 10 + 1e-6) / 10 : t;
        take('tabStep', tabStep, 0, Math.max(tabStep, t));
        const ease = measured ? 2 : Math.min(2, (half - t) * 0.04);
        take('tabRadius', ease, Math.min(0.5, ease), Math.max(ease, Math.min(10, strip * 0.8)));
        take('foldOffset', measured ? (t < .345 ? 0 : t > 1.5 ? t - 1 : t) : t, 0, Math.max(t, 2));
        // Beside the side walls' end flaps and the hooks, and round the corners they meet the box's at.
        const free = Math.min(3.5, half * 0.1);
        const gap = take('dustGap', free, Math.min(free, 2.2 * t), Math.max(free, Math.min(8, half * 0.15)));
        take('dustRelief', 1.3 * t, 1.05 * t, Math.max(1.3 * t, Math.min(2.5 * t, (gap * gap + t * t) / (2 * gap))));
        const step = Math.min(3, half * 0.1) + t;
        const foot = take('dustFoot', step, Math.min(step, 3 * t), Math.max(step, Math.min(15, D * 0.12)));
        const round = take('baseRadius', t, 0.9 * t, 1.8 * t);
        take('baseRaise', 0.6 * t, 0, Math.min(round, 2 * round - 1.1 * t));
        // The hooks' board, from beside the side wall to the middle of the top.
        const wide = half - t - free;
        const hook = take('wing', tenth(W / 8), Math.min(4, W * 0.06), W * 0.3);
        take('notchWidth', Math.max(Math.min(2, W * 0.03), (measured ? 1.2 : 1.5) * t), Math.max(Math.min(1, W * 0.02), 1.1 * t), Math.max(W * 0.06, 2 * t));
        take('wingNotch', measured ? (t < 1 ? 9.55 : 0.09 * L + 0.5) - stepStock : L * 0.09, Math.min(1, wide * 0.05), wide * 0.35);
        const roundest = Math.min(hook * 0.4, wide * 0.2);
        take('wingRadius', measured ? 3.2 : Math.min(tenth(wide * 0.07), roundest), Math.min(0.5, roundest), roundest);
        const corner = Math.min(half, D) * 0.85 - Math.max(gap, foot);
        take('cornerRadius', Math.min(tenth(L / 4), corner), Math.min(1, corner), corner);
        const most = Math.min(half - 2 * t, D - 4 * t) * 0.95;
        take('tuckRadius', Math.min(tenth((L - 2 * t) / 8), most), Math.min(1, most), most);
        take('bleed', params.flapSizes?.standard && (t >= 1 || params.measuredEditorStock?.startsWith('corrugated-')) ? 5 : 3, 0, 5);
    },
};

/* ---------------------------------------------------------------------------- gift sleeve box */

/** Pacdora 128022 (200.6 × 110.6 × 51 mm, 0.5 mm board); groups, order and codes are its own. */
const giftSleeve: FlapSpec = {
    groups: () => [
        {
            key: 'wing',
            label: 'Interlocking flaps',
            size: 'wing',
            more: [
                size('BR3', 'hookRadius', 'Hook corner radius'),
                size('B3', 'hookHeight', 'Hook height'),
                size('BR', 'hookTopRadius', 'Outer corner radius'),
                size('BW', 'hookLength', 'Hook length'),
                size('BR2', 'slotRadius', 'Slot end radius'),
            ],
        },
        { key: 'outerLength', label: 'Sleeve', size: 'outerLength', more: [size('TW', 'outerWidth', 'Width'), size('TD', 'outerHeight', 'Height')] },
        { ...PACDORA_GLUE, label: 'Sleeve glue flap' },
        { key: 'tab', label: 'Folding bottom panel', size: 'tab', more: [size('CT', 'tabAngle', 'Side angle, long walls'), size('CX', 'tabStep', 'Setback, short walls')] },
        only('endFlap', 'Body folded flap length'),
        only('shoulder', 'Inner side panel width'),
        only('foldOffset', 'Fold offset'),
        BLEED,
    ],
    solve(params, field) {
        const { L, W, D, t } = dims(params);
        const row = giftSleeve128022Grade(params);
        const details: Partial<Record<FlapKey, number>> | undefined = row && { ...row.details, bleed: row.bleedMm };
        const take: TakeFlap = (key, base, min, max) => {
            const value = details?.[key];
            return value === undefined ? field(key, base, min, max)
                : field(key, value, Math.min(min, value), Math.max(max, value));
        };
        const short = Math.min(L, W);
        // The hollow in the walls: the gussets lie in the long ones, the hooked flaps in the short ones.
        const rim = take('shoulder', clamp(short * 0.1, Math.min(4 * t + 1, short * 0.1), 10), Math.min(4 * t + 1, short * 0.08), Math.min(30, short * 0.18));
        take('foldOffset', t, t, Math.max(t, Math.min(2 * t, rim - 2 * t)));
        // Out to the slot's mouth; its far side is at the middle of the box's width, and the hook goes on from there.
        const reach = W / 2 - rim;
        const middle = reach + (t + 0.1) / 2;
        const arm = take('wing', middle - Math.min(11.6, reach * 0.35), middle - reach * 0.6, middle - Math.min(2, reach * 0.1));
        const hook = take('hookLength', Math.min(15, reach * 0.4), Math.min(5, reach * 0.2), Math.min(40, reach * 0.8));
        const deep = (D - 4 * t) / 2;
        const own = deep - Math.min(6.5, deep * 0.27);
        const high = take('hookHeight', own, own * 0.5, deep * 0.95);
        const small = Math.min(3, hook / 3, high / 3);
        take('hookRadius', small, Math.min(0.5, small), Math.max(small, Math.min(hook, high) * 0.45));
        const large = Math.min(4, hook / 3, (high + deep) / 3);
        take('hookTopRadius', large, Math.min(0.5, large), Math.max(large, Math.min(hook * 0.9, 15, (high + deep) * 0.45)));
        const tip = Math.min(0.5, (middle - arm) / 4);
        take('slotRadius', tip, Math.min(0.2, tip), Math.max(tip, Math.min(3, (middle - arm) / 4)));
        const free = short - 2 * rim - 4 * t;
        const [tab, least, most] = [Math.min(15, free * 0.35), Math.min(4, free * 0.2), Math.min(30, free * 0.42)];
        take('tab', tab, least, most);
        take('tabStep', t, 0, Math.max(t, Math.min(5, free * 0.05)));
        const folded = take('endFlap', tab, least, most);
        take('tabAngle', 20, 0, Math.min(45, atan((L * 0.15) / folded)));
        const [room, tight, loose] = [Math.max(2, 4 * t), Math.max(1, 2 * t), Math.max(6, 8 * t)];
        const length = take('outerLength', L + room + t, L + tight, L + loose + t);
        take('outerWidth', W + room, W + tight, W + loose);
        const height = take('outerHeight', D + room, D + tight, D + loose);
        const glue = take('glue', Math.min(16, D * 0.8, W * 0.4), Math.min(6, D * 0.4), Math.min(40, height - 2 * t - 1, W * 0.6));
        take('glueAngle', 15, 0, endAngle(glue, length));
        take('bleed', 3, 0, 5);
    },
};

/** Sleeve food 128060 (DXF): end flap 20, inner wall D - t, finger flap 6 x 14, sleeve L + 1.5 + t, glue 16 at 15 degrees. Group sizes are settable and drawn; the rest are DXF sizes, read-only. */
const sleeveFood: FlapSpec = {
    groups: () => [
        { key: 'endFlap', label: 'Tray end flap', size: 'endFlap', more: [
            { key: 'innerWall', label: 'Inner end wall', readOnly: true },
            { key: 'holeSize', label: 'Finger flap length', readOnly: true },
            { key: 'slotWidth', label: 'Finger flap width', readOnly: true },
            { key: 'foldOffset', label: 'Fold offset', readOnly: true },
        ] },
        { key: 'outerLength', label: 'Sleeve length', size: 'outerLength', more: [
            { key: 'outerWidth', label: 'Sleeve top/bottom panel', readOnly: true },
            { key: 'outerHeight', label: 'Sleeve front panel', readOnly: true },
        ] },
        { ...PACDORA_GLUE, label: 'Sleeve glue flap' },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        take('endFlap', 20, 1, Math.max(20, Math.min(40, L / 2)));
        take('innerWall', D - t, D - t, D - t);
        take('holeSize', 14, 14, 14);
        take('slotWidth', 6, 6, 6);
        take('foldOffset', t, t, t);
        const length = take('outerLength', L + 1.5 + t, L + 0.5, L + 20);
        take('outerWidth', W + 1.5 + t, W + 1.5 + t, W + 1.5 + t);
        take('outerHeight', D + 1.75 + 0.5 * t, D + 1.75 + 0.5 * t, D + 1.75 + 0.5 * t);
        const glue = take('glue', 16, 1, Math.max(16, Math.min(40, W * 0.6)));
        take('glueAngle', 15, 0, endAngle(glue, length));
        take('bleed', 3, 0, 5);
    },
};

/* ---------------------------------------------------------------------- bakery box with window */

const bakery: FlapSpec = {
    groups: () => [
        {
            key: 'lidTab',
            label: 'Lid lock tab',
            size: 'lidTab',
            more: [
                { key: 'lidTabWidth', label: 'Width' },
                { key: 'lidTabRadius', label: 'Corner radius' },
            ],
        },
        only('liner', 'Lid liner flap'),
        {
            key: 'wing',
            label: 'Corner lock flaps',
            size: 'wing',
            more: [
                { key: 'wingNotch', label: 'Notch slope' },
                { key: 'wingRadius', label: 'Corner radius' },
            ],
        },
        { key: 'innerWall', label: 'Inner side flaps', size: 'innerWall', more: [{ key: 'innerChamfer', label: 'End chamfer' }] },
        { key: 'platform', label: 'Front platform', size: 'platform', more: [{ key: 'legAngle', label: 'Leg side angle' }] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const measured = bakery156221Flaps(params);
        const drop = take('platform', measured?.platform ?? D / 2 + 0.5, D * 0.4, D * 0.8);
        // The tab goes in behind the front wall, above the platform.
        const tab = take('lidTab', Math.min(25, D / 2 - 0.5), Math.min(10, D * 0.3), drop - 1);
        const width = take('lidTabWidth', Math.min(50, L * 0.25), Math.min(25, L * 0.15), L * 0.5);
        take('lidTabRadius', Math.min(8, width / 2 - 3.5, tab / 2), 0, Math.min(25, width / 2 - 3.5, tab * 0.6));
        // The liner goes round the window, 5/6 of the way down the lid.
        take('liner', measured?.liner ?? W - 1.5, Math.min(W - 1.5, W * 0.84 + 6.5), W - 1.5);
        // The wings' hooks: an ear past the middle of the side, behind a notch half the wall deep.
        const height = D - 4.3;
        const ear = take('wing', params.measuredPaperPreset ? W * 0.2 : Math.min(30, W * 0.2), Math.min(10, W * 0.1), Math.max(Math.min(60, W * 0.3), W * 0.2));
        take('wingNotch', Math.min(19.3, W * 0.13), Math.min(5, W * 0.04), Math.min(40, W * 0.25));
        take('wingRadius', Math.min(8, height / 4, ear / 2), 0, Math.min(25, height / 2 - 1, ear * 0.9));
        take('innerWall', measured?.innerWall ?? D - 1.3, D * 0.5, D - 1.3);
        take('innerChamfer', measured?.innerChamfer ?? 2.5, 0, Math.min(15, D * 0.3));
        // The legs are as long as the platform is high, and may not meet under it.
        const leg = D - 1.3 - drop;
        take('legAngle', 15, 0, Math.min(45, atan((W * 0.3) / leg)));
        take('bleed', measured?.bleed ?? bakery156221Board(params)?.bleedMm ?? 3, 0, 10);
    },
};

/* -------------------------------------------------------------------- cake box with a window */

const cakeGable: FlapSpec = {
    groups: () => [
        PACDORA_GLUE,
        {
            key: 'snapLock',
            label: 'Snap-lock bottom',
            size: 'notchDepth',
            more: [
                size('S1', 'shoulder', 'Shoulder width'),
                size('K3', 'sideTab', 'Side flap foot'),
                size('MT', 'lockOffset', 'Side flap setback'),
                size('MR', 'sideTabRadius', 'Corner radius'),
                size('MR1', 'tongueRadius', 'Tongue corner radius'),
                size('BR', 'baseRadius', 'Base corner radius'),
                size('RY', 'baseRaise', 'Base corner offset'),
            ],
        },
        {
            key: 'handle',
            label: 'Handle flap',
            size: 'ridge',
            more: [
                size('HR', 'hookRadius', 'Knob radius'),
                size('SW', 'handleWidth', 'Grip width'),
                size('SD', 'handleHeight', 'Grip height'),
                size('HT', 'tabAngle', 'Side angle'),
                size('R1', 'rootRadius', 'Knob root radius'),
                size('R', 'handleRadius', 'Grip corner radius'),
                size('SR', 'slitRadius', 'Corner relief radius'),
            ],
        },
        { key: 'ends', label: 'Handle mating side flaps', size: 'handleTop', more: [size('HR1', 'tabTopRadius', 'Top radius'), size('HX', 'slot', 'Slot width')] },
        only('closureAngle', 'Gable angle'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const row = cake11229001Row(params);
        const m = row && 'details' in row ? row.details : undefined;
        const board = Math.max(0.5, t);
        // The catalogue's box steps with its size as Pacdora's does; older designs keep the flaps they were drawn with.
        const stepped = !!params.measuredPaperPreset;
        const glue = take('glue', stepped ? glueStep(L + W) : clamp(W * 0.23, 10, 25), Math.min(8, W * 0.2), Math.max(Math.min(45, W * 0.45), stepped ? glueStep(L + W) : 0));
        take('glueAngle', Math.min(15, endAngle(glue, D)), 0, endAngle(glue, D));

        const notch = take('notchDepth', stepped ? cakeNotch(W) : W / 5, Math.min(6, W * 0.08), W * 0.4);
        const shoulder = take('shoulder', stepped ? Math.min(L / 4, W / 2) : L / 4, Math.min(L * 0.12, W / 2), L * 0.38);
        const room = L / 2 - shoulder - 0.5;
        const foot = take('sideTab', Math.min(stepped ? cakeNotch(W) : W / 5, room), Math.min(5, room * 0.5), room);
        const back = take('lockOffset', 0, 0, W * 0.15);
        const corner = 0.45 * Math.min(notch, foot, shoulder - board, W / 2 - back - board);
        take('sideTabRadius', Math.min(6, corner), 0, corner);
        take('tongueRadius', Math.min(6, 0.45 * notch), 0, 0.45 * notch);
        const round = take('baseRadius', m?.baseRadius ?? board, Math.min(m?.baseRadius ?? board, 0.8 * board), 1.8 * board);
        take('baseRaise', m?.baseRaise ?? 0.6 * board, 0, Math.min(1.2 * board, 0.95 * round));

        const gable = take('closureAngle', 30, 15, 45);
        const { rise } = cakeGableRoof(params, { closureAngle: gable, tabAngle: 0 });
        const steepest = Math.min(45, atan((L * 0.2) / rise));
        const angle = take('tabAngle', Math.min(35, steepest), Math.min(15, steepest), steepest);
        const ridge = L - 2 * rise * Math.tan(angle * DEG);
        const run = Math.tan(angle * DEG);
        // The handle narrows to its top along the ends, which lean against it.
        const high = take('ridge', stepped ? Math.min(cakeHandle(W, t), (0.42 * ridge) / run) : Math.min(W / 2, (0.3 * ridge) / run),
            Math.min(20, W * 0.3, (0.3 * ridge) / run), Math.min(W, ((stepped ? 0.42 : 0.36) * ridge) / run));
        const root = take('rootRadius', m?.rootRadius ?? 0.25, m ? 0 : 0.05, Math.max(1, m?.rootRadius ?? 0));
        // Its knobs are under its top, however far up they are.
        const most = (high * 0.97 - (2 * root + 1.214 * board) / run) / (2 / run + 1);
        const knob = take('hookRadius', m?.hookRadius ?? Math.min(0.2856 * high * run, most), most * 0.4, most);
        const deep = take('handleHeight', Math.round(high * 0.51), Math.min(12, high * 0.35), high * 0.72);
        const free = 2 * (ridge / 2 - Math.max(2 * knob + 2, deep * run) - Math.min(6, ridge * 0.06));
        const wide = take('handleWidth', Math.min(Math.round(L / 3), free), Math.min(30, free * 0.5), free);
        take('handleRadius', Math.min(9, deep * 0.35, wide * 0.35), 0, Math.min(deep, wide) * 0.48);
        take('slitRadius', m?.slitRadius ?? board, 0, 2 * board);

        const slotWidth = m?.slot ?? Math.max(3, 2 * t + 2);
        const slot = take('slot', slotWidth, Math.min(slotWidth, Math.max(1.5, 2 * t + 1)), Math.max(6, 2 * t + 5));
        take('handleTop', Math.min(20, high * 0.4), slot / 2 + 3, Math.max(slot / 2 + 3, Math.min(40, W * 0.4)));
        take('tabTopRadius', Math.max(Math.round(W * 0.164), slot / 2 + 3), slot / 2 + 3, Math.max(slot / 2 + 3, W * 0.3));
        take('bleed', row?.bleedMm ?? (stepped && params.measuredEditorStock?.startsWith('corrugated-') ? 5 : 3), 0, 10);
    },
};

/** Flip cover 151070: measurements correspond to its supplied reference sheet. */
const flipCover: FlapSpec = {
    groups: () => [
        { key: 'cornerFlap', label: 'Corner flaps', size: 'cornerFlap', more: [
            { key: 'innerWall', label: 'Corner flap width' }, { key: 'dustGap', label: 'Side gap' },
            { key: 'dustRadius', label: 'Corner relief radius' }, { key: 'tuckGap', label: 'End gap' },
        ] },
        { key: 'tuck', label: 'Tuck flap', size: 'tuck', more: [{ key: 'tuckRadius', label: 'Corner radius' }] },
        { key: 'mailerLockCount', label: 'Locking tabs', size: 'mailerLockCount', more: [
            { key: 'mailerSlotWidth', label: 'Slot depth' }, { key: 'slot', label: 'Slot width' },
            { key: 'wingRadius', label: 'Side flap corner radius' }, { key: 'lockSpacing', label: 'Slot centre spacing' },
            { key: 'mailerInnerSetback', label: 'Corner flap setback' },
        ] },
        only('dust', 'Dust flap length'), only('foldOffset', 'Fold offset'), only('dustAngle', 'Side panel angle'), BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        // The catalogue's box keeps its front flaps by the height, whatever its width.
        const own = params.flipCoverSequence151070 ? 2 * D + 8 : W * (112 / 205.5);
        const corner = take('cornerFlap', own, Math.max(D + 2, 10), Math.max(D + 2, W * 0.9, own));
        take('innerWall', D, 3, Math.max(3, D * 2));
        const profile = flipCoverProfile(params);
        const nx = take('dustGap', profile?.gap ?? 3, 0.5, Math.min(10, D / 4));
        const relief = params.flapSizes?.dustRadius;
        const requested = typeof relief === 'number' ? relief * (params.unit === 'in' ? 25.4 : 1) : profile?.radius ?? Math.min(1.5, Math.round(t * 20) / 20);
        const ny = take('tuckGap', profile?.gap ?? Math.max(3, 2 * requested), 0.5, Math.min(10, corner / 4));
        take('dustRadius', Math.min(requested, ny / 2), 0, Math.min(nx, ny / 2, D / 4));
        const tuck = take('tuck', D / 2, 3, Math.max(3, Math.min(W / 2, D)));
        take('tuckRadius', 10, 0, Math.max(0, Math.min(tuck / 2, L / 4)));
        take('mailerLockCount', 2, 2, 2);
        // Defaults follow the measured rim, including 0.5 mm paper slots
        // and the 15 mm A-flute slot. Preserve the historical cap for shallow boxes.
        const cap = Math.max(1, Math.min(6, D / 3));
        const measuredSlot = Math.min(5, cap) * flipCoverRim(t) / 5;
        const slotDepth = take('mailerSlotWidth', measuredSlot, Math.min(1, measuredSlot), Math.max(cap, measuredSlot));
        const slot = take('slot', L * (60 / 302), 3, Math.max(3, L / 3));
        take('wingRadius', 10, 0, Math.max(0, Math.min(20, D / 2, slot / 2)));
        take('lockSpacing', L * (120 / 302), slot + 2, Math.max(slot + 2, L - slot - 2));
        take('mailerInnerSetback', profile?.lidInset ?? t, 0, Math.min(slotDepth, D / 4));
        const dust = params.flipCoverSequence151070 ? clamp(Math.round(L / 15), 15, 30) : 20;
        take('dust', dust, 3, Math.max(3, Math.min(80, W / 3), dust));
        take('foldOffset', profile?.lidInset ?? t, 0, Math.min(10, (D - ny) / 2));
        take('dustAngle', 45, 0, 75);
        take('bleed', 5, 0, 15);
    },
};

const flipTopHandle: FlapSpec = {
    // Pacdora 156200 offers no flap sizes of its own; these are ours, starting at what its drawings
    // give at every size and board (flipTopHandle156200Rules.ts). Min and max are local editor bounds.
    groups: () => [
        { key: 'handleWidth', label: 'Handle', size: 'handleWidth', more: [
            { key: 'handleHeight', label: 'Handle length' },
            { key: 'hangHoleWidth', label: 'Hand hole width' },
            { key: 'hangHoleHeight', label: 'Hand hole height' },
            { key: 'slotHeight', label: 'Lid slot height' },
        ] },
        { key: 'tuck', label: 'Lock tab', size: 'tuck', more: [{ key: 'lidTabWidth', label: 'Lock tab width' }] },
        only('cornerFlap', 'Corner flap reach'),
        only('dust', 'Side rim flap'),
        only('innerWall', 'Front inner panel'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const own = flipTopHandle156200Sizes(L, W, D, t);
        take('handleWidth', own.handleWidth, 40, Math.max(40, L - 20));
        take('handleHeight', own.handleHeight, Math.min(40, own.handleHeight), Math.max(own.handleHeight, D * 1.6));
        take('hangHoleWidth', own.hangHoleWidth, 20, Math.max(20, own.handleWidth - 10));
        take('hangHoleHeight', own.hangHoleHeight, 10, 80);
        take('slotHeight', own.slotHeight, 2, 24);
        take('tuck', own.tuck, 5, Math.max(5, Math.min(60, D)));
        take('lidTabWidth', own.lidTabWidth, 10, Math.max(10, L * 0.6));
        take('cornerFlap', own.cornerFlap, Math.min(10, own.cornerFlap), Math.max(10, own.cornerFlap, Math.min(W * 0.6, D + 20)));
        take('dust', own.dust, 5, Math.max(5, Math.min(80, W / 3)));
        take('innerWall', own.innerWall, 10, Math.max(10, D));
        // Bleed measured 5 mm on corrugated and on paper t=0.27/0.35
        // (DXFs 2026-12-28), not the usual paper 3 mm.
        take('bleed', 5, 0, 15);
    },
};

const buckleLockMailer: FlapSpec = {
    // Pacdora 156410 has no Details: these are the sizes its own drawing has at the size and board (knife-156410.json).
    groups: () => [
        only('wing', 'Buckle wing'),
        only('cornerFlap', 'Corner flap reach'),
        { key: 'lidDepth', label: 'Lid', size: 'lidDepth', more: [{ key: 'lidFlap', label: 'Lid side flap' }] },
        { key: 'tuck', label: 'Lock tab', size: 'tuck', more: [
            { key: 'lidTabWidth', label: 'Lock tab width' },
            { key: 'slotLength', label: 'Lock slot length' },
            { key: 'slotHeight', label: 'Lock slot height' },
        ] },
        only('innerWall', 'Front inner panel'),
        only('foldOffset', 'Spine width'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const own = buckleLockFlaps(L, W, D, t, params.askedBoard === undefined ? t : toMm(params.askedBoard, params.unit));
        take('wing', own.wing, Math.min(25, own.wing), Math.max(own.wing, D + 40));
        take('cornerFlap', own.cornerFlap, Math.min(own.cornerFlap, W * 0.4), Math.max(own.cornerFlap, W * 0.95));
        take('lidDepth', own.lidDepth, Math.min(own.lidDepth, W * 0.5), W + 20);
        take('lidFlap', own.lidFlap, Math.min(own.lidFlap, 15), Math.max(own.lidFlap, 40));
        take('tuck', own.tuck, 5, Math.max(own.tuck, D * 0.8));
        take('lidTabWidth', own.lidTabWidth, 10, Math.max(own.lidTabWidth, L - 30));
        take('slotLength', own.slotLength, 10, Math.max(own.slotLength, L - 30));
        take('slotHeight', own.slotHeight, Math.min(own.slotHeight, 0.4), Math.max(own.slotHeight, 4));
        take('innerWall', own.innerWall, Math.min(own.innerWall, 10), Math.max(10, D));
        take('foldOffset', own.foldOffset, 3, 30);
        // Bleed 5 mm on kraft and corrugated alike (DXFs t 0.2/0.8/1.5/3).
        take('bleed', 5, 0, 15);
    },
};

const ampoule: FlapSpec = {
    groups: () => [
        { key: 'glue', label: 'Glue flap', size: 'glue', more: [{ key: 'glueAngle', label: 'End taper angle' }] },
        { key: 'tuck', label: 'Tuck flap depth', size: 'tuck', more: [
            { key: 'lock', label: 'Shoulder cut length' }, { key: 'tuckRadius', label: 'Outer corner radius' },
            { key: 'tuckAngle', label: 'Side taper angle' }, { key: 'tuckGap', label: 'Side inset' },
            { key: 'lockOffset', label: 'Shoulder drop' }, { key: 'lockNotch', label: 'Notch depth' },
            { key: 'lockRadius', label: 'Notch corner radius' },
        ] },
        { key: 'dust', label: 'Dust flap depth', size: 'dust', more: [
            { key: 'dustRadius', label: 'Outer corner radius' }, { key: 'dustAngle', label: 'Outer side taper angle' },
            { key: 'dustGap', label: 'Outer side inset' }, { key: 'dustFoot', label: 'Outer side foot height' },
            { key: 'dustShoulderWidth', label: 'Outer shoulder width' }, { key: 'dustShoulderHeight', label: 'Outer shoulder height' },
            { key: 'dustLidGap', label: 'Lid-side foot inset' }, { key: 'dustLidTop', label: 'Lid-side top inset' },
            { key: 'dustLidFoot', label: 'Lid-side foot height' }, { key: 'dustRelief', label: 'Lid-side corner relief' },
            { key: 'dustOffset', label: 'Flap crease offset' },
        ] },
        { key: 'tab', label: 'Snap-lock notch depth', size: 'tab', more: [
            { key: 'ampouleSlots', label: 'Additional locking slots' }, { key: 'autoStep', label: 'Side flap step height' },
            { key: 'autoAngle', label: 'Lock tongue taper angle' }, { key: 'autoRadius', label: 'Notch corner radius' },
            { key: 'autoTabRadius', label: 'Side flap corner radius' }, { key: 'autoRelief', label: 'Side flap crease relief' },
        ] },
        { key: 'thumbWidth', label: 'Thumb cut width', size: 'thumbWidth', more: [{ key: 'thumbDepth', label: 'Thumb cut depth' }, { key: 'notchWidth', label: 'Thumb cut centre from side' }] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const glue = take('glue', Math.min(13, W * 0.34), 2, Math.max(2, Math.min(25, W * 0.5)));
        take('glueAngle', 15, 0, Math.min(45, Math.atan(D * 0.35 / glue) * 180 / Math.PI));
        const tuck = take('tuck', 11, 3, Math.max(3, Math.min(W, 30)));
        take('lock', 6, 1, Math.max(1, Math.min(15, L / 4)));
        take('tuckRadius', Math.min(6, Math.max(0, tuck - 0.5)), 0, Math.max(0, Math.min(tuck - 0.5, L / 3)));
        take('tuckAngle', 0, 0, 15); take('tuckGap', 0.5, 0, Math.min(3, L / 12));
        take('lockOffset', 0.75, 0, Math.min(3, tuck / 4)); take('lockNotch', 0.5, 0, Math.min(3, tuck / 4));
        take('lockRadius', 0.5, 0, Math.min(2, tuck / 6));
        const dust = take('dust', Math.min(22, W * 0.8), 5, Math.max(5, W));
        take('dustRadius', Math.min(6, dust / 3), 0, Math.max(0, Math.min(dust / 2, W / 5)));
        take('dustAngle', 13, 0, 30);
        take('dustGap', 0.3, 0, Math.min(3, W / 10));
        take('dustFoot', Math.min(4, dust / 4), 0, Math.min(10, dust / 2));
        take('dustShoulderWidth', Math.min(3, W / 8), 0, Math.min(8, W / 4));
        take('dustShoulderHeight', Math.min(3, dust / 6), 0, Math.min(8, dust / 3));
        take('dustLidGap', Math.min(3.5, W / 8), 0, Math.min(8, W / 4));
        take('dustLidTop', Math.min(4.5, W / 7), 0, Math.min(10, W / 3));
        take('dustLidFoot', Math.min(3.5, dust / 6), 0, Math.min(8, dust / 3));
        take('dustRelief', 0.65, 0, Math.min(2, W / 10));
        take('dustOffset', 0.5, 0, Math.min(2, D / 10));
        take('tab', Math.min(12, W * 0.45), 2, Math.max(2, W * 0.7));
        take('autoStep', Math.min(6, W / 4), 1, Math.max(1, Math.min(12, W / 3)));
        take('ampouleSlots', 0, 0, 2); take('autoAngle', 0, 0, 15);
        take('autoRadius', 3, 0, Math.min(6, W / 6)); take('autoTabRadius', 0.5, 0, Math.min(2, W / 12));
        take('autoRelief', 0.3, 0, Math.min(2, W / 12));
        const thumb = take('thumbWidth', Math.min(18, L * 0.6), 3, Math.max(3, L * 0.8));
        take('thumbDepth', Math.min(9, thumb / 2), 1, Math.max(1, thumb / 2));
        take('notchWidth', L / 2, thumb / 2, Math.max(thumb / 2, L - thumb / 2));
        take('bleed', 3, 0, 10);
    },
};

/* ------------------------------------------------------------------------ inserts / dividers supports */

/** Pacdora 310140 (200.6 × 100.6 × 50.3 mm, 0.5 mm board); groups, order and codes are its own. */
const insertSupport: FlapSpec = {
    groups: () => [
        { key: 'pocketDepth', label: 'Liner body', size: 'pocketDepth', more: [size('Y1', 'pocketDepthRight', 'Long side depth'), size('R', 'relief', 'Corner relief radius')] },
        { key: 'linerAngle', label: 'Long-edge cushioning flaps', size: 'linerAngle', more: [size('R2', 'wallRadius', 'Corner radius')] },
        { key: 'tabAngle', label: 'Short-edge cushioning flaps', size: 'tabAngle', more: [size('R1', 'cornerRadius', 'Corner radius')] },
        { key: 'holeSize', label: 'Liner locating holes', size: 'holeSize', more: [size('Y', 'slotWidth', 'Width')] },
        only('tab', 'Support tab height'),
        only('thumbRadius', 'Thumb notch radius'),
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D: H, t } = dims(params);
        const profile = support310140Row(params);
        // Every measured 310140 stock, paper and corrugated alike, has
        // full-caliper relief arcs (relief = t, up to the 4 mm BE/C rows),
        // so the parametric limit follows the board, not a 3 mm cap.
        take('relief', t, 0, Math.min(Math.max(3, t), H / 10));
        // The walls lean in from their creases and round off at the foot.
        const lean = take('linerAngle', 10, 0, 30);
        take('wallRadius', Math.min(10, H * 0.3, L * 0.1), 0, Math.min(H * 0.6, L / 2 - H * Math.tan((lean * Math.PI) / 180) - 1));
        const leanShort = take('tabAngle', 10, 0, 30);
        take('cornerRadius', Math.min(10, H * 0.3, W * 0.15), 0, Math.min(H * 0.6, W / 2 - H * Math.tan((leanShort * Math.PI) / 180) - 1));
        // The shelf under the top, as high as the support tab; the pocket's sides rest on it.
        // Pacdora 310140 re-inspection 2026-12-31: tab is H/2 uncapped
        // (25 at H50.3 default, 75 at 400x300x150 sheet 700x1049);
        // the old 25 cap gave 949 height at the large size.
        const tab = take('tab', Math.floor(H / 2), Math.min(5, H / 4), Math.max(Math.min(5, H / 4), H - t - 5));
        const length = take('holeSize', Math.round((L * 2) / 3), Math.min(20, L / 4), L - 10);
        const width = take('slotWidth', Math.min(length / 2, W - 10), Math.min(10, W / 4), W - 10);
        const reach = Math.max(1, H - t - tab);
        take('pocketDepth', Math.min(reach, length / 2 - 2), 1, Math.max(1, length / 2 - 2));
        take('pocketDepthRight', Math.min(reach, width / 2 - 2), 1, Math.max(1, width / 2 - 2));
        take('thumbRadius', Math.min(7.5, length / 8), 0, Math.min(20, length / 4));
        // Measured rows: 3 mm on paper, 5 mm on corrugated. The same
        // split holds parametrically (custom corrugated mid-thickness
        // included), so do not fall back to paper bleed off-profile.
        take('bleed', profile?.bleedMm ?? bleedFor(params, t), 0, 10);
    },
};

/** Pacdora 110430 tuck end bottle box: groups/order/codes are its Details tab. */
const tuckBottle110430: FlapSpec = {
    groups: () => [
        { key: 'glue', label: 'Glue flap', size: 'glue', more: [size('GT', 'bottleGT', 'Glue end offset')] },
        { key: 'bottleC', label: 'Tuck flap and lock', size: 'bottleC', more: [
            size('E', 'bottleE', 'Lock tick length'), size('CR', 'bottleCR', 'Tuck corner radius'),
            size('CX', 'bottleCX', 'Tuck tip inset'), size('Y', 'bottleY', 'Lock shoulder step')] },
        { key: 'bottleB1', label: 'Auto-lock bottom', size: 'bottleB1', more: [
            size('BT', 'bottleBT', 'Main flap taper'), size('BY1', 'bottleBY1', 'Diagonal fold inset'),
            size('BR1', 'bottleBR1', 'Main flap corner radius'), size('BX1', 'bottleBX1', 'Root offset'),
            size('BX2', 'bottleBX2', 'Lock notch offset'), size('BT2', 'bottleBT2', 'Minor flap end'),
            size('BR', 'bottleBR', 'Minor root radius'), size('SA', 'bottleSA', 'Lock clearance'),
            size('NX', 'bottleNX', 'Notch step'), size('R', 'bottleR', 'Root radius'),
            size('BT3', 'bottleBT3', 'Side taper'), size('BT4', 'bottleBT4', 'Diagonal fold extent')] },
        { key: 'bottleD1', label: 'Liner', size: 'bottleD1', more: [
            size('W2', 'bottleW2', 'Holder depth'), size('R1', 'bottleR1', 'Neck hole radius'),
            size('R2', 'bottleR2', 'Holder corner radius'), size('R3', 'bottleR3', 'Crease circle radius')] },
        { key: 'bottleA', label: 'Closure side flaps', size: 'bottleA', more: [
            size('ATT', 'bottleATT', 'Side flap taper'), size('AR', 'bottleAR', 'Side flap radius')] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D: H, t } = dims(params);
        const d = tuck110430FlapDefaults(L, W, H, t, params.measuredEditorStock ?? '');
        take('glue', d.glue, 3, Math.max(16, W / 2));
        take('bottleGT', d.bottleGT, 0, Math.max(10, H / 4));
        take('bottleC', d.bottleC, 3, Math.max(18, W));
        take('bottleE', d.bottleE, 0, Math.max(8, W / 4));
        take('bottleCR', d.bottleCR, 0, Math.max(9, W / 3));
        take('bottleCX', d.bottleCX, 0, 5);
        take('bottleY', d.bottleY, 0, 10);
        take('bottleB1', d.bottleB1, 0, Math.max(18, W / 2));
        take('bottleBT', d.bottleBT, 0, 20);
        take('bottleBY1', d.bottleBY1, 0, 20);
        take('bottleBR1', d.bottleBR1, 0, 20);
        take('bottleBX1', d.bottleBX1, 0, 5);
        take('bottleBX2', d.bottleBX2, 0, 30);
        take('bottleBT2', d.bottleBT2, 0, Math.max(30, W));
        take('bottleBR', d.bottleBR, 0, 5);
        take('bottleSA', d.bottleSA, 0, 3);
        take('bottleNX', d.bottleNX, 0, 15);
        take('bottleR', d.bottleR, 0, 5);
        take('bottleBT3', d.bottleBT3, 0, 20);
        take('bottleBT4', d.bottleBT4, 0, Math.max(50, L));
        take('bottleD1', d.bottleD1, 0, Math.max(24, H / 3));
        take('bottleW2', d.bottleW2, 5, Math.max(84, W));
        take('bottleR1', d.bottleR1, 1, Math.max(17, W / 2));
        take('bottleR2', d.bottleR2, 0, Math.max(15, W / 2));
        take('bottleR3', d.bottleR3, 1, Math.max(27, W / 2));
        take('bottleA', d.bottleA, 5, Math.max(40, d.bottleW2 + d.bottleD1));
        take('bottleATT', d.bottleATT, 0, 20);
        take('bottleAR', d.bottleAR, 0, 25);
        take('bleed', d.bleed, 0, 15);
    },
};


/** Pacdora 158230 flip-top lock: groups/order/codes are its Details tab, labels/bounds as on tuck 110430. */
const flipTop158230: FlapSpec = {
    groups: () => [
        { key: 'lidW2', label: 'Lid', size: 'lidW2', more: [
            size('D1', 'lidD1', 'Lid depth'), size('L2', 'lidL2', 'Lid side flap'),
            size('D6', 'lidD6', 'Tongue fold')] },
        { key: 'windowX', label: 'Window', size: 'windowX', more: [
            size('Y', 'windowY', 'Window top offset'), size('T', 'windowT', 'Window angle'),
            size('R', 'windowR', 'Window corner radius')] },
        { key: 'tabD2', label: 'Lid tabs and slots', size: 'tabD2', more: [
            size('D3', 'tabD3', 'Tab width'), size('D4', 'tabD4', 'Slot width')] },
        { key: 'tuckC', label: 'Tuck flap and lock', size: 'tuckC', more: [
            size('E', 'tuckE', 'Lock tick length'), size('CX', 'tuckCX', 'Tuck tip inset'),
            size('Y1', 'tuckY1', 'Lock shoulder step'), size('Y2', 'tuckY2', 'Lock root step'),
            size('CR1', 'tuckCR1', 'Slit tick radius'), size('CR', 'tuckCR', 'Tuck corner radius'),
            size('CT', 'tuckCT', 'Tuck taper')] },
        { key: 'dustA', label: 'Dust flap', size: 'dustA', more: [
            size('AX', 'dustAX', 'Dust side inset'), size('AS', 'dustAS', 'Dust slot inset'),
            size('S', 'dustS', 'Dust slot length'), size('NX', 'dustNX', 'Notch step'),
            size('NY', 'dustNY', 'Notch depth'), size('AR', 'dustAR', 'Dust corner radius'),
            size('AX1', 'dustAX1', 'Dust root offset'), size('ATT', 'dustATT', 'Dust taper'),
            size('R', 'dustR', 'Root radius')] },
        { key: 'easyX1', label: 'Easy-fold cuts', size: 'easyX1', more: [
            size('X2', 'easyX2', 'Cut spacing'), size('offset', 'easyOffset', 'Fold-line offset')] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D: H, t } = dims(params);
        const d = flipTop158230FlapDefaults(L, W, H, t);
        take('lidW2', d.lidW2, 1, Math.max(12, W + 5));
        take('lidD1', d.lidD1, 0, Math.max(24, H / 2));
        take('lidL2', d.lidL2, 0, Math.max(12, L / 2));
        take('lidD6', d.lidD6, 0, Math.max(12, L / 3));
        take('windowX', d.windowX, 0, Math.max(36, L));
        take('windowY', d.windowY, 0, Math.max(28, H / 2));
        take('windowT', d.windowT, 0, 45);
        take('windowR', d.windowR, 0, Math.max(5, L / 8));
        take('tabD2', d.tabD2, 0, Math.max(8, H / 6));
        take('tabD3', d.tabD3, 0, 20);
        take('tabD4', d.tabD4, 0, 10);
        take('tuckC', d.tuckC, 0, Math.max(14, W + 10));
        take('tuckE', d.tuckE, 0, Math.max(8, L / 6));
        take('tuckCX', d.tuckCX, 0, 5);
        take('tuckY1', d.tuckY1, 0, 5);
        take('tuckY2', d.tuckY2, 0, 5);
        take('tuckCR1', d.tuckCR1, 0, 5);
        take('tuckCR', d.tuckCR, 0, Math.max(8, L / 6));
        take('tuckCT', d.tuckCT, 0, 20);
        take('dustA', d.dustA, 0, Math.max(14, L / 2));
        take('dustAX', d.dustAX, 0, 10);
        take('dustAS', d.dustAS, 0, 10);
        take('dustS', d.dustS, 0, 20);
        take('dustNX', d.dustNX, 0, 15);
        take('dustNY', d.dustNY, 0, 15);
        take('dustAR', d.dustAR, 0, 25);
        take('dustAX1', d.dustAX1, 0, 5);
        take('dustATT', d.dustATT, 0, 20);
        take('dustR', d.dustR, 0, 5);
        take('easyX1', d.easyX1, 0, 20);
        take('easyX2', d.easyX2, 0, 20);
        take('easyOffset', d.easyOffset, 0, 5);
        take('bleed', d.bleed ?? 3, 0, 15);
    },
};

/* ------------------------------------------------------------------------------------------- */

/**
 * Pacdora 150040 FEFCO 0421: the page's own Details fields and codes with their defaults, min and max, fitted to
 * its project/knife answers of 2026-12-30 (docs/pacdora-reverse-engineering/fefco-0421-150040.md). Pacdora has no field for the lid and its
 * tuck; those are ours, as are the older keys that are only read from saved designs (cornerFlap, tab, slotWidth).
 */
const fefco0421_150040: FlapSpec = {
    groups: () => [
        { key: 'mailerCorner', label: 'Corner dust flap', size: 'mailerCorner', more: [
            size('NX', 'mailerCornerSetback', 'Gap to end wall'), size('NY', 'dustShoulderHeight', 'Gap slope height'),
            size('R', 'mailerCornerRadius', 'Gap radius'), size('R1', 'relief', 'Lid crease end radius')] },
        { key: 'lidDepth', label: 'Lid', size: 'lidDepth', more: [] },
        { key: 'tuck', label: 'Lid tuck flap', size: 'tuck', more: [size('GR', 'tuckRadius', 'Corner radius')] },
        { key: 'mailerInner', label: 'Inner end wall', size: 'mailerInner', more: [
            size('D2', 'innerBody', 'Height before tabs'), size('SX', 'mailerInnerSetback', 'End setback')] },
        { key: 'mailerLockCount', label: 'Lock tabs and slots', size: 'mailerLockCount', more: [
            size('SW', 'slotLength', 'Slot length'), size('SP', 'mailerSlotPitch', 'Slot spacing'),
            size('SW1', 'lidTabWidth', 'Tab width'), size('CR', 'slotRadius', 'Slot corner radius')] },
        { key: 'foldOffset', label: 'End rim and slot depth', size: 'foldOffset', more: [] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D: entered, t: board } = dims(params), D = Math.min(entered, L), t = fefco0421Drawn(board, L, W, D), b = fefco0421Board(t, board);
        const cents = (v: number) => Math.round(v * 100 + 1e-6) / 100;
        const mid = (v: number) => Math.round(v * 20 + 1e-6) / 20;
        const [least, most] = [Math.max(10, Math.round(W / 15)), Math.max(10, Math.floor(Math.min(W / 2, 2 * D) + 1e-6))];
        // Designs saved before 2026-12-30 hold the flap without its first two boards, and the tab's length.
        const corner = Math.max(10, Math.min(Math.round(W * 0.4), Math.floor(2 * D + 1e-6)));
        const old = take('cornerFlap', corner - 2 * t, least - 2 * t, most - 2 * t);
        take('mailerCorner', old + 2 * t, least, most);
        const gap = take('mailerCornerSetback', b.setback, Math.min(3, b.setback), t >= 3 ? 6 : 3);
        take('mailerCornerRadius', b.relief, 0, Math.min(b.relief, gap / 2));
        take('dustShoulderHeight', b.slope, b.hingeInset, t <= 0.5 ? 3 : t < 3 ? 5 : Math.ceil(1.5 * b.steps));
        take('relief', b.root, Math.min(b.root, mid(t / 2)), t);
        take('lidDepth', W - t, W * 0.5, W + Math.max(10, 4 * t));
        const tuck = take('tuck', D - Math.ceil(t * 20 - 1e-9) / 20, 5, Math.max(10, D));
        take('tuckRadius', Math.min(15, Math.round(tuck / 4)), 0, Math.round(Math.min(tuck / 2, L / 3)));
        const inner = D + b.reach;
        const body = take('innerBody', D - 1.5 * b.wall, D - 1.5 * b.wall, D - b.wall);
        const tab = take('tab', inner - body, inner - body, inner + 1 - body);
        take('mailerInner', body + tab, inner, inner + 1);
        take('mailerInnerSetback', b.inset, Math.min(b.inset, t < 0.4 ? 0 : Math.max(0.5, b.steps / 2)), mid(Math.round(t * 10 + 1e-6) / 10));
        const count = Math.round(take('mailerLockCount', fefco0421Locks(W), 1, W < 40 ? 1 : W <= 100 ? 3 : 5));
        const own = count === 1 ? Math.round(W * 0.4) : Math.round(W / (2 * count + 1) + (count === 3 ? W * 0.2 - W / 7 : 0));
        const length = count === 1
            ? take('slotLength', own, Math.round(W * 0.3), Math.round(W * 0.7))
            : take('slotLength', own, Math.round(W / (3 * count)), Math.round((2 * W) / (3 * count)));
        const room = count === 1 ? W : count === 2 ? Math.round(0.8 * W - length) : Math.round(0.75 * (W - length) + 1e-6) / 2;
        take('mailerSlotPitch', count === 1 ? W : Math.min(2 * length, Math.max(length, room)), count === 1 ? W : length, room);
        take('lidTabWidth', length - 1, length - 2, length);
        const rim = take('foldOffset', b.rim, cents(b.thin ? 1.5 * t : Math.max(2, 1.5 * t)), Math.max(10, 3 * t));
        const depth = take('slotWidth', rim, 0.1, Math.max(10, 3 * t));
        take('slotRadius', depth / 2, 0, depth / 2);
        // The stock decides the bleed, not the construction flag, which stays 'corrugated' after a paper pick.
        take('bleed', (params.measuredEditorStock ? params.measuredEditorStock.startsWith('corrugated-') : params.construction === 'corrugated' || t > 0.8) ? 5 : 3, 0, 15);
    },
};

/**
 * Pacdora 150020 FEFCO 0429: the page's own Details fields and codes (read 2026-12-30), their defaults fitted to
 * its DXFs, and their min and max to its project/knife answers
 * (docs/pacdora-reverse-engineering/fefco-0429-150020.md). With three lock tabs Pacdora gives no slot length.
 */
const fefco0429_150020: FlapSpec = {
    groups: () => [
        { key: 'mailerCorner', label: 'Corner flaps', size: 'mailerCorner', more: [
            size('NX', 'mailerCornerSetback', 'Gap to end wall'), size('R', 'mailerCornerRadius', 'Gap radius')] },
        { key: 'mailerLockCount', label: 'Locking tabs and slots', size: 'mailerLockCount', more: [
            size('SW', 'mailerSlotLength', 'Slot length'), size('SP', 'mailerSlotPitch', 'Slot spacing'),
            size('SW1', 'tab', 'Tab width'), size('CR', 'mailerSlotWidth', 'Slot end radius')] },
        { key: 'mailerInner', label: 'Inner side panels', size: 'mailerInner', more: [
            size('D2', 'mailerInnerBody', 'Height before tabs'), size('SX', 'mailerInnerSetback', 'End setback')] },
        { key: 'mailerLidSide', label: 'Lid side flaps', size: 'mailerLidSide', more: [
            size('MT', 'mailerLidAngle', 'Side angle'), size('MR', 'mailerLidRadius', 'Corner radius'),
            size('MOF', 'mailerLidRelief', 'Front setback'), size('R1', 'relief', 'Wall root radius'),
            size('R2', 'innerRelief', 'Flap root radius')] },
        { key: 'mailerFront', label: 'Lid front flap', size: 'mailerFront', more: [
            size('MR1', 'mailerFrontRadius', 'Corner radius'), size('MT1', 'tuckAngle', 'Side angle')] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t: board } = dims(params), b = fefco0429Board(board, L, W, D), t = b.t;
        const down = (v: number) => Math.floor(v * 2 + 1e-6) / 2;
        const even = (v: number) => 2 * Math.floor(v / 2 + 1e-6);
        const lid = L - 2 * b.slot, flap = Math.max(1, down(D - t));
        take('mailerCorner', fefco0429Corner(W, D), Math.max(10, Math.round(W / 15)), Math.floor(Math.min(W / 2, 2 * D) + 1e-6));
        const gap = take('mailerCornerSetback', b.setback, Math.min(3, b.setback), t >= 3 ? 6 : 3);
        take('mailerCornerRadius', b.relief, 0, Math.min(b.relief, gap / 2));
        const count = Math.round(take('mailerLockCount', fefco0429Locks(W), 1, W < 45 ? 1 : W <= 100 ? 3 : 5));
        const slots = count === 1 ? Math.round(W * 0.4) : Math.round(W / (2 * count + 1));
        const length = count === 1
            ? take('mailerSlotLength', slots, Math.round(W * 0.3), Math.round(W * 0.7))
            : take('mailerSlotLength', slots, Math.round(W / (3 * count)), Math.round((2 * W) / (3 * count)));
        const room = count === 1 ? W : count === 2 ? Math.round(W) - 2 * length
            : (Math.round(W) - Math.round((12 * W) / 35) - (length - slots)) / 2;
        take('mailerSlotPitch', count === 1 ? W : Math.min(2 * length, Math.max(length, room)), count === 1 ? W : length, room);
        take('tab', length - 1, length - 2, length);
        // CR on Pacdora: half the slot's width.
        const slotEnd = Math.min(b.slot, length) / 2;
        take('mailerSlotWidth', slotEnd, 0, slotEnd);
        const inner = take('mailerInner', D + b.reach, D + b.reach, D + b.reach + 1);
        take('mailerInnerBody', D - 1.5 * b.wall, D - 1.5 * b.wall, Math.min(inner, D - b.wall));
        take('mailerInnerSetback', b.inset, b.insetMin, Math.round(t * 10) / 10);
        const side = take('mailerLidSide', Math.min(flap, W / 2), Math.min(t < 0.85 ? 10 : 15, flap, W / 2), Math.min(flap, W / 2));
        const half = (W - t) / 2;
        const angle = take('mailerLidAngle', 20, 1 + (Math.asin(Math.min(1, side / (2 * half))) * 90) / Math.PI, even(atan(half / side)));
        take('mailerLidRelief', t, 0, t);
        take('mailerLidRadius', Math.min(15, side / 2, Math.round((W - t) / 10)), 0, Math.max(0, Math.min(side / 2, (half - side * Math.tan(angle * DEG)) / 2)));
        const least = Math.min(0.75, b.root);
        take('relief', b.root, least, Math.max(least, b.slot - b.back));
        take('innerRelief', b.ear, Math.min(0.75, b.ear), Math.max(least, 2 * (b.slot - b.back)));
        const front = take('mailerFront', flap, D / 2, flap);
        const round = Math.max(0, Math.min(15, Math.round(lid / 10), Math.floor(lid / 2 - front * Math.tan(20 * DEG) + 1e-6)));
        const lean = take('tuckAngle', 20, 0, even(atan(Math.max(1, lid / 2 - round) / Math.min(front, side))));
        take('mailerFrontRadius', round, 0, Math.max(0, Math.floor(lid / 2 - front * Math.tan(lean * DEG) + 1e-6)));
        // Every export has 5, the paper ones too.
        take('bleed', 5, 0, 15);
    },
};

/** Pacdora 110090 heart-tab lid: Details fields at the DXF sizes, blue numbers on each flap. */
const tuckLid110090: FlapSpec = {
    groups: () => [
        { key: 'lidFlap', label: 'Lid flap', size: 'lidFlap', more: [{ key: 'lidTab', label: 'Heart tab' }] },
        { key: 'tuck', label: 'Tuck flap', size: 'tuck', more: [] },
        { key: 'dust', label: 'Bottom flap', size: 'dust', more: [] },
        { key: 'slotWidth', label: 'Centre slit width', size: 'slotWidth', more: [{ key: 'slitLength', label: 'Slit length' }] },
        only('relief', 'Flap relief'),
        PACDORA_GLUE,
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const m = Math.min(L, W), std = heartLidFlaps(L, W, D);
        take('lidFlap', std.lidFlap, 5, Math.max(10, D, std.lidFlap));
        take('lidTab', std.lidTab, 5, Math.max(10, D * 0.6, std.lidTab));
        take('tuck', std.tuck, 5, Math.max(10, D, std.tuck));
        take('dust', std.dust, 5, Math.max(10, D, std.dust));
        take('slotWidth', std.slotWidth, 0.5, Math.max(1, m * 0.1, std.slotWidth));
        take('slitLength', std.slitLength, 2, Math.max(5, D * 0.5, std.slitLength));
        take('relief', 0.5, 0, Math.max(1, m * 0.05));
        const glue = take('glue', std.glue, 3, Math.max(5, m * 0.4, std.glue));
        take('glueAngle', 15, 0, endAngle(glue, D));
        // Bleed measured: 3 mm paper (t=0.5 DXF), 5 mm corrugated (B-flute DXF).
        take('bleed', params.measuredEditorStock?.startsWith('corrugated-') || dims(params).t > 0.8 ? 5 : 3, 0, 15);
    },
};

/** Pacdora 112060 Christmas heart: the sizes it draws (30 December 2026). It shows no Details here, so min and max are the editor's own. */
const christmasHeart112060: FlapSpec = {
    groups: () => [
        { key: 'lidFlap', label: 'Lid flap', size: 'lidFlap', more: [{ key: 'lidTab', label: 'Heart tab' }] },
        { key: 'tuck', label: 'Tuck flap', size: 'tuck', more: [] },
        { key: 'dust', label: 'Bottom flap', size: 'dust', more: [] },
        { key: 'slotWidth', label: 'Centre slit width', size: 'slotWidth', more: [{ key: 'slitLength', label: 'Slit length' }] },
        only('relief', 'Flap relief'),
        PACDORA_GLUE,
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const own = christmasHeart112060Rules(L, W, D, t), half = own.lidSlitHalf;
        take('lidFlap', own.lid, 5, Math.max(10, L));
        take('lidTab', own.heart, 2 * own.lobe, Math.max(10, L));
        take('tuck', own.tuck, own.tuck - own.lid + own.tuckSlitPast + 1, Math.max(10, 1.2 * L));
        take('dust', own.bottom, W / 2 + own.round, Math.max(10, W));
        take('slotWidth', 2 * half, 0.5, 2 * half + Math.max(1, L * 0.1));
        take('slitLength', own.lidSlitSide + half, half, Math.max(5, own.lid));
        take('relief', own.relief, 0, Math.max(2, own.relief));
        const glue = take('glue', own.glue, 3, Math.max(45, W * 0.4));
        take('glueAngle', 15, 0, endAngle(glue, D));
        // Bleed measured on DXFs: 3 mm paper, 5 mm corrugated (N/F/E/B).
        take('bleed', params.measuredEditorStock?.startsWith('corrugated-') || t > 0.8 ? 5 : 3, 0, 15);
    },
};

/** Pacdora 112100 Barbie favor: its Details G, RW, W2, K1 and X, read at 97 sizes and boards (30 December 2026). */
const barbieFavor112100: FlapSpec = {
    groups: () => [
        { key: 'glue', label: 'G Glue flap', size: 'glue', more: [size('GT', 'glueAngle', 'End angle')] },
        { key: 'handleRadius', label: 'RW Handle radius', size: 'handleRadius', more: [] },
        { key: 'lidFlap', label: 'W2 Slotted flap top width', size: 'lidFlap', more: [] },
        { key: 'notchDepth', label: 'K1 Bottom notch', size: 'notchDepth', more: [] },
        { key: 'slotWidth', label: 'Slot width', size: 'slotWidth', more: [] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const own = favor112100Specs(L, W, t);
        const glue = take('glue', ...own.glue);
        take('glueAngle', 15, 0, endAngle(glue, D));
        take('lidFlap', ...own.top);
        take('handleRadius', ...own.ring);
        take('notchDepth', ...own.notch);
        take('slotWidth', ...own.slot);
        // Bleed measured: 3 mm paper (t=0.5 DXF); 5 mm corrugated (N/F DXFs
        // 2026-12-24, bleeds start 5 mm past the cut, glue unprinted).
        take('bleed', params.measuredEditorStock?.startsWith('corrugated-') || params.construction === 'corrugated' || t > 0.8 ? 5 : 3, 0, 15);
    },
};

/** Pacdora 106010 back open box: its Details as read at 123 sizes and boards (30 December 2026). The groups are the tuck end boxes' (flaps.ts). */
const backOpen106010: FlapSpec = {
    groups: () => [],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        for (const [key, [value, min, max]] of Object.entries(backOpen106010Specs(L, W, D, t))) take(key as FlapKey, value, min, max);
        take('bleed', params.measuredEditorStock?.startsWith('corrugated-') ? 5 : 3, 0, 10);
    },
};

const sleeveDrawerPerfume: FlapSpec = {
    groups: () => [
        { key: 'glue', label: 'Sleeve glue tab', size: 'glue', more: [] },
        { key: 'tuck', label: 'Sleeve end flap', size: 'tuck', more: [] },
        { key: 'dust', label: 'Drawer turn-in', size: 'dust', more: [] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const board = rigidSizes(params).board;
        // By the size, as Pacdora draws them; it shows no Details here, so min and max are the editor's own.
        const { sleeve } = drawerCovered3620(L, W, D, board);
        take('glue', sleeve.glue, 5, 40);
        take('tuck', sleeve.tuck, 5, 40);
        take('dust', Math.max(5, D - board), 5, Math.max(50, D - board));
        take('bleed', 3, 0, 15);
    },
};

const handCream36601008: FlapSpec = {
    // Pacdora 36601008: wrap turn-in and corner ears both 15 mm at the default
    // and by the length and depth elsewhere (telescopeTurnIn), bleed 3 mm on both
    // wraps (boards have no bleed). Pacdora lists no Details for this box:
    // min/max are local editor bounds.
    groups: () => [
        { key: 'handCreamTurnIn', label: 'Wrap turn-in', size: 'handCreamTurnIn', more: [{ key: 'handCreamEar', label: 'Corner ear width' }] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const saved = params.rigid?.turnIn;
        const sized = telescopeTurnIn(L, W, D);
        const base = ownTelescopeTurnIn(saved == null ? undefined : (params.unit === 'in' ? saved * 25.4 : saved)) ?? sized;
        take('handCreamTurnIn', clamp(base, 6, Math.max(6, Math.min(50, D - 2))), 6, Math.max(6, Math.min(50, D - 2)));
        take('handCreamEar', sized, 4, Math.max(sized, Math.min(40, W / 3, D - 2)));
        take('bleed', 3, 0, 15);
    },
};
const vslotFrame36018006: FlapSpec = {
    // 36018006 and 36018003: the wraps' turn-ins, corner ears and end flaps go
    // by the size and board (vslotCover.ts), bleed 3 on the wraps. Pacdora
    // shows no Details here: min/max are local editor bounds.
    groups: () => [
        { key: 'vslotTurnIn', label: 'Wrap turn-in', size: 'vslotTurnIn', more: [{ key: 'vslotEar', label: 'Corner ear width' }] },
        { key: 'vslotFrameTurnIn', label: 'Frame turn-in', size: 'vslotFrameTurnIn', more: [{ key: 'vslotEndFlap', label: 'Frame end flap' }] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D } = dims(params);
        const saved = params.rigid?.turnIn;
        const base = saved == null ? 15 : (params.unit === 'in' ? saved * 25.4 : saved);
        // The 15 mm stored with every box stands for Pacdora's own; any other turn-in on a 36018006 is the user's.
        const own = params.rigidCoreProfile !== 36018003 && Math.abs(base - 15) > 0.01 ? base : undefined;
        const board = params.rigid?.boardThickness === undefined ? dims(params).t : params.rigid.boardThickness * (params.unit === 'in' ? 25.4 : 1);
        const sized = params.rigidCoreProfile === 36018003
            ? vslotCoverFlaps(L, W, D, board, jewelry36018003(D, board).frameHeight)
            : squareJewelryFlaps(L, D, board, squareJewelry36018006(D, board).frameHeight);
        take('vslotTurnIn', own ? clamp(own, 5, Math.max(5, Math.min(40, D))) : sized.turnIn, 5, Math.max(5, Math.min(40, D)));
        take('vslotEar', sized.ear, 4, Math.max(sized.ear, Math.min(40, L / 2 - 1, W / 2 - 1)));
        take('vslotFrameTurnIn', sized.frameTurnIn, 5, Math.max(5, Math.min(50, D * 1.5)));
        take('vslotEndFlap', sized.ear, 4, Math.max(sized.ear, Math.min(40, L / 2, W / 2)));
        take('bleed', 3, 0, 15);
    },
};
const rhombus111100: FlapSpec = {
    // Pacdora 111100's own Details (G, G1, F, D1) with their limits, read 2026-12-30; bleed 3 from the DXFs.
    groups: () => [only('glue', 'Glue flap'), only('glueRight', 'Lid glue flap'), only('dust', 'Dust flap'), only('telescopeLidHeight', 'Lid height'), BLEED],
    solve(params, take) {
        const { L, D, t } = dims(params);
        const spec = rhombus111100Specs(L, D, t);
        const glue = params.flapSizes?.glue;
        take('glue', ...spec.glue);
        take('glueRight', glue === undefined ? spec.lidGlue[0] : params.unit === 'in' ? glue * 25.4 : glue, spec.lidGlue[1], spec.lidGlue[2]);
        take('dust', ...spec.dust);
        take('telescopeLidHeight', ...spec.lidHeight);
        const corrugated = params.measuredEditorStock?.startsWith('corrugated-')
            || params.construction === 'corrugated';
        take('bleed', corrugated ? 5 : 3, 0, 15);
    },
};
const magnet151040: FlapSpec = {
    // Pacdora 151040: ear reach 35.525 at t=0.5, bleed 3.
    // Min/max are local editor bounds; Pacdora's Details limits were not captured.
    groups: () => [only('wing', 'Ear flap'), BLEED],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const reach = D + t - magnetFlipTop151040Specs(L, W, D, t).earCentre; // Pacdora's knife 2026-12-30
        take('wing', reach, Math.min(5, reach), Math.max(5, D));
        take('bleed', 3, 0, 15);
    },
};
/** The box's own spec; undefined for the tuck end cartons (flaps.ts) and boxes without flap sizes. */
export function flapSpec(params: Pick<BoxParams, 'style' | 'options' | 'rigidCoreProfile' | 'tuckBottle110430' | 'flipTop158230'>): FlapSpec | undefined {
    if (params.rigidCoreProfile === 36201105) return sleeveDrawerPerfume;
    if (params.style === 'rigid-lid-base' && params.rigidCoreProfile === 36601008) return handCream36601008;
    if (params.flipTop158230) return flipTop158230;
    if (params.tuckBottle110430) return tuckBottle110430;
    switch (params.style) {
        case 'tuck-auto-lock-bottom':
            return {
                groups: () => [
                    { key: 'glue', size: 'glue', label: 'Glue flap', more: [{ key: 'buckleGlueEnd', label: 'Glue flap end offset' }] },
                    { key: 'autoGiftRun', size: 'autoGiftRun', label: 'Auto-lock bottom', more: [
                        { key: 'autoGiftTaper', label: 'Main flap taper offset' }, { key: 'autoGiftStep', label: 'Lock step' },
                        { key: 'autoGiftTipRadius', label: 'Lock tip radius' }, { key: 'autoGiftInset', label: 'Lock tab inset' },
                        { key: 'autoGiftDiagonal', label: 'Diagonal fold setback' }, { key: 'autoGiftSide', label: 'Side flap setback' },
                        { key: 'buckleRootRadius', label: 'Fold corner radius' }, { key: 'buckleRelief', label: 'Fold relief' },
                        { key: 'autoGiftClearance', label: 'Diagonal cut clearance' },
                    ] },
                    { key: 'buckleHandleDepth', size: 'buckleHandleDepth', label: 'Carrying handle', more: [
                        { key: 'buckleHandleOffset', label: 'Opening top offset' }, { key: 'buckleHandleWidth', label: 'Opening width' },
                        { key: 'buckleHandle', label: 'Handle panel height' }, { key: 'autoGiftHandleInset', label: 'Opening left offset' },
                        { key: 'buckleSlotRadius', label: 'Opening corner radius' },
                    ] },
                    BLEED,
                ],
                solve(params, take) {
                    const { L, W, D } = dims(params);
                    take('glue', 25, 3, Math.max(25,W/2));
                    take('buckleGlueEnd', 15, 0, D/3);
                    take('autoGiftRun', 36, 4, Math.max(36,W*.6));
                    take('autoGiftTaper', 5, 0, Math.min(18,L*.08));
                    take('autoGiftStep', 4, 0, W*.15);
                    take('autoGiftTipRadius', 4, 0, W*.1);
                    take('autoGiftInset', 3, 0, W*.1);
                    take('autoGiftDiagonal', 10, 2, W*.25);
                    take('autoGiftSide', 20, 2, W*.4);
                    take('buckleRootRadius', .5, .1, 2);
                    take('buckleRelief', .3, 0, 2);
                    take('autoGiftClearance', .25, 0, 2);
                    const handle = take('buckleHandle', Math.max(28,Math.min(80,D/2)), 24, Math.max(80,W));
                    const depth = take('buckleHandleDepth', 20, 3, handle-4);
                    take('buckleHandleOffset', Math.min(30,handle-depth), 2, handle-depth);
                    const width = take('buckleHandleWidth', Math.min(90,L-4), 4, L-4);
                    take('autoGiftHandleInset', Math.max(2,(L-width)/2), 2, L-width-2);
                    take('buckleSlotRadius', Math.min(5,depth/2,width/2), 0, Math.min(depth,width)/2);
                    take('bleed', 3, 0, 15);
                },
            };
        case 'tuck-bottom-buckles':
            return {
                groups: () => [
                    { key: 'glue', size: 'glue', label: 'Glue flap', more: [{ key: 'buckleGlueEnd', label: 'Glue flap end offset' }] },
                    { key: 'buckleLock', size: 'buckleLock', label: 'Snap-lock bottom', more: [{ key: 'buckleStep', label: 'Lock step offset' }, { key: 'buckleSideDepth', label: 'Side lock depth' }, { key: 'buckleTaper', label: 'Lock side taper' }, { key: 'buckleRadius', label: 'Lock corner radius' }, { key: 'buckleRootRadius', label: 'Fold corner radius' }, { key: 'buckleRelief', label: 'Fold relief' }] },
                    { key: 'buckleHandle', size: 'buckleHandle', label: 'Carrying handle', more: [{ key: 'buckleHandleWidth', label: 'Handle opening width' }, { key: 'buckleHandleDepth', label: 'Handle opening height' }, { key: 'buckleHandleOffset', label: 'Handle opening top offset' }, { key: 'buckleTopRadius', label: 'Handle panel corner radius' }, { key: 'buckleSlotRadius', label: 'Handle opening corner radius' }] },
                    BLEED,
                ],
                solve(params, take) {
                    const { L, W, D } = dims(params);
                    take('glue', Math.max(8,Math.min(W*.4,25+(L-200.6)*.2012)), 3, Math.max(8,W*.5));
                    take('buckleLock', Math.min(24,W*.2), 3, Math.max(3,W*.4));
                    const handle = take('buckleHandle', Math.max(12,Math.min(D/2,100+(L-200.6)*.2012)), 12, Math.max(15,W*1.5));
                    take('buckleGlueEnd', 15, 0, Math.max(0,40));
                    take('buckleStep', 0, 0, Math.max(0,15));
                    take('buckleSideDepth', 23.8, 4, Math.max(4,50));
                    take('buckleTaper', 15, 0, Math.max(0,35));
                    take('buckleRadius', 6, 0, Math.max(0,12));
                    take('buckleRootRadius', 0.5, 0, Math.max(0,2));
                    take('buckleRelief', 0.3, 0, Math.max(0,2));
                    const openingWidth = take('buckleHandleWidth', Math.min(133,L*.75), 10, Math.max(10,L*.85));
                    const opening = take('buckleHandleDepth', Math.min(25,handle*.5), 5, Math.max(5,handle-4));
                    take('buckleHandleOffset', Math.min(23,handle-opening-2), 2, Math.max(2,handle-opening-2));
                    take('buckleTopRadius', 3, 0, Math.max(0,10));
                    take('buckleSlotRadius', 6, 0, Math.max(0,Math.min(opening, openingWidth)/2));
                    take('bleed', 3, 0, 15);
                },
            };
        case 'tree-holiday':
            return {
                groups: () => [
                    { key: 'treeNeck', size: 'treeNeck', label: 'Tree trunk opening (L1)', code: 'L1', more: [{ key: 'treeL2', label: 'Tree trunk width (L2)', code: 'L2' }, { key: 'treeW1', label: 'Tree trunk height (W1)', code: 'W1' }, { key: 'lidDepth', label: 'Lid height' }] },
                    { key: 'glue', size: 'glue', label: 'Shared body and lid glue flap', more: [{ key: 'glueAngle', label: 'Side panel glue flap angle' }, { key: 'treeLidGlueAngle', label: 'Lid glue flap angle' }] },
                    { key: 'treeSlopeFlap1', size: 'treeSlopeFlap1', label: 'First sloping-edge glue flap', more: [{ key: 'treeSlopeFlap2', label: 'Second sloping-edge glue flap' }] },
                    BLEED,
                ],
                solve(params, take) {
                    const { L, W, D, t } = dims(params);
                    // Fitted to Pacdora's project/knife answers of 2026-12-30. `treeL1` is only read from designs saved before:
                    // it was taken for the body's height, which is the box's; Pacdora's L1 is the trunk's opening.
                    take('treeL1', D, 5, 300);
                    const neck = take('treeNeck', ...treeHolidaySpecs(L, W, D, t).neck);
                    const s = treeHolidaySpecs(L, W, D, t, neck);
                    take('treeL2', ...s.trunk);
                    take('treeW1', ...s.depth);
                    take('lidDepth', ...s.lid);
                    take('glue', ...s.glue);
                    take('glueAngle', 15, 0, 45);
                    take('treeLidGlueAngle', 15, 0, 45);
                    take('treeSlopeFlap1', ...s.first);
                    take('treeSlopeFlap2', ...s.second);
                    take('bleed', 5, 0, 15); // Details 5 mm; DXF bleed straight edges sit 5 mm outside the cut (2026-12-24 recheck, all materials)
                },
            };
        case 'drawer-gift-36021001':
            return {
                groups: () => [
                    { key: 'drawerGiftEndFlap', size: 'drawerGiftEndFlap', label: 'End cover flap', more: [{ key: 'drawerGiftSideFlap', label: 'Side flap' }] },
                    { key: 'drawerGiftGlue', size: 'drawerGiftGlue', label: 'Glue flap', more: [] },
                    { key: 'drawerGiftCaseDepth', size: 'drawerGiftCaseDepth', label: 'Case depth', more: [] },
                    BLEED,
                ],
                solve(params, take) {
                    const { L, W, D } = dims(params);
                    const own = longTubeFlaps(L, W, D, params.rigid?.boardThickness !== undefined
                        ? toMm(params.rigid.boardThickness, params.unit) : toMm(params.thickness, params.unit));
                    // 36021001 DXF at 185 x 133 x 100, board 2: end cover
                    // flap 99.6 on the drawer (105.6 on the case, which is
                    // 2 x board + clearance larger), 15 mm side flaps,
                    // 20 mm glue flaps, case tube 155 deep, 3 mm bleed.
                    // Other sizes: Pacdora's knife rules (longTube.ts).
                    // Min/max are local editor bounds; Pacdora's own
                    // Details limits for this template are unverified.
                    take('drawerGiftEndFlap', D - 0.4, 10, Math.max(10, D * 1.5));
                    take('drawerGiftSideFlap', own.side, 3, Math.max(own.side, D / 2));
                    take('drawerGiftGlue', own.glue, 5, Math.max(own.glue, D / 2));
                    take('drawerGiftCaseDepth', longTubeCaseLength(L), 20, Math.max(longTubeCaseLength(L), L * 1.5));
                    take('bleed', 3, 0, 15);
                },
            };
        case 'house-gift':
            return {
                groups: () => [
                    { key: 'glue', size: 'glue', label: 'Glue flap', more: [{ key: 'houseGlueEnd', label: 'Glue flap end offset' }] },
                    { key: 'houseReinforcement', size: 'houseReinforcement', label: 'Reinforced auto lock bottom', more: [{ key: 'houseLockStep', label: 'Lock step depth' }, { key: 'houseLockTaper', label: 'Outer flap taper' }, { key: 'houseLockInset', label: 'Side flap inset' }, { key: 'houseSideTaper', label: 'Side flap taper' }, { key: 'houseLockClearance', label: 'Lock cut clearance' }, { key: 'houseLockRadius', label: 'Bottom corner radius' }, { key: 'houseLockRelief', label: 'Fold relief' }] },
                    { key: 'houseGableTab', size: 'houseGableTab', label: 'Gable tabs and slots', more: [{ key: 'houseTabTip', label: 'Tab tip width' }, { key: 'houseSlotLength', label: 'Receiving slot length' }, { key: 'houseSlotDepth', label: 'Receiving slot depth' }, { key: 'houseTabAngle', label: 'Tab crease angle' }, { key: 'houseTabDepth', label: 'Tab depth' }] },
                    { key: 'houseRibbonSlot', size: 'houseRibbonSlot', label: 'Ribbon slot height', more: [
                        { key: 'houseRibbonLength', label: 'Slot length' },
                        { key: 'houseRibbonOffset', label: 'Offset from top edge' },
                        { key: 'houseRibbonRadius', label: 'Corner radius' },
                    ] },
                    only('roofGlue', 'Gable glue flap'),
                    only('roof', 'Gable fold height'),
                    BLEED,
                ],
                solve(params, take) {
                    const { L, W, D } = dims(params);
                    const profile = house113000Profile(params);
                    take('glue', profile?.scores[0][0] ?? 16, 3, Math.max(3, Math.min(W, D) / 3));
                    take('houseReinforcement', 10, 2, Math.max(2, W / 5));
                    take('houseGableTab', profile?.tabBase ?? 21, 4, Math.max(4, L / 2));
                    take('houseGlueEnd', profile?.glueEnd ?? 15, 0, Math.max(0, D/3));
                    take('houseLockStep', 25, 3, Math.max(3, W*.35));
                    take('houseLockTaper', 5, 0, Math.max(0, 15));
                    take('houseLockInset', 3, 1, Math.max(1, W/10));
                    take('houseSideTaper', 20, 5, Math.max(5, 35));
                    take('houseLockClearance', profile?.clearance ?? .25, 0, Math.max(0, 2));
                    take('houseLockRadius', profile?.rootRadius ?? .5, 0, Math.max(0, 2));
                    take('houseLockRelief', profile?.rootSink ?? .3, 0, Math.max(0, 2));
                    take('houseTabTip', profile?.tabTip ?? 20, 2, Math.max(2, L*.45));
                    take('houseSlotLength', profile?.slotWidth ?? 22, 4, Math.max(4, L*.55));
                    take('houseSlotDepth', profile?.slotDepth ?? 1, 0.2, Math.max(profile?.slotDepth ?? 0, 4));
                    take('houseTabAngle', profile?.tabAngle ?? 13.97, 5, Math.max(5, 25));
                    take('houseTabDepth', profile?.tabDepth ?? .75, 0.2, Math.max(profile?.tabDepth ?? 0, 4));
                    const height = take('houseRibbonSlot', 5, 1, Math.max(1, Math.min(12, L / 8)));
                    const length = take('houseRibbonLength', profile ? 17.5 : 15, 2, Math.max(15, L / 2));
                    take('roofGlue', profile?.scores[0][0] ?? 16, 3, Math.max(3, W / 3));
                    const roof = take('roof', profile?.scores[0][1] ?? 75, 15, Math.max(75, W * 1.2));
                    take('houseRibbonOffset', Math.min(10, roof-height-1), 1, roof-height-1);
                    take('houseRibbonRadius', Math.min(2.5, height/2, length/2), 0, Math.min(height, length)/2);
                    take('bleed', profile?.bleedMm ?? 3, 0, 15);
                },
            };
        case 'rsc':
        case 'full-overlap':
        case 'half-slotted':
            return slotted;
        case 'five-panel-folder':
            return fivePanel;
        case 'fefco-0409':
            return fefco0409;
        case 'four-corner-tray':
            return fourCorner;
        case 'seal-end':
            return sealEnd;
        case 'popcorn':
            return popcorn;
        case 'cord-gable':
            return cordGable;
        case 'cake-gable':
            return cakeGable;
        case 'cake-bag':
            return cakeBag;
        case 'tuck-top-display':
            return tuckTopDisplay;
        case 'cube':
            return cube;
        case 'rigid-double-door-open':
            return doubleDoorOpen;
        case 'double-snap-lock':
            return doubleSnapLock;
        case 'inserts-dividers':
            return params.options?.inserts310370 ? inserts310370 : insertsDividers;
        case 'divider-folds':
            return dividerFolds;
        case 'divider-monolithic':
            return dividerMonolithic;
        case 'flip-top-gift':
        case 'square-mailer':
        case 'flip-top-insert':
            return flipTopGift;
        case 'flip-cover-151070':
            return flipCover;
        case 'flip-top-handle':
            return flipTopHandle;
        case 'buckle-lock-mailer':
            return buckleLockMailer;
        case 'buttonhole-ampoule':
            return ampoule;
        case 'hex-lid-base':
            return hexLidBase;
        case 'gift-box-with-window':
            return giftWindow;
        case 'auto-lock-lid':
            return autoLockLid;
        case 'finger-lid-base':
            return fingerLidBase;
        case 'sweet-lid-base':
            return sweetLidBase;
        case 'four-fold-lid-base':
            return fourFoldLidBase;
        case 'tuck-back-open':
            return tuckBackOpen;
        case 'tuck-end-handle':
            return tuckEndHandle;
        case 'gift-sleeve-128024':
            return giftSleeve128024Flaps;
        case 'ampoule-lock-top':
            return ampouleLockTopFlaps;
        case 'gusseted-polygon-tube':
            return gussetedPolygonTube;
        case 'rotating-gift':
            return rotatingGift;
        case 'six-grid':
            return sixGrid;
        case 'flip-top-fixed':
            return flipTopFixed;
        case 'lock-end':
            return lockEnd;
        case 'hanging-flip-top-window':
            return hangingFlipTopWindow;
        case 'slide-square-gift':
            return slideSquareGift;
        case 'flip-top-folio':
            return flipTopFolio;
        case 'fefco-0471':
            return fefco0471;
        case 'snap-back-open':
            return snapBackOpen;
        case 'square-box':
            return squareBox;
        case 'front-open':
            return frontOpen;
        case 'folding-display':
            return foldingDisplay;
        case 'ribbon-tray':
            return ribbonTray;
        case 'one-piece-folder':
            return onePieceFolder;
        case 'roll-lid-base':
            return rollLidBase;
        case 'flower-lid-base':
            return flowerLidBase;
        case 'four-sided-corner-flip-top':
            return fourSidedCornerFlipTop;
        case 'lotion-lid-36601009':
            return lotionLid36601009;
        case 'square-lid-base':
            return squareLidBase;
        case 'long-sleeve-drawer':
            return longSleeveDrawer;
        case 'polygonal-lid-181220':
            return polygonalLid181220;
        case 'double-ears-lid-base':
            return doubleEarsLidBase;
        case 'rigid-open-gift':
            return openGift36011001;
        case 'rigid-vslot-frame':
            return vslotFrame36018006;
        case 'rigid-half-center-open':
            return halfCenterOpen36208001;
        case 'lock-lid-base':
            return lockLidBase;
        case 'flip-top-easy':
            return flipTopEasy;
        case 'gift-sleeve':
            return params.options?.sleeveFoodBox ? sleeveFood : giftSleeve;
        case 'tuck-lid-110090':
            return tuckLid110090;
        case 'fefco-0421':
            return fefco0421_150040;
        case 'fefco-0429':
            return fefco0429_150020;
        case 'christmas-heart-112060':
            return christmasHeart112060;
        case 'back-open-auto-lock':
            return backOpen106010;
        case 'barbie-favor-112100':
            return barbieFavor112100;
        case 'rhombus-lid-base-111100':
            return rhombus111100;
        case 'magnet-flip-top-151040':
            return magnet151040;
        case 'insert-support':
            return insertSupport;
        case 'hinged-lid-tray':
            return params.options?.window ? bakery : undefined;
    }
    return undefined;
}
