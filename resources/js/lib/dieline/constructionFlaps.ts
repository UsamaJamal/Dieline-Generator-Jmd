import { isInsert310016 } from './styles/insert310016';
import type { BoxParams, FlapKey } from '../../types/design';
import { toMm } from './geometry';
import { clamp, dims } from './styles/parts';
import { folderGlueStep } from './pacdoraSteps';
import { hexagon112700EffectiveParams, measuredPolygonParams, polygonProfile } from './styles/polygonEditor';
import { envelope245031 } from './styles/envelope245031';

export const isAngle = (key: FlapKey) => ['glueAngle', 'glueAngleRight', 'dustAngle', 'tuckAngle', 'pocketAngle', 'pocketAngleRight'].includes(key);
export const isCount = (key: FlapKey) => key === 'cols' || key === 'rows';
const degrees = (ratio: number) => (Math.atan(ratio) * 180) / Math.PI;

// Keep the UI limits and the cutting geometry on the same physical measurement.
function sizing(p: BoxParams) {
    return (key: FlapKey, fallback: number, min: number, upper: number) => {
        const max = Math.max(min, upper);
        const saved = p.flapSizes?.[key];
        const value = typeof saved !== 'number' || !Number.isFinite(saved) ? fallback : isAngle(key) ? saved : toMm(saved, p.unit);
        return { min, max, value: clamp(value, min, max) };
    };
}

// A fillet removes the very tip of the theoretical triangle. Measure to the
// finished cut and recover the sharp construction point only for drawing.
function tipLoss(length: number, rise: number) {
    const slope = rise / (length * 0.48);
    return length * 0.05 * (Math.hypot(1, slope) - 1);
}

export function sealVertex(length: number, depth: number, shoulder: number) {
    let vertex = depth;
    for (let i = 0; i < 8; i++) vertex = depth + tipLoss(length, vertex - shoulder);
    return vertex;
}

export function slitFromFold(length: number, width: number, sealDepth: number) {
    const overlap = Math.max(0.02 * width - tipLoss(length, width * (0.53 - 0.275)), 0);
    return width - sealDepth + overlap;
}

export function envelopeDetails(p: BoxParams) {
    const { L, W } = dims(p);
    const size = sizing(p);
    const measured = envelope245031(p);
    const glue = size('glue', measured?.glue ?? clamp(L * 0.12, 10, 60), Math.min(6, L / 4), Math.min(60, L / 2));
    const previousAngle = p.flapSizes?.glueAngle;
    const oldDrop = typeof previousAngle === 'number' && Number.isFinite(previousAngle)
        ? glue.value * Math.tan(previousAngle * Math.PI / 180)
        : measured?.glueEndDrop ?? W * 0.045;
    const glueEndDrop = size('glueEndDrop', oldDrop, 0, Math.min(glue.value, W * 0.25));
    const glueRadius = size('glueRadius', measured?.glueRadius ?? Math.min(glue.value * 0.28, W * 0.06), 0, Math.min(glue.value / 2, W / 4));
    const defaultLoss = tipLoss(L, W * (0.53 - 0.275));
    const sealDepth = size('sealDepth', measured?.sealDepth ?? W * 0.53 - defaultLoss, W * 0.25, W * 0.75);
    const sealShoulder = size('sealShoulder', measured?.sealShoulder ?? W * 0.275, Math.min(8, sealDepth.value / 2), sealDepth.value * 0.9);
    const sealCornerRadius = size('sealCornerRadius', measured?.sealCornerRadius ?? 4, 0, Math.min(sealShoulder.value / 3, L / 10));
    // Fold the seal down and the back up. Keep the curved locking slit under the seal tip.
    const slotY = slitFromFold(L, W, sealDepth.value);
    const backDepth = size('backDepth', measured?.backDepth ?? W * 0.92, slotY + Math.min(10, W * 0.12), W);
    const backInset = size('backInset', measured?.backInset ?? 0, 0, Math.min(5, glue.value / 2, L * 0.1));
    const backTransition = size('backTransition', measured?.backTransition ?? 5, 1, Math.min(20, backDepth.value / 3));
    const backRadius = size(
        'backRadius',
        measured?.backRadius ?? Math.min(L * 0.03, backDepth.value * 0.3),
        0,
        Math.min((L - 2 * backInset.value) / 4, (backDepth.value - backTransition.value) / 2),
    );
    const r = clamp(L * 0.044, 4, 16);
    const slotDepth = size('slotDepth', measured && p.measuredPaperPreset ? 5 : r * (1 - Math.sin(Math.PI / 10)), 1, Math.min(12, backDepth.value - slotY - 1, L * 0.18));
    const slotWidth = size('slotWidth', measured && p.measuredPaperPreset ? 15 : 2 * r * Math.cos(Math.PI / 10), Math.min(6, L / 4), Math.min(45, L * 0.48));
    return {
        glue,
        glueEndDrop,
        glueRadius,
        sealDepth,
        sealShoulder,
        sealCornerRadius,
        backDepth,
        backInset,
        backTransition,
        backRadius,
        slotWidth,
        slotDepth,
        bleed: size('bleed', 3, 0, 10),
    };
}

