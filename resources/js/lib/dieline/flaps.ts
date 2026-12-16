import type { BoxParams, CartonFlapKey, FlapKey, FlapSizes } from '../../types/design';
import { envelopeDetails, folderDetails, insertDetails, isAngle, isCount, polygonDetails } from './constructionFlaps';
import { fromMm, round, toMm } from './geometry';
import { AUTO_LOCK_TOP, dims, TUCK_DROP, TUCK_INSET, TUCK_NICK } from './styles/parts';
import { pillowFlapLimits } from './styles/pillow';
import { bagFlapLimits } from './styles/bag';
export { isAngle } from './constructionFlaps';

/**
 * The flap sizes a customer can set in the editor's Flap Details tab.
 *
 * `BoxParams.flapSizes` holds only what was changed; the rest follows the box's size. Designs saved
 * before it existed have none and keep the flaps they were drawn with. New boxes start with
 * `standard`: the sizes of Pacdora's reverse tuck end box (100010), on both.
 */

export type FlapGroupKey = 'glue' | 'glueRight' | 'tuck' | 'dust' | 'bleed' | 'back' | 'seal' | 'slot' | 'pocket' | 'pocketRight' | 'spineGap' | 'liner' | 'holes' | 'hem' | 'lock';
export type FlapField = { key: FlapKey; label: string };
export type FlapGroup = { key: FlapGroupKey; label: string; size: FlapKey; more: FlapField[] };

const GROUPS: FlapGroup[] = [
    { key: 'glue', label: 'Glue flap', size: 'glue', more: [{ key: 'glueAngle', label: 'End angle' }] },
    {
        key: 'tuck',
        label: 'Tuck flap',
        size: 'tuck',
        more: [
            // Pacdora calls these CR, CT, CX, E, Y1, Y2 and CR1.
            { key: 'tuckRadius', label: 'Corner radius' },
            { key: 'tuckAngle', label: 'Side angle' },
            { key: 'tuckGap', label: 'Side gap' },
            { key: 'lock', label: 'Lock cut length' },
            { key: 'lockOffset', label: 'Lock cut to crease' },
            { key: 'lockNotch', label: 'Notch past crease' },
            { key: 'lockRadius', label: 'Lock cut radius' },
        ],
    },
    {
        key: 'dust',
        label: 'Dust flap',
        size: 'dust',
        more: [
            // Pacdora calls these AR, ATT, AX1, S, NX, NY, AX, AXX, AS, R and OF.
            { key: 'dustRadius', label: 'Corner radius' },
            { key: 'dustAngle', label: 'Side angle' },
            { key: 'dustGap', label: 'Side gap' },
            { key: 'dustFoot', label: 'Side foot height' },
            { key: 'dustShoulderWidth', label: 'Shoulder width' },
            { key: 'dustShoulderHeight', label: 'Shoulder height' },
            { key: 'dustLidGap', label: 'Lid side gap' },
            { key: 'dustLidTop', label: 'Lid side gap, top' },
            { key: 'dustLidFoot', label: 'Lid side foot height' },
            { key: 'dustRelief', label: 'Corner relief radius' },
            { key: 'dustOffset', label: 'Crease below lid' },
        ],
    },
    { key: 'bleed', label: 'Bleed', size: 'bleed', more: [] },
];
const PILLOW_GROUPS: FlapGroup[] = [
    { key: 'tuck', label: 'Thumb cut', size: 'tuck', more: [{ key: 'lock', label: 'Thumb cut depth' }] },
    { key: 'glue', label: 'Glue flap', size: 'glue', more: [] },
    { key: 'bleed', label: 'Bleed', size: 'bleed', more: [] },
];
const BAG_GROUPS: FlapGroup[] = [
    { key: 'glue', label: 'Glue flap width', size: 'glue', more: [{ key: 'dustRadius', label: 'Seam end drop' }, { key: 'tuckGap', label: 'Top hem depth' }] },
    { key: 'tuck', label: 'Handle hole spacing', size: 'tuck', more: [{ key: 'lock', label: 'Fold to hole centre' }, { key: 'tuckRadius', label: 'Wall hole radius' }] },
    { key: 'dust', label: 'Bottom panel depth', size: 'dust', more: [] },
    { key: 'bleed', label: 'Bleed', size: 'bleed', more: [] },
];

const bleedGroup: FlapGroup = { key: 'bleed', label: 'Bleed', size: 'bleed', more: [] };
const endAngle: FlapField = { key: 'glueAngle', label: 'End taper angle' };

