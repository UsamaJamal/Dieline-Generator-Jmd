import type { BoxParams, FlapKey } from '../../types/design';
import { dims } from './styles/parts';

/**
 * The flap sizes of the boxes other than the tuck end cartons: which there are, how large each is when
 * the customer has set none, and how far each can go on this box. The generators draw from these same
 * numbers (resolveFlaps), so a box nobody has touched looks as it always did.
 *
 * Names and groups follow Pacdora's Details tab on the same box, in plain words. Pacdora has no such
 * tab on its bakery and hang tab boxes: there the parts people ask about are offered.
 */

export type FlapField = { key: FlapKey; label: string; readOnly?: boolean };
export type FlapGroup = { key: string; label: string; size: FlapKey; more: FlapField[] };
/** Sets a size's limits (mm, degrees) and gives the size the box has: the customer's, or `base`. */
export type TakeFlap = (key: FlapKey, base: number, min: number, max: number) => number;
export type FlapSpec = { groups: (params: BoxParams) => FlapGroup[]; solve: (params: BoxParams, take: TakeFlap) => void };

const DEG = Math.PI / 180;
/** How much longer and wider the board game box's lid is than its base: the double walls of both, and room between them. */
export const rollLidGrowth = (t: number) => 9 * t + 0.5;
/** How much longer the sides of a hexagon lid are than its base's: room for three boards and 1 mm between their walls. */
export const hexLidGrowth = (t: number) => ((3 * t + 1) * 2) / Math.sqrt(3);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const atan = (v: number) => Math.atan(v) / DEG;
/** The steepest end (degrees) a glue flap `glue` wide on a wall `height` tall can have, up to 45. */
const endAngle = (glue: number, height: number) => Math.min(45, atan((height * 0.4) / glue));