// 246060 Manufacture. The catalogue's depth is the pocket length. The
// editor exposes only two dimensions. The raw SVGs are test fixtures.
const folderBoards: Record<string, number> = {
    'white-210g': .27, 'white-250g': .35, 'white-300g': .42, 'white-350g': .5, 'white-400g': .55,
    'kraft-190g': .26, 'kraft-250g': .33, 'kraft-350g': .46, 'art-200g': .2, 'art-350g': .32,
    'white-custom': .42, 'kraft-custom': .42, 'art-custom': .42,
    'corrugated-n': 1, 'corrugated-f': 1, 'corrugated-custom': 1,
};

export function folderProfile246060(p: BoxParams) {
    if (p.style !== 'folder' || !p.measuredPaperPreset || !p.flapSizes?.standard || p.construction !== 'folding'
        || Object.values(p.options ?? {}).some(Boolean)) return;
    const stock = p.measuredEditorStock ?? 'white-300g';
    if (!Object.hasOwn(folderBoards, stock)) return;
    const board = dims(p).t;
    // The board changes only the gaps beside the folds: a custom one leaves its own thickness there.
    const t = stock.endsWith('-custom') || Math.abs(folderBoards[stock] - board) < 1e-7 ? board : undefined;
    if (t !== undefined) return { t, bleedMm: stock.startsWith('corrugated-') ? 5 : 3 };
}

// Live 246060 pocket allowances in mm. Preserve the archived folder
// (including the 0.35 mm drawing) unless it is the new catalogue preset.
export function folderAllowance246060(p: BoxParams) {
    const { L, W, t } = dims(p);
    const profile = folderProfile246060(p);
    if (profile) return profile.t;
    if (p.style !== 'folder' || !p.flapSizes?.standard || Math.abs(L - 228.6) > 1e-6 || Math.abs(W - 304.8) > 1e-6) return;
    return Object.values(folderBoards).find(board => Math.abs(t - board) < 1e-6);
}