function constructionGroups(params: BoxParams): FlapGroup[] {
    switch (params.style) {
        case 'envelope':
            return [
                { key: 'glue', label: 'Glue flap width', size: 'glue', more: [{ key: 'glueEndDrop', label: 'Glue flap end offset' }, { key: 'glueRadius', label: 'Glue flap corner radius' }] },
                { key: 'back', label: 'Envelope flap depth', size: 'backDepth', more: [
                    { key: 'backInset', label: 'Side inset' },
                    ...(envelopeDetails(params).backInset.value ? [{ key: 'backTransition' as const, label: 'Inset height' }] : []),
                    { key: 'backRadius', label: 'Back corner radius' },
                ] },
                { key: 'seal', label: 'Sleeve closure depth', size: 'sealDepth', more: [{ key: 'sealShoulder', label: 'Closure shoulder height' }] },
                { key: 'slot', label: 'Locking tabs and slots', size: 'slotDepth', more: [{ key: 'sealCornerRadius', label: 'Closure shoulder corner radius' }] },
                bleedGroup,
            ];
        case 'folder':
            return [
                { key: 'pocket', label: 'Left folder pocket', size: 'pocketDepth', more: [{ key: 'pocketRadius', label: 'WR1 · Inner corner radius' }, { key: 'pocketAngle', label: 'Inner edge angle' }] },
                { key: 'pocketRight', label: 'Right folder pocket', size: 'pocketDepthRight', more: [{ key: 'pocketRadiusRight', label: 'WR2 · Inner corner radius' }, { key: 'pocketAngleRight', label: 'Inner edge angle' }] },
                { key: 'glue', label: 'Left-end glue flap', size: 'glue', more: [endAngle] },
                { key: 'glueRight', label: 'Right-end glue flap', size: 'glueRight', more: [{ key: 'glueAngleRight', label: 'End taper angle' }] },
                { key: 'spineGap', label: 'Shared lower-edge height of inner pockets', size: 'spineGap', more: [] },
                bleedGroup,
            ];
        case 'polygon':
            if (params.options?.sides !== 8) return [
                { key: 'glue', label: 'Glue flap', size: 'glue', more: [endAngle] },
                { key: 'tuck', label: 'Tuck flap length', size: 'tuck', more: [
                    { key: 'lock', label: 'Lock setback' },
                    { key: 'tuckGap', label: 'Tuck side clearance' },
                    { key: 'lockOffset', label: 'Tuck crease inset' },
                    { key: 'lockNotch', label: 'Lock slit length' },
                    { key: 'lockRadius', label: 'Lock bevel size' },
                ] },
                { key: 'dust', label: 'Dust flap length', size: 'dust', more: [] },
                bleedGroup,
            ];
            return [
                { key: 'glue', label: 'Side glue flap width', size: 'glue', more: [endAngle] },
                { key: 'tuck', label: params.options?.sides === 8 ? 'Lid tuck tabs' : 'End tuck length', size: 'tuck', more: [
                    { key: 'tuckRadius', label: 'Corner radius' }, { key: 'tuckGap', label: 'Side gap' },
                ] },
                { key: 'lock', label: 'Tuck lock setback', size: 'lock', more: [
                    { key: 'lockOffset', label: 'Tuck crease inset' },
                    { key: 'lockNotch', label: 'Slit past crease' }, { key: 'lockRadius', label: 'Lock bevel' },
                ] },
                { key: 'dust', label: params.options?.sides === 8 ? 'Triangular dust flap depth' : 'Trapezoid dust flap depth', size: 'dust', more: [] },
                bleedGroup,
            ];
        case 'insert': {
            const grid = insertDetails(params);
            const square = params.options?.holes?.shape === 'square';
            const more: FlapField[] = [{ key: 'rows', label: 'Rows' }];
            if (grid.holeSize.max >= 5) {
                more.push(square ? { key: 'holeSize', label: 'Hole side length' } : { key: 'holeRadius', label: 'Hole radius' });
                if (grid.cols.value > 1) more.push({ key: 'marginX', label: 'Side margin' });
                if (grid.rows.value > 1) more.push({ key: 'marginY', label: 'End margin' });
            }
            return [
                { key: 'liner', label: 'Liner corner relief', size: 'relief', more: [
                    { key: 'wallTaper', label: 'Support wall inset' }, { key: 'wallRadius', label: 'Wall corner radius' },
                ] },
                { key: 'holes', label: 'Hole layout · columns', size: 'cols', more }, bleedGroup,
            ];
        }
        default: return [];
    }
}