const only = (key: FlapKey, label: string): FlapGroup => ({ key, label, size: key, more: [] });
const GLUE: FlapGroup = { key: 'glue', label: 'Glue flap', size: 'glue', more: [{ key: 'glueAngle', label: 'End angle' }] };
const BLEED = only('bleed', 'Bleed');
const SLOT = only('slot', 'Slot width');
const FOLD_OFFSET = only('foldOffset', 'Fold line offset');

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
        const offset = take('foldOffset', Math.min(t, D * 0.1, L * 0.02), 0, Math.min(8, D * 0.15, L * 0.04));
        // The lid lies over the tray: a board at its far end, and half of one for the fold.
        take('lidDepth', W + 1.5 * t, W * 0.9, W + Math.max(10, 4 * t));
        take('lidFlap', Math.min(D * 0.5, D - 1), Math.min(10, D * 0.25), D - 1);
        take('cornerFlap', D + offset, Math.min(12, D * 0.3), Math.max(D + offset, W / 2 - 1));
        take('slotRadius', Math.min(1.5, D * 0.08, W * 0.04), 0.3, Math.min(8, D * 0.12, W * 0.08));
        take('bleed', 3, 0, 15);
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
        const { L, W, D, t } = dims(params);
        const corner = take('cornerFlap', D + 0.5, Math.max(5, D * 0.35), Math.min(L * 0.48, D * 1.75));
        take('fefcoCornerAngle', 3, 0, 15);
        take('fefcoCornerRadius', 1.5, 0, Math.min(10, corner / 5, D / 3));
        take('fefcoThumbDepth', 8, 0, Math.min(20, D * 0.5));
        take('fefcoThumbRadius', 8, 0, Math.min(20, D * 0.5));
        take('fefcoThumbOffset', L * (153.25 / 305), 0, L);
        take('lidDepth', D, Math.max(5, D * 0.5), Math.max(D, D * 1.5));
        take('foldOffset', 1.5, 0, Math.min(10, D * 0.25));
        take('fefcoSecondLayerOffset', 3.75, 0, Math.min(12, D * 0.35));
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
        const offset = take('foldOffset', Math.min(1.5, D * 0.03, L * 0.01, W * 0.01), 0, Math.min(6, D * 0.1, L * 0.03, W * 0.03));
        take('slotRadius', Math.min(1.5, D * 0.03, L * 0.01, W * 0.01), 0.2, Math.min(6, D * 0.1, W * 0.04));
        const tab = take('tab', D + offset, Math.min(12, D * 0.4), Math.max(D + offset, W / 2 - 1));
        const angle = take('tabAngle', 3, 0, Math.min(15, atan((W * 0.2) / D), atan((D * 0.2) / tab)));
        // Both rounds have to fit on the flap's free edge.
        take('tabRadius', Math.min(5, D * 0.1), 0, Math.min(25, (D - 2 * tab * Math.tan(angle * DEG)) * 0.42, tab * 0.45));
        const width = take('thumbWidth', Math.min(15, L * 0.1, D * 0.3), 4, Math.min(80, L * 0.4));
        take('thumbDepth', width / 2, 2, Math.min(40, D * 0.45));
        take('foldAngle', D > L / 2 ? atan(D / (L / 2)) : 45, 30, 60);
        take('bleed', 3, 0, 15);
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
        // The two roof halves have to reach the middle.
        take('roof', Math.max(Math.round(W * SEAL_END.band), W * 0.65), W * 0.56, W * 1.2);
        const ridge = take('ridge', SEAL_END.ridge, 5, 60);
        // The tab runs down behind the ridge, not past it onto the roof.
        take('ridgeTab', SEAL_END.tab, 5, ridge);
        const closure = take('closure', W - t, W * 0.5, W - t);
        const closureAngle = take('closureAngle', SEAL_END.backLean, 0, Math.min(20, atan((L * 0.2) / closure)));
        take('closureRadius', Math.min(SEAL_END.corner, (W - 2 * t) * 0.4, L * 0.2), 0, Math.min(40, closure * 0.4, (L - 2 * closure * Math.tan(closureAngle * DEG)) * 0.4));
        const gap = take('dustGap', SEAL_END.dustInset, 0, Math.min(6, W * 0.1));
        const dust = take('dust', Math.min((W - t) * SEAL_END.dust, L * 0.495), Math.min(10, L * 0.15), Math.min(W - t, L * 0.495));
        const angle = take('dustAngle', SEAL_END.dustLean, 0, Math.min(25, atan(((W - 2 * gap) * 0.3) / dust)));
        const free = W - 2 * gap - 2 * dust * Math.tan(angle * DEG);
        take('dustRadius', Math.min(SEAL_END.corner, dust * 0.4, (W - 2 * gap) * 0.2), 0, Math.min(40, dust * 0.4, free * 0.4));
        const glue = take('glue', Math.min(SEAL_END.glue, W * 0.4), 8, Math.min(40, W * 0.45));
        take('glueAngle', Math.min(SEAL_END.glueLean, atan(D / 4 / glue)), 0, endAngle(glue, D));
        take('roofGlue', Math.min(SEAL_END.glue, W * 0.4), 8, Math.min(40, W * 0.45));
        take('foldOffset', t, 0, 3);
        take('bleed', 5, 0, 15);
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
        const gap = Math.max(0.5, t);
        // The walls do not lean inwards. Outwards the sheet fans out, and the bottom flaps turn towards
        // each other by as much: at most so far that the back one's slope still clears its neighbour.
        const fan = Math.min(20, atan(L / 2 / W) * 0.85);
        const most = 2 * D * Math.tan((fan / 2) * DEG);
        take('topFront', L + 2 * D * POPCORN_TAPER, L, L + most);
        take('topSide', W + 2 * D * POPCORN_TAPER, W, W + most);
        const depth = take('notchDepth', W / 4, W * 0.15, W * 0.42);
        // The side flaps reach the middle; their tabs start at the notch's edge, to go in through it too.
        const side = (popcornHasTabs(L, W) ? Math.min(L / 2, W / 2 + W / 4) : W / 2) + gap / 2;
        const widest = Math.max(4, side - (L / 4 + gap / 2));
        const tab = take('sideTab', widest, Math.min(6, widest * 0.6), widest);
        const reach = take('sideTabReach', Math.min(6, widest * 0.45, W * 0.12), 2, Math.min(15, W * 0.2));
        take('sideTabRadius', Math.min(6, widest * 0.45, W * 0.12), 0, Math.min(reach, tab * 0.48));
        take('tongueRadius', Math.min(5, (W / 4) * 0.45, (L / 4 - gap) * 0.45), 0, Math.min(depth * 0.45, (L / 4 - gap) * 0.9));
        const glue = take('glue', Math.min(POPCORN.glue, W * 0.4), 8, Math.min(40, W * 0.45));
        take('glueAngle', Math.min(POPCORN.glueAngle, atan(D / 4 / glue)), 0, endAngle(glue, D));
        take('bleed', 3, 0, 15);
    },
};