export function folderDetails(p: BoxParams) {
    const { L, W } = dims(p);
    const size = sizing(p);
    // The catalogue folder's pocket is a third of its height, its glue flaps step with the width of a cover.
    const measured = !!folderProfile246060(p);
    const pocketDepth = size('pocketDepth', measured ? Math.ceil(W / 3 - 1e-6) : 102, Math.min(30, W / 3), W * 0.6);
    const glue = size('glue', measured ? folderGlueStep(L) : Math.min(30, L * 0.2), Math.min(6, L / 5), Math.min(40, L / 3));
    const glueAngle = size('glueAngle', 15, 0, Math.min(40, degrees((pocketDepth.value * 0.4) / glue.value)));
    const spineGap = size('spineGap', folderAllowance246060(p) ?? 0.42, 0, Math.min(6, L / 10));
    const pocketAngle = size('pocketAngle', 15, 0, Math.min(35, degrees((L - spineGap.value - glue.value - 1) / pocketDepth.value)));
    const pocketDepthRight = size('pocketDepthRight', pocketDepth.value, Math.min(30, W / 3), W * 0.6);
    const glueRight = size('glueRight', glue.value, Math.min(6, L / 5), Math.min(40, L / 3));
    const glueAngleRight = size('glueAngleRight', glueAngle.value, 0, Math.min(40, degrees((pocketDepthRight.value * 0.4) / glueRight.value)));
    const pocketAngleRight = size('pocketAngleRight', pocketAngle.value, 0, Math.min(35, degrees((L - spineGap.value - glueRight.value - 1) / pocketDepthRight.value)));
    const pocketRadius = size('pocketRadius', 0, 0, Math.min(15, pocketDepth.value / 4, L / 8));
    const pocketRadiusRight = size('pocketRadiusRight', 0, 0, Math.min(15, pocketDepthRight.value / 4, L / 8));
    return { pocketDepth, pocketAngle, pocketRadius, pocketDepthRight, pocketAngleRight, pocketRadiusRight, spineGap, glue, glueAngle, glueRight, glueAngleRight, bleed: size('bleed', folderProfile246060(p)?.bleedMm ?? 3, 0, 10) };
}

/**
 * 112700 tuck-crease setback by caliper alone (custom-thickness sweep,
 * 100 x 50 and 900 x 300): 1.5t up to 0.5 mm, then t, on a 0.05 mm grid
 * (ties down), so the sheet height moves on a 0.1 mm grid. This one
 * formula reproduces every fixed grade (0.42 -> 0.65, 0.35 -> 0.50,
 * 0.55 -> 0.55) and the custom readings (0.51 -> 0.50, 0.8 -> 0.80);
 * the family (kraft/art/corrugated custom) does not enter it.
 */
export function polygonHexagonOffset(t: number) {
    const raw = t <= 0.5 ? 1.5 * t : t;
    return Math.round((raw - 1e-9) * 20) / 20;
}

export function polygonCorrugatedBoard(p: BoxParams) {
    const { L, D, t } = dims(p);
    if (p.style !== 'polygon' || p.options?.window) return undefined;
    // 112700 at any size (2026-12-30 sweep: N t=1 at 60 x 40, C/BE t=4 at
    // 900 x 300): board geometry from the caliper alone, t >= 0.8, where
    // custom kraft (to 0.8) and custom corrugated (from 0.8) meet. Keying
    // this off the stock left a 0.8 mm corrugated sheet on the paper path
    // whenever the stock slug was not carried in the params.
    if (p.options?.sides === 6) {
        return t >= 0.8 - 1e-7 ? t : undefined;
    }
    // 113010 at the measured Manufacture setting only, as before.
    return Math.abs(L - 120.6) < 0.001 && Math.abs(D - 161.6) < 0.001 &&
        t >= 1 - 1e-7 && t <= 3 + 1e-7 ? t : undefined;
}

// 112700 / 113010 Manufacture, tuck-crease setback from the measured lid reach.
// White 400 uses less setback than White 350 at this setting.
const polygonPaper = [
    { t: .20, offset: .30 }, { t: .32, offset: .50 },
    { t: .26, offset: .40 }, { t: .33, offset: .50 }, { t: .46, offset: .70 },
    { t: .27, offset: .40 }, { t: .35, offset: .50 },
    { t: .42, offset: .65 }, { t: .55, offset: .55 },
    // Keep the original .ai profile on 0.50 mm White 350.
];

export function polygonPaperBoard(p: BoxParams) {
    if (p.style !== 'polygon' || p.construction !== 'folding' || !p.options?.sides ||
        Object.entries(p.options ?? {}).some(([key, value]) => key !== 'sides' && value)) return;
    const { L, D, t } = dims(p);
    if (p.options.sides === 6) {
        // 112700 paper at any size: the caliper formula above, which the
        // fixed-grade table matches at 120.6 x 161.6 and at 900 x 300.
        // Interpolating between grades kinked at 0.55 and capped at 0.85,
        // so custom kraft at 0.6-0.8 drew the wrong sheet height.
        if (t >= 0.8 - 1e-7) return;
        return { t, offset: polygonHexagonOffset(t) };
    }
    if (Object.values(p.flapSizes ?? {}).some(value => value !== undefined)) return;
    if (Math.abs(L - 120.6) > 1e-6 || Math.abs(D - 161.6) > 1e-6) return;
    return polygonPaper.find(row => Math.abs(t - row.t) < 1e-6);
}