const FLAP_KEYS: CartonFlapKey[] = [
    ...['glue', 'glueAngle', 'tuck', 'tuckAngle', 'tuckRadius', 'tuckGap', 'lock', 'lockOffset', 'lockNotch', 'lockRadius'],
    ...['dust', 'dustAngle', 'dustRadius', 'dustGap', 'dustFoot', 'dustShoulderWidth', 'dustShoulderHeight'],
    ...['dustLidGap', 'dustLidTop', 'dustLidFoot', 'dustRelief', 'dustOffset', 'bleed'],
] as CartonFlapKey[];

export const hasFlapSizes = (params: Pick<BoxParams, 'style'> | null | undefined) =>
    params?.style === 'reverse-tuck' || params?.style === 'straight-tuck';

/** The flaps that can be set on this box; empty when none can. */
export const flapGroups = (params: BoxParams | null | undefined): FlapGroup[] =>
    params?.style === 'pillow' ? PILLOW_GROUPS : params?.style === 'shopping-bag' ? BAG_GROUPS : hasFlapSizes(params) ? GROUPS : params ? constructionGroups(params) : [];

/** A size's full name, e.g. "Tuck flap: Corner radius". */
export function flapLabel(key: FlapKey, params?: BoxParams): string {
    const group = (params ? flapGroups(params) : GROUPS).find((g) => g.size === key || g.more.some((f) => f.key === key));
    if (!group) return key;
    if (params?.style === 'shopping-bag' || params?.style === 'pillow') return group.size === key ? group.label : group.more.find(f => f.key === key)!.label;
    return group.size === key ? group.label : `${group.label}: ${group.more.find((f) => f.key === key)!.label}`;
}

/** Pacdora 100010 at 120 × 60 × 160 mm: shares of the width, up to these sizes (mm). */
const STANDARD = { width: 60, glue: 16, tuck: 15, dust: 38, radius: 8, lock: 8, glueAngle: 15, dustAngle: 13, dustRadius: 9 } as const;

/** Pacdora's dust flap: its small features (mm). They shrink on a small flap. */
const DUST = {
    ...{ dustGap: AUTO_LOCK_TOP.dustGap, dustFoot: 6, dustShoulderWidth: 3, dustShoulderHeight: 3 },
    ...{ dustLidGap: 3.5, dustLidTop: 4.5, dustLidFoot: 3.5, dustRelief: 0.65, dustOffset: AUTO_LOCK_TOP.lidRaise },
};
type DustFeatures = Record<keyof typeof DUST, number>;

const DEG = Math.PI / 180;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** The dust flap's small features (mm) when none is set, on a flap `dust` long. */
function dustFeatures(params: BoxParams, dust: number): DustFeatures {
    const { W } = dims(params);
    // Behind a hang tab the tuck curls in close to the dust flaps' feet: they stand further off.
    const hang = params.options?.hangTab ? { dustGap: 1.5 } : {};
    if (params.flapSizes?.standard || params.options?.bottom === 'auto-lock') {
        const k = Math.min(1, dust / 14, W / 20);
        const small = Object.fromEntries(Object.entries(DUST).map(([key, v]) => [key, v * k])) as DustFeatures;
        return { ...small, dustGap: DUST.dustGap, dustOffset: DUST.dustOffset, ...hang };
    }
    // pacdoraDustFlap's proportions.
    const step = Math.min(3, dust * 0.1);
    const shoulder = Math.min(step, W * 0.06);
    return {
        ...{ dustGap: 0, dustFoot: step, dustShoulderWidth: shoulder, dustShoulderHeight: shoulder },
        ...{ dustLidGap: Math.min(2, W * 0.04), dustLidTop: Math.min(4.5, W * 0.08), dustLidFoot: Math.min(3.5, dust * 0.12), dustRelief: 0, dustOffset: 0 },
        ...hang,
    };
}

export type Flaps = Record<CartonFlapKey, number>;
export type FlapLimits = Record<CartonFlapKey, { min: number; max: number }>;