/* -------------------------------------------------------------------------- roofing cord box */

/**
 * What Pacdora's 0.5 mm sheets leave for the board wherever flaps or walls meet: a board's
 * thickness, and the same 0.5 mm on thinner stock.
 */
export const boardGap = (t: number) => Math.max(0.5, t);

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
        const glue = take('glue', clamp(W * 0.26, 8, 20), 6, Math.min(40, W * 0.45));
        take('glueAngle', Math.min(15, atan(D / 4 / glue)), 0, endAngle(glue, D - 1.5 * board));

        // The slopes meet over the middle, so each is longer than half the width.
        const roof = take('roof', W * 0.8, W * 0.62, W * 1.4);
        const band = take('ridge', clamp(W * 0.27, 10, 30), Math.min(8, W * 0.2), Math.max(40, W * 0.5));
        // The gable ends stop under the slopes, which lie on their wings: two boards, measured upright.
        const under = Math.sqrt(roof * roof - Math.max(0, W / 2 - board) ** 2) - (2 * board * roof) / (W / 2);
        const peak = take('gableHeight', Math.round(under * 10) / 10, under * 0.6, under);
        const widest = (peak * (W / 2)) / Math.hypot(peak, W / 2);
        take('roofGlue', Math.min(W * 0.3, widest * 0.9), Math.min(5, widest * 0.4), widest * 0.95);

        const radius = take('cordRadius', Math.min(2, band * 0.2, L * 0.04), Math.min(1, L * 0.03), Math.min(8, band * 0.35, L * 0.1));
        take('cordSpacing', L * 0.4, 2 * radius + 4, L - 2 * radius - 8);

        const gap = take('lockGap', Math.min(board, L * 0.02), Math.min(0.3, L * 0.01), Math.min(4, L * 0.04, W * 0.05));
        // The tongue and both side flaps' tabs go through the notch together.
        const notch = take('notchWidth', Math.round(L * 0.34 * 2) / 2, L * 0.25, L * 0.5);
        const depth = take('notchDepth', clamp(W * 0.28, 5, 30), Math.min(5, W * 0.15), W * 0.42);
        const room = notch / 2 - Math.max(0.5, gap);
        const tab = take('sideTab', Math.min(W * 0.2, room), Math.min(3, room * 0.5), room);
        take('tabAngle', 15, 5, Math.min(35, atan((depth * 0.7) / tab)));
        take('sideTabRadius', Math.min(4, tab * 0.4), 0, Math.min(15, tab * 0.55, W * 0.15));
        take('tongueRadius', Math.min(4, depth * 0.45, notch * 0.4), 0, Math.min(depth * 0.45, notch * 0.44, (L - notch) / 2 * 0.44));
        take('bleed', 5, 0, 15);
    },
};

/* ------------------------------------------------------------------------ flip top gift box */