export function polygonDetails(params: BoxParams) {
    const effective = hexagon112700EffectiveParams(params);
    const measured = polygonProfile(effective);
    const p = measured ? measuredPolygonParams(effective, measured) : effective;
    const { L, D, t } = dims(p);
    const board = polygonCorrugatedBoard(p);
    const paper = polygonPaperBoard(measured ? { ...p, flapSizes: undefined } : p);
    const hex = p.options?.sides === 6;
    const size = sizing(p);
    // 112700 glue/tuck classes by side, read 2026-12-30 (D held 161.6, plus
    // 60 x 40, 150 x 100, 900 x 300, and a D=60 sweep of both sides of every
    // step): glue 13 to s=62, 16 at 63-125, 19 at 126-150, 25 at 151-175,
    // 35 at 176-200, 45 from 201; tuck 11 to s=59, 13 at 60-99, 15 at
    // 100-129, 20 at 130-179 and 25 from 180 (pinned at D=60 on White 300:
    // s=178 tuck 20, 1101 x 715.31; s=179 tuck 20, 1107 x 718.77; s=180
    // tuck 25, 1113 x 732.24). Decimal sides between integer probes were
    // not read. The tuck is also capped at ceil(D / 2): 500 x 33 reads
    // tuck 17 = min(25, ceil(33 / 2)) on Pacdora.
    const hexGlue = L <= 62 ? 13 : L <= 125 ? 16 : L <= 150 ? 19 : L <= 175 ? 25 : L <= 200 ? 35 : 45;
    const hexTuckSideClass = L < 60 ? 11 : L < 100 ? 13 : L < 130 ? 15 : L < 180 ? 20 : 25;
    const hexTuck = Math.min(hexTuckSideClass, Math.ceil(D / 2));
    const glue = size('glue', hex ? hexGlue : Math.min(16, L * 0.3), Math.min(6, L / 4), Math.min(hex ? 45 : 40, Math.max(L * 0.45, hex ? hexGlue : 0)));
    // Existing small cartons use the same 16 mm flap's end drop even on a narrower seam.
    const glueAngle = size(
        'glueAngle',
        degrees((16 * Math.tan(Math.PI / 12)) / Math.min(16, L * 0.3)),
        0,
        Math.min(45, degrees(((D - 2) * 0.4) / glue.value)),
    );
    const tuck = size('tuck', hex ? hexTuck : 15, Math.min(6, D / 4), Math.max(Math.min(40, D / 2, L * 0.75), hex ? hexTuck : 0));
    const lock = size('lock', 8, 2, Math.min(20, L / 4));
    const oct = p.options?.sides === 8;
    const measuredGap = paper?.t;
    // Hexagon board calipers take the same quantized setback as paper
    // (custom corrugated between 0.05 steps), not the raw caliper.
    const hexOffset = hex && (board || paper) ? polygonHexagonOffset(t) : undefined;
    const lockOffset = size('lockOffset', hexOffset ?? board ?? paper?.offset ?? 0.75, oct && !paper ? 0.5 : 0.2, Math.max(board ?? 0, Math.min(3, tuck.value / 4)));
    const lockNotch = size('lockNotch', measured ? Math.round(measured.t * 20) / 20 : 0.5, 0, Math.min(3, L * 0.05));
    const lockRadius = size('lockRadius', board ?? measuredGap ?? 0.5, oct && !paper ? 0.4 : 0.1, Math.min(lockOffset.value - (board || measuredGap ? 0 : 0.05), lock.value / 2));
    const tuckGap = size('tuckGap', board ?? measuredGap ?? 0.5, 0, Math.min(4, lock.value - lockRadius.value - 0.1));
    const tuckRadius = size('tuckRadius', 8, 0, Math.min(tuck.value - lockOffset.value - 1, (L - 2 * tuckGap.value) / 4));
    // The octagon has triangular flaps. Limit the apex to its original mitre so it clears the lid.
    // Score 17 spans the base of 113010's first 45-degree dust triangle.
    const base = oct && measured ? measured.scores[16] : undefined;
    const mitre = base ? Math.abs(base[0] - base[2]) / 2 : (L - 0.25) / 2;
    const dust = size('dust', oct ? mitre : Math.round(L / 2), Math.min(8, L / 4), oct ? mitre : Math.max(L / 2, Math.round(L / 2)));
    // Bleed stays with the material family when the stock is known
    // (custom kraft at 0.8 is still paperboard, 3 mm; custom corrugated
    // at 0.8 is 5 mm); only the cut geometry follows the caliper alone.
    const stock = p.measuredEditorStock;
    const bleedMm = measured?.bleedMm ?? (hex && (stock ? stock.startsWith('corrugated-') : !!board) ? 5 : 3);
    return { glue, glueAngle, tuck, tuckRadius, tuckGap, lock, lockOffset, lockNotch, lockRadius, dust, bleed: size('bleed', bleedMm, 0, 10) };
}