/** The sizes (mm, degrees) when none is set. */
function defaults(params: BoxParams): Omit<Flaps, keyof DustFeatures> {
    const { L, W, D } = dims(params);
    const pacdora = params.flapSizes?.standard || params.options?.bottom === 'auto-lock';
    if (pacdora) {
        // The auto lock bottom box was measured crease to crease on the sheet (AUTO_LOCK_TOP).
        const share = W / (params.options?.bottom === 'auto-lock' ? 60.6 : STANDARD.width);
        const tuck = Math.min(clamp(STANDARD.tuck * share, 8, 15), D / 2);
        return {
            glue: clamp(STANDARD.glue * share, 8, 16),
            glueAngle: STANDARD.glueAngle,
            tuck,
            tuckRadius: Math.min(STANDARD.radius, tuck * 0.55),
            tuckAngle: 0,
            tuckGap: TUCK_INSET,
            lock: Math.min(STANDARD.lock, L * 0.08),
            lockOffset: AUTO_LOCK_TOP.drop,
            lockNotch: AUTO_LOCK_TOP.nick,
            lockRadius: 0.5,
            dust: Math.min(STANDARD.dust * share, L * 0.45),
            dustAngle: STANDARD.dustAngle,
            dustRadius: STANDARD.dustRadius,
            bleed: 3,
        };
    }
    // The shapes of styles/tuck.ts without flap sizes, read as the same fields.
    const glue = clamp(W * 0.3, 8, 14);
    const tuck = Math.min(clamp(W * 0.35, 8, 25), D / 2);
    const dust = Math.min(L * 0.45, W * 0.9) * 0.85;
    const radius = Math.min(10, dust * 0.3);
    const step = Math.min(3, dust * 0.1);
    const slope = Math.min(W * 0.28, dust * 0.42) - radius - Math.min(step, W * 0.06);
    return {
        glue,
        glueAngle: Math.atan(Math.min(glue * 0.25, D / 8) / glue) / DEG,
        tuck: tuck + TUCK_DROP,
        tuckAngle: 0,
        tuckGap: TUCK_INSET,
        tuckRadius: Math.min(11, tuck * 0.7),
        lock: Math.min(6, L * 0.07),
        lockOffset: TUCK_DROP,
        lockNotch: TUCK_NICK,
        lockRadius: TUCK_DROP * 0.7,
        dust,
        dustAngle: Math.max(0, Math.atan(slope / (dust - radius - 2 * step)) / DEG),
        dustRadius: radius,
        bleed: 3,
    };
}

function resolve(params: BoxParams): { flaps: Flaps; limits: FlapLimits } {
    const { L, W, D } = dims(params);
    const base = defaults(params) as Flaps;
    const set = params.flapSizes ?? {};
    const flaps = {} as Flaps;
    const limits = {} as FlapLimits;
    const take = (key: CartonFlapKey, min: number, max: number) => {
        const top = Math.max(min, max);
        limits[key] = { min, max: top };
        const v = Number(set[key]);
        const asked = set[key] === undefined || set[key] === null || !Number.isFinite(v) ? base[key] : isAngle(key) ? v : toMm(v, params.unit);
        flaps[key] = clamp(asked, min, top);
    };

    // Glued inside the side wall next to it.
    take('glue', Math.min(6, W * 0.3), Math.min(40, W - 2));
    take('glueAngle', 0, Math.min(45, Math.atan((D * 0.4) / flaps.glue) / DEG));
    // A tuck longer than this does not swing in past the wall it goes behind.
    take('tuck', Math.min(6, D * 0.3), Math.min(40, W * 0.6, D / 2 + 0.5));
    take('lock', Math.min(2, L * 0.05), Math.min(20, L * 0.2));
    // The cut makes a small step down to the crease; the notch at its end runs on into the lid.
    take('lockOffset', Math.min(0.2, flaps.tuck * 0.05), Math.min(3, flaps.tuck * 0.18, W * 0.15));
    take('lockNotch', 0, Math.min(5, W * 0.1));
    take('tuckGap', 0, Math.min(5, L * 0.05, Math.max(0, flaps.lock - 1)));
    take('lockRadius', 0, Math.min(flaps.lockOffset, (flaps.lock - flaps.tuckGap) * 0.5));
    const tuckSide = flaps.tuck - flaps.lockOffset;
    take('tuckAngle', 0, Math.min(45, Math.atan((L * 0.25) / tuckSide) / DEG));
    const tuckEdge = L - 2 * (flaps.tuckGap + tuckSide * Math.tan(flaps.tuckAngle * DEG));
    take('tuckRadius', 0, Math.min(tuckSide * 0.7, tuckEdge * 0.44));
    // The two dust flaps lie in one plane: they may not reach past the middle.
    take('dust', Math.min(8, L * 0.2), Math.min(120, L / 2 - 0.5));
    Object.assign(base, dustFeatures(params, flaps.dust));
    take('dustGap', 0, Math.min(10, W * 0.15));
    take('dustFoot', 0, Math.min(40, flaps.dust * 0.45));
    take('dustShoulderWidth', 0, Math.min(15, W * 0.15));
    take('dustShoulderHeight', 0, Math.min(15, flaps.dust * 0.25));
    take('dustLidGap', 0, Math.min(15, W * 0.2));
    take('dustLidTop', 0, Math.min(20, W * 0.25));
    take('dustLidFoot', 0, Math.min(40, flaps.dust * 0.6));
    take('dustRelief', 0, Math.min(3, flaps.dustLidGap / 2));
    take('dustOffset', 0, 2);
    // The slope starts above the shoulder and leaves a free edge between the two sides.
    const rise = flaps.dust - flaps.dustFoot - flaps.dustShoulderHeight;
    const across = W - flaps.dustGap - flaps.dustShoulderWidth - Math.max(flaps.dustLidGap, flaps.dustLidTop);
    take('dustAngle', 0, Math.min(35, Math.atan(Math.max(0, across - 6) / rise) / DEG));
    take('dustRadius', 0, Math.min(flaps.dust * 0.45, (across - rise * Math.tan(flaps.dustAngle * DEG)) * 0.45));
    take('bleed', 0, 10);
    return { flaps, limits };
}

