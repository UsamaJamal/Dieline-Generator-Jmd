import type { BoxParams, FlapKey } from '../../types/design';
import { toMm } from './geometry';
import { clamp, dims } from './styles/parts';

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
    const glue = size('glue', clamp(L * 0.12, 10, 60), Math.min(6, L / 4), Math.min(60, L / 2));
    const previousAngle = p.flapSizes?.glueAngle;
    const oldDrop = typeof previousAngle === 'number' && Number.isFinite(previousAngle)
        ? glue.value * Math.tan(previousAngle * Math.PI / 180)
        : W * 0.045;
    const glueEndDrop = size('glueEndDrop', oldDrop, 0, Math.min(glue.value, W * 0.25));
    const glueRadius = size('glueRadius', Math.min(glue.value * 0.28, W * 0.06), 0, Math.min(glue.value / 2, W / 4));
    const defaultLoss = tipLoss(L, W * (0.53 - 0.275));
    const sealDepth = size('sealDepth', W * 0.53 - defaultLoss, W * 0.25, W * 0.75);
    const sealShoulder = size('sealShoulder', W * 0.275, Math.min(8, sealDepth.value / 2), sealDepth.value * 0.9);
    const sealCornerRadius = size('sealCornerRadius', 4, 0, Math.min(sealShoulder.value / 3, L / 10));
    // Fold the seal down and the back up. Keep the curved locking slit under the seal tip.
    const slotY = slitFromFold(L, W, sealDepth.value);
    const backDepth = size('backDepth', W * 0.92, slotY + Math.min(10, W * 0.12), W);
    const backInset = size('backInset', 0, 0, Math.min(5, glue.value / 2, L * 0.1));
    const backTransition = size('backTransition', 5, 1, Math.min(20, backDepth.value / 3));
    const backRadius = size(
        'backRadius',
        Math.min(L * 0.03, backDepth.value * 0.3),
        0,
        Math.min((L - 2 * backInset.value) / 4, (backDepth.value - backTransition.value) / 2),
    );
    const r = clamp(L * 0.044, 4, 16);
    const slotDepth = size('slotDepth', r * (1 - Math.sin(Math.PI / 10)), 1, Math.min(12, backDepth.value - slotY - 1, L * 0.18));
    const slotWidth = size('slotWidth', 2 * r * Math.cos(Math.PI / 10), Math.min(6, L / 4), Math.min(45, L * 0.48));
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

export function folderDetails(p: BoxParams) {
    const { L, W } = dims(p);
    const size = sizing(p);
    const pocketDepth = size('pocketDepth', 102, Math.min(30, W / 3), W * 0.6);
    const glue = size('glue', Math.min(30, L * 0.2), Math.min(6, L / 5), Math.min(40, L / 3));
    const glueAngle = size('glueAngle', 15, 0, Math.min(40, degrees((pocketDepth.value * 0.4) / glue.value)));
    const spineGap = size('spineGap', 0.42, 0, Math.min(6, L / 10));
    const pocketAngle = size('pocketAngle', 15, 0, Math.min(35, degrees((L - spineGap.value - glue.value - 1) / pocketDepth.value)));
    const pocketDepthRight = size('pocketDepthRight', pocketDepth.value, Math.min(30, W / 3), W * 0.6);
    const glueRight = size('glueRight', glue.value, Math.min(6, L / 5), Math.min(40, L / 3));
    const glueAngleRight = size('glueAngleRight', glueAngle.value, 0, Math.min(40, degrees((pocketDepthRight.value * 0.4) / glueRight.value)));
    const pocketAngleRight = size('pocketAngleRight', pocketAngle.value, 0, Math.min(35, degrees((L - spineGap.value - glueRight.value - 1) / pocketDepthRight.value)));
    const pocketRadius = size('pocketRadius', 0, 0, Math.min(15, pocketDepth.value / 4, L / 8));
    const pocketRadiusRight = size('pocketRadiusRight', 0, 0, Math.min(15, pocketDepthRight.value / 4, L / 8));
    return { pocketDepth, pocketAngle, pocketRadius, pocketDepthRight, pocketAngleRight, pocketRadiusRight, spineGap, glue, glueAngle, glueRight, glueAngleRight, bleed: size('bleed', 3, 0, 10) };
}

export function polygonDetails(p: BoxParams) {
    const { L, D } = dims(p);
    const size = sizing(p);
    const glue = size('glue', Math.min(16, L * 0.3), Math.min(6, L / 4), Math.min(40, L * 0.45));
    // Existing small cartons use the same 16 mm flap's end drop even on a narrower seam.
    const glueAngle = size(
        'glueAngle',
        degrees((16 * Math.tan(Math.PI / 12)) / Math.min(16, L * 0.3)),
        0,
        Math.min(45, degrees(((D - 2) * 0.4) / glue.value)),
    );
    const tuck = size('tuck', 15, Math.min(6, D / 4), Math.min(40, D / 2, L * 0.75));
    const lock = size('lock', 8, 2, Math.min(20, L / 4));
    const oct = p.options?.sides === 8;
    const lockOffset = size('lockOffset', 0.75, oct ? 0.5 : 0.2, Math.min(3, tuck.value / 4));
    const lockNotch = size('lockNotch', 0.5, 0, Math.min(3, L * 0.05));
    const lockRadius = size('lockRadius', 0.5, oct ? 0.4 : 0.1, Math.min(lockOffset.value - 0.05, lock.value / 2));
    const tuckGap = size('tuckGap', 0.5, 0, Math.min(4, lock.value - lockRadius.value - 0.1));
    const tuckRadius = size('tuckRadius', 8, 0, Math.min(tuck.value - lockOffset.value - 1, (L - 2 * tuckGap.value) / 4));
    // The octagon has triangular flaps. Limit the apex to its original mitre so it clears the lid.
    const dust = size('dust', oct ? (L - 0.25) / 2 : 60, Math.min(8, L / 4), oct ? (L - 0.25) / 2 : L / 2);
    return { glue, glueAngle, tuck, tuckRadius, tuckGap, lock, lockOffset, lockNotch, lockRadius, dust, bleed: size('bleed', 3, 0, 10) };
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
    const cols = count(grid?.cols ?? 3, L);
    const rows = count(grid?.rows ?? 2, W);
    const cell = Math.min(L / cols.value, W / rows.value);
    const relief = size('relief', 1, 0.2, Math.min(8, L / 8, W / 8, D / 4));
    const halfWall = Math.min(L, W) / 2 - relief.value;
    const wallTaper = size('wallTaper', 0, 0, Math.min(D / 3, halfWall / 2));
    const wallRadius = size('wallRadius', 0, 0, Math.min(D / 2, (halfWall - wallTaper.value) / 2));
    const holeRadius = size('holeRadius', cell * 0.3, Math.min(2.5, cell * 0.45), cell * 0.45);
    const holeSize = size('holeSize', cell * 0.6, Math.min(5, cell * 0.9), cell * 0.9);
    const span = grid?.shape === 'square' ? holeSize.value : holeRadius.value * 2;
    // A and B are the outside margins of a centred grid, measured to the nearest hole edge.
    const margin = (key: 'marginX' | 'marginY', length: number, n: number) => {
        const free = length - span * n;
        if (n === 1) return { min: free / 2, max: free / 2, value: free / 2 };
        const web = Math.min(2, free / (n + 1));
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
        bleed: size('bleed', 3, 0, 10),
    };
}