/** Pacdora 15001103 (304 × 304 × 101 mm, 1.5 mm E-flute); the groups are its own. */
const flipTopGift: FlapSpec = {
    groups: () => [
        only('cornerFlap', 'Corner flaps'),
        {
            key: 'locks',
            label: 'Lock tabs & slots',
            size: 'slot',
            more: [
                { key: 'lockSpacing', label: 'Spacing' },
                { key: 'lidTab', label: 'Tab height' },
            ],
        },
        only('innerWall', 'Inner side panels'),
        {
            key: 'lidFlap',
            label: 'Lid side flaps',
            size: 'lidFlap',
            more: [
                { key: 'dustAngle', label: 'Side angle' },
                { key: 'dustRadius', label: 'Corner radius' },
            ],
        },
        { key: 'wing', label: 'Front flap side flaps', size: 'wing', more: [{ key: 'wingRadius', label: 'Corner radius' }] },
        BLEED,
    ],
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const whole = (v: number) => Math.round(v);
        // The back and front corner flaps lie along the same side wall, end to end.
        take('cornerFlap', Math.min(whole(W * 0.4), (W - 10) / 2), Math.min(12, W * 0.2), (W - 6) / 2);
        const slot = take('slot', Math.max(Math.min(whole(W * 0.2), (W - 24) / 2), W * 0.12), Math.min(10, W * 0.12), Math.min(W * 0.35, (W - 24) / 2));
        take('lockSpacing', clamp(whole(W * 0.4), slot + 4, Math.max(slot + 4, W - slot - 12)), slot + 4, W - slot - 12);
        const tab = take('lidTab', clamp(2.5 * t, 2, 5.5), 1.5, clamp(2.5 * t, 2, 5.5) + 0.5);
        // The inner wall stands on the base with its tabs through the slots: not longer, nor so short that they come out.
        const inner = D - 1.5 * t;
        take('innerWall', inner, inner - Math.min(3, tab * 0.6), inner + 0.1);
        const reach = Math.min(D - t, (L - (20 / 3) * t) * 0.38);
        const flap = take('lidFlap', reach, Math.min(15, reach * 0.4), reach);
        const free = W * 0.6;
        const angle = take('dustAngle', Math.min(20, atan((free * 0.5) / flap)), 5, Math.min(35, atan((free * 0.6) / flap)));
        const edge = W - 2 * flap * Math.tan(angle * DEG);
        take('dustRadius', Math.min(15, flap * 0.25, edge * 0.25), 0, Math.min(50, flap * 0.5, edge * 0.4));
        const wing = take('wing', Math.min(whole(D * 0.86), (W - 10) * 0.4), Math.min(12, D * 0.3), (W - 10) * 0.45);
        take('wingRadius', Math.min(whole(wing * 0.25), Math.min(wing, D) * 0.4), 0, Math.min(wing, D) * 0.42);
        take('bleed', 5, 0, 15);
    },
};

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
        const lidSide = L + hexLidGrowth(t);
        // 5 mm less than the base shows at the foot of the box; a shallow one shows less.
        const lidHeight = take('lidDepth', D - Math.min(5, D * 0.12), Math.max(10, D * 0.2), D);
        const offset = take('foldOffset', Math.min(t, L * 0.05), 0, Math.min(3, L * 0.08));
        // The flaps of neighbouring inner walls meet on the base at 30°: steeper ones leave a gap.
        const reach = Math.min(L * 0.5, (L - 2 * offset) * 0.35);
        const angle = take('tabAngle', 30, 30, Math.min(60, atan((L - 2 * offset - 8) / 2 / Math.min(12, reach))));
        const longest = Math.min(reach, (L - 2 * offset - 6) / 2 / Math.tan(angle * DEG));
        take('tab', Math.min(12, longest), Math.min(5, longest * 0.4), longest);
        take('lidTab', Math.min(12, longest), Math.min(5, longest * 0.4), longest);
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
        take('innerRelief', Math.min(2, shortest * 0.3), Math.min(0.5, shortest * 0.1), Math.min(10, shortest * 0.6));
        take('partGap', 20, 10, 100);
        take('bleed', 5, 0, 5);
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
    solve(params, take) {
        const { L, W, D, t } = dims(params);
        const grow = rollLidGrowth(t);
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
        const drop = take('platform', D / 2 + 0.5, D * 0.4, D * 0.8);
        // The tab goes in behind the front wall, above the platform.
        const tab = take('lidTab', Math.min(25, D / 2 - 0.5), Math.min(10, D * 0.3), drop - 1);
        const width = take('lidTabWidth', Math.min(50, L * 0.25), Math.min(25, L * 0.15), L * 0.5);
        take('lidTabRadius', Math.min(8, width / 2 - 3.5, tab / 2), 0, Math.min(25, width / 2 - 3.5, tab * 0.6));
        // The liner goes round the window, 5/6 of the way down the lid.
        take('liner', W - 1.5, Math.min(W - 1.5, W * 0.84 + 6.5), W - 1.5);
        // The wings' hooks: an ear past the middle of the side, behind a notch half the wall deep.
        const height = D - 4.3;
        const ear = take('wing', Math.min(30, W * 0.2), Math.min(10, W * 0.1), Math.min(60, W * 0.3));
        take('wingNotch', Math.min(19.3, W * 0.13), Math.min(5, W * 0.04), Math.min(40, W * 0.25));
        take('wingRadius', Math.min(8, height / 4, ear / 2), 0, Math.min(25, height / 2 - 1, ear * 0.9));
        take('innerWall', D - 1.3, D * 0.5, D - 1.3);
        take('innerChamfer', 2.5, 0, Math.min(15, D * 0.3));
        // The legs are as long as the platform is high, and may not meet under it.
        const leg = D - 1.3 - drop;
        take('legAngle', 15, 0, Math.min(45, atan((W * 0.3) / leg)));
        take('bleed', 3, 0, 10);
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
        const corner = take('cornerFlap', W * (112 / 205.5), Math.max(D + 2, 10), Math.max(D + 2, W * 0.9));
        take('innerWall', D, 3, Math.max(3, D * 2));
        const nx = take('dustGap', 3, 0.5, Math.min(10, D / 4));
        const ny = take('tuckGap', 3, 0.5, Math.min(10, corner / 4));
        take('dustRadius', Math.min(1.5, ny / 2), 0, Math.min(nx, ny / 2, D / 4));
        const tuck = take('tuck', D / 2, 3, Math.max(3, Math.min(W / 2, D)));
        take('tuckRadius', 10, 0, Math.max(0, Math.min(tuck / 2, L / 4)));
        take('mailerLockCount', 2, 2, 2);
        const slotDepth = take('mailerSlotWidth', 5, 1, Math.max(1, Math.min(6, D / 3)));
        const slot = take('slot', L * (60 / 302), 3, Math.max(3, L / 3));
        take('wingRadius', 10, 0, Math.max(0, Math.min(20, D / 2, slot / 2)));
        take('lockSpacing', L * (120 / 302), slot + 2, Math.max(slot + 2, L - slot - 2));
        take('mailerInnerSetback', t, 0, Math.min(slotDepth, D / 4));
        take('dust', 20, 3, Math.max(3, Math.min(80, W / 3)));
        take('foldOffset', t, 0, Math.min(10, (D - ny) / 2));
        take('dustAngle', 45, 0, 75);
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

/* ------------------------------------------------------------------------------------------- */

/** The box's own spec; undefined for the tuck end cartons (flaps.ts) and boxes without flap sizes. */
export function flapSpec(params: Pick<BoxParams, 'style' | 'options'>): FlapSpec | undefined {
    switch (params.style) {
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
        case 'flip-top-gift':
            return flipTopGift;
        case 'flip-cover-151070':
            return flipCover;
        case 'buttonhole-ampoule':
            return ampoule;
        case 'hex-lid-base':
            return hexLidBase;
        case 'roll-lid-base':
            return rollLidBase;
        case 'hinged-lid-tray':
            return params.options?.window ? bakery : undefined;
    }
    return undefined;
}