/** Every flap size of the box in mm (angles in degrees), kept within what the box can take. */
export const resolveFlaps = (params: BoxParams): Flaps => resolve(params).flaps;

/** The small sizes, under a millimetre as a rule, are shown to 0.01 mm. */
const FINE: FlapKey[] = ['tuckGap', 'lockOffset', 'lockNotch', 'lockRadius', 'dustGap', 'dustRelief', 'dustOffset', 'spineGap', 'relief', 'slotWidth', 'slotDepth'];
const places = (key: FlapKey, unit: BoxParams['unit']) => (isAngle(key) ? 1 : unit === 'in' ? 4 : FINE.includes(key) ? 2 : 1);

/** A size or angle as the editor shows it, in the box's unit. */
export const showFlap = (key: FlapKey, value: number, unit: BoxParams['unit']) => round(isAngle(key) ? value : fromMm(value, unit), places(key, unit));

/** The sizes and their limits as the editor shows them, in the box's unit. */
export function flapFields(params: BoxParams): Record<FlapKey, { value: number; min: number; max: number; unit: string }> {
    // Limits are rounded inwards, so a limit typed in as shown is accepted as it is.
    const inwards = (key: FlapKey, v: number, to: (n: number) => number) => {
        const s = 10 ** places(key, params.unit);
        return to(round((isAngle(key) ? v : fromMm(v, params.unit)) * s, 6)) / s;
    };
    const details = params.style === 'polygon' ? polygonDetails(params)
        : params.style === 'insert' ? insertDetails(params)
        : params.style === 'folder' ? folderDetails(params)
        : params.style === 'envelope' ? envelopeDetails(params) : null;
    if (details) {
        const fields = {} as Record<FlapKey, { value: number; min: number; max: number; unit: string }>;
        for (const [name, spec] of Object.entries(details)) {
            const key = name as FlapKey;
            if (isCount(key)) {
                fields[key] = { ...spec, unit: '' };
                continue;
            }
            const min = inwards(key, spec.min, Math.ceil);
            const max = Math.max(min, inwards(key, spec.max, Math.floor));
            fields[key] = { value: clamp(showFlap(key, spec.value, params.unit), min, max), min, max, unit: isAngle(key) ? '°' : params.unit };
        }
        return fields;
    }
    const { flaps, limits } = resolve(params);
    const fields = Object.fromEntries(
        FLAP_KEYS.map((key) => {
            const min = inwards(key, limits[key].min, Math.ceil);
            return [
                key,
                {
                    value: showFlap(key, flaps[key], params.unit),
                    min,
                    max: Math.max(min, inwards(key, limits[key].max, Math.floor)),
                    unit: isAngle(key) ? '°' : params.unit,
                },
            ];
        }),
    ) as Record<FlapKey, { value: number; min: number; max: number; unit: string }>;
    if (params.style === 'pillow') {
        const { W, D } = dims(params);
        const p = params.pillowDetails ?? {};
        const thumb = Math.max(3, Math.min(12, D * 0.48));
        const limits = pillowFlapLimits(W, D, p.thumb ?? thumb);
        const selectedThumb = Math.max(limits.thumb.min, Math.min(limits.thumb.max, p.thumb ?? thumb));
        const apply = (key: FlapKey, value: number, range: { min: number; max: number }) => {
            const min = inwards(key, range.min, Math.ceil);
            const max = Math.max(min, inwards(key, range.max, Math.floor));
            fields[key] = { value: Math.max(min, Math.min(max, showFlap(key, value, params.unit))), min, max, unit: params.unit };
        };
        apply('tuck', selectedThumb, limits.thumb);
        apply('lock', p.thumbDepth ?? Math.min(selectedThumb / 2, limits.thumbDepth.max), limits.thumbDepth);
        apply('glue', p.glue ?? Math.min(15, Math.max(8, W * 0.22)), limits.glue);
        apply('bleed', p.bleed ?? 3, limits.bleed);
    }
    if (params.style === 'shopping-bag') {
        const { L, W, D } = dims(params);
        const p = params.bagDetails ?? {};
        const limits = bagFlapLimits(L, W, D, p.hem, p.holeRadius, p.glue);
        const hem = clamp(p.hem ?? Math.min(40, D / 4), limits.hem.min, limits.hem.max);
        const glue = clamp(p.glue ?? Math.min(20, W / 3), limits.glue.min, limits.glue.max);
        const apply = (key: FlapKey, value: number, range: { min: number; max: number }) => {
            const min = inwards(key, range.min, Math.ceil);
            const max = Math.max(min, inwards(key, range.max, Math.floor));
            fields[key] = { value: Math.max(min, Math.min(max, showFlap(key, value, params.unit))), min, max, unit: isAngle(key) ? '°' : params.unit };
        };
        apply('glue', glue, limits.glue);
        apply('dustRadius', p.glueTaper ?? Math.min(3.5, glue / 2), limits.glueTaper);
        apply('tuckGap', hem, limits.hem);
        apply('tuck', p.handleSpacing ?? L / 2, limits.handleSpacing);
        apply('lock', hem - clamp(p.handleOffset ?? hem / 2, limits.handleOffset.min, limits.handleOffset.max), limits.handleOffset);
        apply('tuckRadius', p.holeRadius ?? 2.5, limits.holeRadius);
        apply('dust', p.bottomPanel ?? W * 0.75, limits.bottomPanel);
        apply('dustGap', Math.max(0, 2 * clamp(p.bottomPanel ?? W * 0.75, limits.bottomPanel.min, limits.bottomPanel.max) - W), limits.bottomOverlap);
        apply('lockOffset', p.bottomPanel ?? W * 0.75, limits.bottomPanel);
        apply('bleed', p.bleed ?? 3, limits.bleed);
    }
    return fields;
}