export function insertDetails(p: BoxParams) {
    const { L, W, D } = dims(p);
    const size = sizing(p);
    const grid = p.options?.holes;
    // The cutter omits holes smaller than 5 mm. Reserve a web between cuts.
    const count = (n: number, span: number) => {
        const max = Math.min(12, Math.floor((span * 0.9) / 5));
        return { value: clamp(Math.round(n), 1, 12), min: 1, max: Math.max(max, n) };
    };
    const measured = isInsert310016(p);
    // 310016 reduces the grid on the measured heavy boards, retaining the 36 mm holes.
    const stock = p.measuredEditorStock;
    const b = measured && stock === 'corrugated-b' && p.thickness === 3;
    const c = measured && (stock === 'corrugated-c' || stock === 'corrugated-be') && p.thickness === 4;
    const cols = count(c ? 2 : grid?.cols ?? 3, L);
    const rows = count(b || c ? 1 : grid?.rows ?? 2, W);
    const cell = Math.min(L / cols.value, W / rows.value);
    const relief = size('relief', measured ? Math.min(p.thickness, 1.5) : 1, 0.2, Math.min(8, L / 8, W / 8, D / 4));
    const halfWall = Math.min(L, W) / 2 - relief.value;
    const wallTaper = size('wallTaper', 0, 0, Math.min(D / 3, halfWall / 2));
    const wallRadius = size('wallRadius', 0, 0, Math.min(D / 2, (halfWall - wallTaper.value) / 2));
    const holeRadius = size('holeRadius', measured ? 18 : cell * 0.3, Math.min(2.5, cell * 0.45), cell * 0.45);
    const holeSize = size('holeSize', cell * 0.6, Math.min(5, cell * 0.9), cell * 0.9);
    const span = grid?.shape === 'square' ? holeSize.value : holeRadius.value * 2;
    // A and B are the outside margins of a centred grid, measured to the nearest hole edge.
    const margin = (key: 'marginX' | 'marginY', length: number, n: number) => {
        const free = length - span * n;
        if (n === 1) return { min: free / 2, max: free / 2, value: free / 2 };
        const web = Math.min(2, free / (n + 1));
        if (key === 'marginX' && (b || c)) return size(key, b ? 22 : 35, web, (free - (n - 1) * web) / 2);
        return size(key, (length - span - (n - 1) * Math.min(span * 1.5, length / n)) / 2, web, (free - (n - 1) * web) / 2);
    };
    return {
        relief,
        wallTaper,
        wallRadius,
        cols,
        rows,
        holeRadius,
        holeSize,
        marginX: margin('marginX', L, cols.value),
        marginY: margin('marginY', W, rows.value),
        bleed: size('bleed', measured ? 5 : 3, 0, 10),
    };
}