/** Whether the customer has changed any of them. */
export const flapsChanged = (params: BoxParams) =>
    params.style === 'shopping-bag'
        ? Object.values(params.bagDetails ?? {}).some((v) => v !== undefined)
        : params.style === 'pillow'
          ? Object.values(params.pillowDetails ?? {}).some((v) => v !== undefined)
          : (params.style === 'insert' && ((params.options?.holes?.cols ?? 3) !== 3 || (params.options?.holes?.rows ?? 2) !== 2))
            || Object.entries(params.flapSizes ?? {}).some(([key, value]) => key !== 'standard' && value !== undefined);

/** What is left when the customer's sizes are taken back. */
export const resetFlaps = (params: BoxParams): FlapSizes | undefined => (params.flapSizes?.standard ? { standard: true } : undefined);

/** Flap sizes in another unit. */
export function convertFlaps(flaps: FlapSizes, from: BoxParams['unit'], to: BoxParams['unit']): FlapSizes {
    const out: FlapSizes = { ...flaps };
    for (const key of Object.keys(flaps) as (FlapKey | 'standard')[]) {
        if (key === 'standard' || isCount(key)) continue;
        const v = out[key];
        if (typeof v === 'number' && !isAngle(key)) out[key] = showFlap(key, toMm(v, from), to);
    }
    return out;
}

/** A product's parameters as a box newly picked from it starts: the plain tuck end boxes with Pacdora's flaps. */
export function newBoxParams(params: BoxParams): BoxParams {
    if (!hasFlapSizes(params) || params.flapSizes || params.options?.hangTab || (params.options?.bottom ?? 'tuck') !== 'tuck') return params;
    return { ...params, flapSizes: { standard: true } };
}
