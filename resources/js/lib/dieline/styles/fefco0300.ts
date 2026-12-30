import type { BoxParams, DielinePieceSegments, DielineResult, DielineSegment, Panel, Pt } from '../../../types/design';
import { polygonsToPath, pt, rect, segmentToPath, toMm, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';

/**
 * Pacdora 160010 size modes reinterpret the same entered numbers
 * (live-read 2026-12-27, paid login, Abdullah Engineer Chrome):
 * Manufacture 302 x 204 x 61 at E-flute 1.5 draws base 424 x 326 /
 * lid 433 x 336.5; switching to Inner keeps 302 x 204 x 61 entered
 * and draws base 428 x 332 / lid 437 x 342.5; Outer keeps the same
 * entered numbers and draws base 413 x 312.5 / lid 422 x 323.
 * BB-flute 6 Inner likewise draws base 440 x 350 / lid 476 x 392.
 * So the generator works from inner size and the mode says what the
 * entered size means: Manufacture is inner + (4t/3, 8t/3, 2t/3),
 * Inner is inner itself, Outer is inner + (6t, 9t, 2t). White 210g
 * reads within 0.7 mm of these offsets (Inner base 424.6 x 327.6 /
 * lid 426.13 x 329.56; Outer base 421.99 x 324.18 / lid
 * 423.52 x 326.22); BB Outer is the narrow exception handled in
 * fefco0300Defaults below: Pacdora rewrites the entered size to
 * 296 x 193 x 58 (display only; the stored size stays 302 x 204 x
 * 61) and the flap defaults to SD 18 / tray 55 / lid 58 / radius 3 /
 * lid height 56 / fold 2 (base 380 x 272, lid 404 x 299).
 * Catalogue presets enter Manufacture size.
 */
function innerDims(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    if (!params.measuredPaperPreset || params.style !== 'fefco-0300') return { L, W, D, t };
    const mode = params.fefco0300SizeMode ?? 'manufacture';
    if (mode === 'inside') return { L, W, D, t };
    if (mode === 'outer') return { L: L - 6 * t, W: W - 9 * t, D: D - 2 * t, t };
    return { L: L - 4 * t / 3, W: W - 8 * t / 3, D: D - 2 * t / 3, t };
}

export function fefco0300SizeModes(params: BoxParams) {
    const { L, W, D, t } = innerDims(params);
    const inner = { length: L, width: W, depth: D };
    const manufacture = { length: L + 4 * t / 3, width: W + 8 * t / 3, depth: D + 2 * t / 3 };
    const outer = { length: L + 6 * t, width: W + 9 * t, depth: D + 2 * t };
    return { manufacture, inner, outer };
}

/**
 * Recorded [fit, shared] by thickness (see fefco0300Values): each material
 * default, plus the non-default calipers live-read 2026-12-27 (0.8, 1.1,
 * 1.25, 1.75, 2, 2.5, 3.5, 4.5, 5.5). Equal thickness matched across
 * grades in those reads, so thickness keying is safe; AA at 9 mm is the
 * one stock exception, handled in recordedFitShared.
 */
const RECORDED_FIT_SHARED: Record<number, [number, number]> = { 0.2: [0.7, 0.2], 0.26: [0.97, 0.74], 0.27: [0.99, 0.73], 0.32: [1.24, 0.68], 0.33: [1.26, 0.67], 0.35: [1.3, 0.65], 0.42: [1.59, 0.58], 0.46: [1.82, 0.54], 0.5: [1.9, 0.5], 0.55: [2.15, 0.55], 0.8: [3.1, 1.2], 1: [3.5, 1], 1.1: [3.7, 1.1], 1.2: [3.9, 1.2], 1.25: [4, 1.75], 1.75: [6.5, 2.25], 2: [7, 2], 2.5: [9.5, 2.5], 3.5: [13, 3.5], 4: [15.5, 4], 4.5: [18, 4.5], 5: [19, 5], 5.5: [21.5, 5.5], 6: [24, 6], 7: [27.5, 7], 8: [31, 8], 9: [36, 9] };

function recordedFitShared(t: number, stock?: string): [number, number] | undefined {
    return stock === 'corrugated-aa' && t === 9 ? [37.5, 9] : RECORDED_FIT_SHARED[t];
}

/**
 * A saved design or local draft made before the recorded fit/shared pairs
 * landed can carry the old generic defaults (fit 4t, shared t) materialised
 * as flapSizes overrides, which would keep drawing the old sheet size
 * (BC-flute: 905 x 375 instead of Pacdora's 904.5 x 374.5) because recorded
 * pairs only apply when no override is present. The same drop covers the
 * non-default calipers recorded 2026-12-27 (E at 2 mm: stale fit 8/shared 2
 * would mask SD 7; N/custom at 0.8 mm: stale 3.2/0.8 would mask 3.1/1.2).
 * Drop only an override that
 * exactly equals the old generic value at the catalogue size and differs
 * from the recorded pair; any other value is a customer choice and stays.
 * Material and size-mode choices in the draft are not touched.
 */
export function withoutStaleFefco0300Flaps(params: BoxParams, stock?: string): BoxParams {
    if (params.style !== 'fefco-0300' || !params.measuredPaperPreset || params.unit !== 'mm'
        || params.length !== 302 || params.width !== 204 || params.depth !== 61 || !params.flapSizes) return params;
    const t = params.thickness;
    const pair = recordedFitShared(t, stock ?? params.measuredEditorStock);
    if (!pair) return params;
    const flapSizes = { ...params.flapSizes };
    let changed = false;
    if (flapSizes.telescopeFit === 4 * t && pair[0] !== 4 * t) { flapSizes.telescopeFit = undefined; changed = true; }
    if (flapSizes.telescopeShared === t && pair[1] !== t) { flapSizes.telescopeShared = undefined; changed = true; }
    return changed ? { ...params, flapSizes } : params;
}


type Fefco0300Key = 'telescopeFit' | 'telescopeTrayCorner' | 'telescopeLidCorner' | 'telescopeShared' | 'telescopeLidHeight' | 'telescopeFoldOffset' | 'telescopeCornerRadius' | 'telescopeSpacing' | 'bleed';

/**
 * The one proven size-mode exception, kept narrow on purpose: BB-flute
 * at its 6 mm default, Outer mode, entered 302 x 204 x 61. Pacdora
 * then shows the entered size rewritten as 296 x 193 x 58 and resets
 * the flap defaults as if the board were 3 mm on a 51 mm depth
 * reference (fold 2, radius 3, shared 3, lid height 56, tray 55,
 * lid corner 58), except SD, which reads 18, not the 12 a 3 mm board
 * would give. The base sheet still follows the Outer formula above
 * (380 x 272) and the lid follows from those defaults (404 x 299).
 * No other stock, caliper, mode or entered size is claimed to do
 * this; the Outer sweep for B/C/A/BC/AA and BB at other calipers is
 * still unread, so the exception must not generalise.
 */
function isBbOuterException(params: BoxParams): boolean {
    return params.style === 'fefco-0300' && !!params.measuredPaperPreset && params.unit === 'mm'
        && params.length === 302 && params.width === 204 && params.depth === 61
        && params.thickness === 6 && params.measuredEditorStock === 'corrugated-bb'
        && params.fefco0300SizeMode === 'outer';
}

/** Display-only entered-size rewrite for the BB Outer exception above. */
export function fefco0300BbOuterDisplaySize(params: BoxParams): { length: number; width: number; depth: number } | undefined {
    return isBbOuterException(params) ? { length: 296, width: 193, depth: 58 } : undefined;
}

function fefco0300Defaults(params: BoxParams): Record<Fefco0300Key, number> {
    const { D, t } = innerDims(params);
    const bbOuter = isBbOuterException(params);
    // Pacdora 160010 Details panel, live-read 2026-12-27 in the paid login at
    // manufacture 302 x 204 x 61 (SD / tray / lid / radius / lid height / fold):
    // art 200g 0.2: 0.7/61/61/1/61.2/0, kraft 190g 0.26: 0.97/61.5/62/1/61.26/0.5,
    // white 210g 0.27: 0.99/61.5/62/1/61.27/0.5, art 350g 0.32: 1.24/61.5/62/1/61.32/0.5,
    // kraft 350g 0.46: 1.82/61.5/62/1/61.46/0.5, white 350g 0.5: 1.9/61.5/62/1/61.5/0.5,
    // white 400g 0.55: 2.15/61.5/62/1.5/61.55/0.5, N 1: 3.5/62/63/1.5/62/1,
    // F 1.2: 3.9/62/63/1.5/62.2/1, E 1.5: 6/62/63.5/1.5/62.5/1, B 3: 12/63/66/3/64/2,
    // BB 6: 24/65/71/6/67/4, BC 7: 27.5/66/73/7/68/5, AA 9: 37.5/67/76/9/70/6,
    // spacing 15, bleed 5. So the panel values are quantised, not the continuous
    // D + 4t/3 / D + 7t/3 / 2t/3 / t formulas: fold is 0 under 0.25 mm board,
    // else max(0.5, round(2t/3)); tray corner is manufacture depth + fold;
    // lid corner is lid height + fold rounded to the nearest 0.5; corner radius
    // is 1 up to 0.5 mm board, 1.5 under 2 mm, then the caliper itself.
    // Tray/lid corner label the panel only; corner radius and fold
    // offset also drive the drawn slot (generateFefco0300, proven on
    // the white 210g / E / BB SVG downloads). Lid height and SD matched.
    // The BB Outer exception substitutes the 3 mm / 51 mm reference values
    // noted above; its tray (55) and lid corner (58) then follow from the
    // same tray/lid-corner formulas on the Outer inner depth.
    const fold = bbOuter ? 2 : t < 0.25 ? 0 : Math.max(0.5, Math.round(2 * t / 3));
    const lidHeight = bbOuter ? 56 : D + 5 * t / 3;
    const cornerRadius = bbOuter ? 3 : t <= 0.5 ? 1 : t < 2 ? 1.5 : t;
    // Recorded Pacdora 160010 design sizes at the catalogue size, per material
    // default thickness (live-read 2026-12-24, every selectable material):
    // art custom 0.2 -> 864.1 x 327.3, kraft 190g 0.26 -> 864.49 x 328.23,
    // white 210g 0.27 -> 864.53 x 328.26, art 350g 0.32 -> 864.88 x 328.56,
    // kraft 250g 0.33 -> 864.92 x 328.59, white 250g 0.35 -> 865 x 328.65,
    // white 300g 0.42 -> 865.43 x 329.01, kraft 350g 0.46 -> 865.74 x 329.28,
    // white custom 0.5 -> 865.9 x 329.4, white 400g 0.55 -> 866.25 x 329.8,
    // N 1 -> 868.5 x 332.5, F 1.2 -> 869.3 x 333.5 (base 424 x 326, lid
    // 430.3 x 333.5; the generic 4t fit gave lid 431.2 x 334.4), C and BE
    // 4 -> 886.5 x 353.5 (lid 447.5 x 353.5; generic gave 448 x 354),
    // A 5 -> 892 x 360 (lid 453 x 360; generic gave 454 x 361), BB 6 ->
    // 899 x 368, BC 7 -> 904.5 x 374.5, AB 8 -> 910 x 381 (lid 471 x 381;
    // generic gave 472 x 382), AC 9 -> 917 x 389, AA 9 -> 918.5 x 390.5
    // (E 1.5 -> 872 x 336.5, B 3 -> 881 x 347, BB and AC already match the
    // formulas above). Overall width is 863 + 2t + fit and height is
    // 326 + 2t + fit + shared at this size, so these fit/shared pairs reproduce
    // each recorded design size exactly. The pairs are derived from the design
    // sizes, not read from Pacdora's flap panel. Non-default calipers were
    // live-read 2026-12-27 the same way (base always 424 x 326, shared =
    // lid height - 326 - 2t - SD): 0.8 -> SD 3.1/shared 1.2 (lid
    // 428.7 x 331.9), 1.1 -> 3.7/1.1 (429.9 x 333), 1.25 -> 4/1.75,
    // 1.75 -> 6.5/2.25, 2 -> 7/2 (435 x 339), 2.5 -> 9.5/2.5, 3.5 ->
    // 13/3.5, 4.5 -> 18/4.5, 5.5 -> 21.5/5.5; equal thickness matched
    // across grades, so they are keyed by thickness like the defaults.
    // Thicknesses with no recorded pair keep the formulas above and are
    // not claimed exact. AC and AA share t=9 but differ
    // by 1.5 mm, so AA is keyed by stock identity below, not thickness.
    // Drawn slot geometry follows the panel radius/fold values above
    // (BB radius 6 / fold 4, tongue walls centre +/-1 at bleed 5),
    // proven on the 2026-12-27 SVG downloads; see generateFefco0300.
    const pair = params.measuredPaperPreset && params.unit === 'mm' && params.length === 302 && params.width === 204 && params.depth === 61
        ? recordedFitShared(t, params.measuredEditorStock) : undefined;
    return {
        telescopeFit: bbOuter ? 18 : pair ? pair[0] : 4 * t,
        telescopeTrayCorner: Math.round((D + 2 * t / 3 + fold) * 2) / 2,
        telescopeLidCorner: Math.round((lidHeight + fold) * 2) / 2,
        telescopeShared: bbOuter ? 3 : pair ? pair[1] : t,
        telescopeLidHeight: lidHeight,
        telescopeFoldOffset: fold,
        telescopeCornerRadius: cornerRadius,
        telescopeSpacing: 15,
        bleed: 5,
    };
}

/**
 * Pacdora Details limits, extreme-entry clamped live 2026-12-27 at
 * Manufacture 302 x 204 x 61: BB 6 SD 12-30, tray 8-151, lid corner
 * 8-163, radius 1.5-12, lid height 10-67, fold 0-6, spacing 10-20,
 * bleed 2-10; white 210g SD 0.54-1.26, tray/lid 8-151, radius
 * 1-1.5, lid height 10-61.27, fold 0-0.5, bleed 3-10; art 200g SD
 * 0.4-0.9, radius 1-1.5, lid height 10-61.2, fold 0-0, bleed 3-10;
 * E 1.5 SD 3-7.5, tray 8-151, lid 8-154, radius 1.5-3, lid height
 * 10-62.5, fold 0-1.5, spacing 10-20, bleed 2-10. One formula set
 * fits all four reads: SD 2t to (default + t); tray corner 8 to half
 * the entered length; lid corner 8 to round((entered length + SD
 * current) / 2) (AA at SD 18 clamped lid 160 and E 400 mm long at
 * SD 7.5 clamped lid 204 on 2026-12-28, so the cap follows the SD
 * currently entered, rounded, not the SD default floored); lid
 * height 10 to its default; spacing 10-20. Radius,
 * fold and bleed split by material category: paper radius default-1.5
 * (white 400g default 1.5 is therefore locked at 1.5 both ways,
 * live-proven 2026-12-28; default-1 papers keep 1-1.5),
 * fold 0 to its default, bleed 3-10; corrugated radius 1.5 to twice
 * its default, fold 0 to the caliper, bleed 2-10. Category comes
 * from the stock identity; with no stock, board under 0.8 mm counts
 * as paper and 0.8 mm up as corrugated (the picker ranges meet
 * there). The corrugated fold cap is floored at the fold default so
 * the 0.8 mm default (fold 1) is not clamped by its own limit; that
 * caliper's limit itself is unread. Limits at other entered sizes
 * and in Inner/Outer mode follow the entered-length formulas above
 * and are extrapolations, not live reads. The internal shared
 * allowance is not a Pacdora field and keeps its local 0-15 clamp.
 */
export function fefco0300Limits(params: BoxParams): Record<Fefco0300Key, [number, number]> {
    const { L: enteredL, t } = dims(params);
    const defaults = fefco0300Defaults(params);
    const stock = params.measuredEditorStock;
    const paper = stock ? /^(white|kraft|art)-/.test(stock) : t < 0.8;
    const rawFitValue = params.flapSizes?.telescopeFit;
    const rawFit = isBbOuterException(params) && rawFitValue === 24 ? undefined : rawFitValue;
    const currentFit = clamp(typeof rawFit === 'number' && Number.isFinite(rawFit) ? toMm(rawFit, params.unit) : defaults.telescopeFit, 2 * t, defaults.telescopeFit + t);
    return {
        telescopeFit: [2 * t, defaults.telescopeFit + t],
        telescopeTrayCorner: [8, Math.max(8, enteredL / 2)],
        telescopeLidCorner: [8, Math.max(8, Math.round((enteredL + currentFit) / 2))], 
        telescopeShared: [0, 15],
        telescopeLidHeight: [10, defaults.telescopeLidHeight],
        telescopeFoldOffset: [0, paper ? defaults.telescopeFoldOffset : Math.max(t, defaults.telescopeFoldOffset)],
        telescopeCornerRadius: paper ? [Math.min(defaults.telescopeCornerRadius, 1.5), 1.5] : [1.5, defaults.telescopeCornerRadius * 2],
        telescopeSpacing: [10, 20],
        bleed: paper ? [3, 10] : [2, 10],
    };
}

export function fefco0300Values(params: BoxParams): Record<Fefco0300Key, number> {
    const defaults = fefco0300Defaults(params), limits = fefco0300Limits(params);
    // A draft that materialised the BB Manufacture defaults as overrides
    // (SD 24 / tray 65 / lid 71 / radius 6 / lid height 67 / fold 4 /
    // shared 6) must not mask the BB Outer exception defaults when the
    // mode switches; Pacdora resets them. A different value is a choice.
    const bbManufacture: Partial<Record<Fefco0300Key, number>> = {
        telescopeFit: 24, telescopeTrayCorner: 65, telescopeLidCorner: 71,
        telescopeShared: 6, telescopeLidHeight: 67, telescopeFoldOffset: 4,
        telescopeCornerRadius: 6,
    };
    const take = (key: Fefco0300Key) => {
        const raw = params.flapSizes?.[key];
        const value = isBbOuterException(params) && raw === bbManufacture[key] ? undefined : raw;
        const [min, max] = limits[key];
        return clamp(typeof value === 'number' && Number.isFinite(value) ? toMm(value, params.unit) : defaults[key], min, max);
    };
    return {
        telescopeFit: take('telescopeFit'), telescopeTrayCorner: take('telescopeTrayCorner'),
        telescopeLidCorner: take('telescopeLidCorner'), telescopeShared: take('telescopeShared'),
        telescopeLidHeight: take('telescopeLidHeight'), telescopeFoldOffset: take('telescopeFoldOffset'),
        telescopeCornerRadius: take('telescopeCornerRadius'), telescopeSpacing: take('telescopeSpacing'),
        bleed: take('bleed'),
    };
}

// A single outline owns the slot walls and their rounded ends. Appending a
// slit to a rectangular panel edge also cuts across the opening of the U.
function slotEnd(radius: number, inset: number) {
    // Local origin at the deepest point. Negative x faces the corner flap.
    // The 160010 DXF splits the wall-side quadratic where the crease meets
    // the curve. Its control point is the intersection of the two tangents.
    const points = [pt(-radius, -radius)];
    // The same quadratics, kept structured for exports (SVG Q, PDF/AI
    // cubic, DXF SPLINE): endpoints and controls are the curve the
    // sampled points already lie on, so no point moves.
    const quads: DielineSegment[] = [];
    const quad = (control: Pt, end: Pt) => {
        const start = points[points.length - 1];
        quads.push({ kind: 'quad', a: start, c: control, b: end });
        for (let i = 1; i <= 16; i++) {
            const t = i / 16, u = 1 - t;
            points.push(pt(
                u * u * start.x + 2 * u * t * control.x + t * t * end.x,
                u * u * start.y + 2 * u * t * control.y + t * t * end.y,
            ));
        }
    };
    quad(pt(-radius, 0), pt(0, 0));
    // inset 0 (art 200g fold offset) is the limit join 0: the second
    // quad collapses onto the deepest point, leaving the else branch.
    const join = inset > 0 ? Math.sqrt(inset * (2 * radius - inset)) : 0;
    if (inset > 0 && inset < radius) {
        quad(pt(radius * inset / join, 0), pt(join, -inset));
        quad(pt(radius, -radius + radius * (radius - join) / (radius - inset)), pt(radius, -radius));
    } else {
        quad(pt(radius, 0), pt(radius, -radius));
    }
    return { points, join, quads };
}

// Bleed tongue curve, local origin at the tongue tip, half-width h.
// Pacdora BB SVG/DXF (bleed 5, radius 6, h 1) draws four quadratics
// per slot, not the three of the scaled slotEnd: the wall-side quad
// is split in two (controls/endpoints measured below, scaled by h),
// while the join and corner-side quads are exactly the scaled
// slotEnd's. Per piece that is 16 lines + 16 quadratics, matching
// the BB download; the split constants are only proven at h 1.
function tongueQuads(h: number, scaledInset: number): DielineSegment[] {
    const rest = slotEnd(h, scaledInset).quads.slice(1);
    return [
        { kind: 'quad', a: pt(-h, -h), c: pt(-h, -0.425087 * h), b: pt(-0.917458 * h, -0.082542 * h) },
        { kind: 'quad', a: pt(-0.917458 * h, -0.082542 * h), c: pt(-0.574902 * h, 0), b: pt(0, 0) },
        ...rest,
    ];
}

function tonguePoints(h: number, scaledInset: number): Pt[] {
    const points: Pt[] = [];
    for (const seg of tongueQuads(h, scaledInset)) {
        if (seg.kind !== 'quad') continue;
        if (!points.length) points.push(seg.a);
        for (let i = 1; i <= 12; i++) {
            const t = i / 12, u = 1 - t;
            points.push(pt(
                u * u * seg.a.x + 2 * u * t * seg.c.x + t * t * seg.b.x,
                u * u * seg.a.y + 2 * u * t * seg.c.y + t * t * seg.b.y,
            ));
        }
    }
    return points;
}

function tray(part: 'base' | 'lid', length: number, width: number, height: number, radius: number, inset: number, bleed: number, tongue: boolean, endRecess = 0) {
    const floor = `${part}-base`;
    const W = length + 2 * height, H = width + 2 * height;
    const left = height, right = height + length;
    const tip = height + inset;
    const { points, join, quads } = slotEnd(radius, inset);
    const panels: Panel[] = [
        { id: floor, name: `${part} panel`, polygon: rect(left, height, length, width), foldAngle: 0, side: 'outside', part },
    ];
    // Keep the folded faces rectangular. Only the knife path carries the
    // small curves. All hinges end on the knife, including the offset folds.
    const folds: ReturnType<typeof hinge>[] = [];
    for (const side of ['left', 'right'] as const) {
        const x = side === 'left' ? 0 : right;
        const fx = side === 'left' ? left : right;
        const fold = hinge(pt(fx, tip), pt(fx, H - tip));
        folds.push(fold);
        panels.push({
            id: `${part}-${side}`, name: `${part} ${side}`, polygon: rect(x, tip, height, H - 2 * tip),
            hinge: fold, parentId: floor, foldAngle: 90, side: 'outside', part, foldStage: [0.3, 0.62],
        });
    }
    for (const end of ['back', 'front'] as const) {
        const back = end === 'back';
        const y = back ? height : H - height;
        const fold = hinge(pt(left + join, y), pt(right - join, y));
        folds.push(fold);
        panels.push({
            id: `${part}-${end}`, name: `${part} ${end}`, polygon: rect(left + radius, back ? 0 : y, length - 2 * radius, height),
            hinge: fold, parentId: floor, foldAngle: 90, side: 'outside', part, foldStage: [0.72, 1],
        });
        for (const side of ['left', 'right'] as const) {
            const x = side === 'left' ? 0 : right;
            const creaseY = back ? tip : H - tip;
            const cornerFold = hinge(pt(x, creaseY), pt(x + height, creaseY));
            folds.push(cornerFold);
            panels.push({
                id: `${part}-corner-${end}-${side}`, name: `${part} corner ${end}-${side}`,
                polygon: rect(side === 'left' ? 0 : right + radius, back ? 0 : H - tip, height - radius, tip),
                hinge: cornerFold, parentId: `${part}-${side}`, foldAngle: 90, side: 'inside', part, foldStage: [0, 0.25],
            });
        }
    }
    // Reflect the top left slot to obtain the other three. The bleed
    // outline is the cut outline offset by the bleed, so a slot wider
    // than the bleed keeps a tongue: walls radius-bleed either side of
    // the centreline, tip bleed short of the cut tip, wall ends level
    // with the cut wall ends. Pacdora BB SVG (2026-12-27 download,
    // bleed 5): cut walls centre +/-6, tip 4 past the end crease;
    // tongue walls centre +/-1, tip 1 before the end crease, join at
    // centre +0.9428 / 0.6667 before the tongue tip. That join and the
    // whole wall-side curve are exactly slotEnd scaled by
    // (radius-bleed)/radius for the join/corner-side quads; the
    // wall-side quad is split in two in Pacdora (four quads per slot,
    // see tongueQuads). White
    // 210g and E SVGs (radius 1 / 1.5 < bleed 5) have plain bleed.
    const outline = (margin: number, slot: Pt[]) => {
        const top = [pt(-margin, -margin), ...slot, ...slot.map(p => pt(W - p.x, p.y)).reverse(), pt(W + margin, -margin)];
        return [...top, ...top.map(p => pt(p.x, H - p.y)).reverse()];
    };
    // The lid end flap can sit recessed below the corner-flap edge:
    // Pacdora White 210g lid cut top edge is 0.23 mm below the piece
    // top between the slots (E/BB flush), and its bleed steps down
    // the same 0.23 mm. See generateFefco0300 for the recess value.
    const cut = outline(0, [pt(left - radius, 0), ...points.map(p => pt(left + p.x, tip + p.y)), pt(left + radius, endRecess)]);
    const tongueHalf = radius - bleed;
    const green = outline(bleed, tongue ? [
        pt(left - tongueHalf, -bleed),
        ...tonguePoints(tongueHalf, inset * tongueHalf / radius).map(p => pt(left + p.x, tip - bleed + p.y)),
        pt(left + tongueHalf, -bleed),
    ] : endRecess > 0 ? [
        pt(left + bleed - radius, -bleed),
        pt(left + bleed - radius, -bleed + endRecess),
    ] : []);

    // Structured segment chains mirroring the outlines above, for the
    // combined-sheet exports: same endpoints, slot/tongue curves as
    // quadratics instead of sampled chords.
    const line = (a: Pt, b: Pt): DielineSegment => ({ kind: 'line', a, b });
    const mapSeg = (seg: DielineSegment, f: (p: Pt) => Pt): DielineSegment =>
        seg.kind === 'quad' ? { kind: 'quad', a: f(seg.a), c: f(seg.c), b: f(seg.b) } : line(f(seg.a), f(seg.b));
    const reverseSeg = (seg: DielineSegment): DielineSegment =>
        seg.kind === 'quad' ? { kind: 'quad', a: seg.b, c: seg.c, b: seg.a } : line(seg.b, seg.a);
    const outlineSegments = (margin: number, slot: DielineSegment[] | null): DielineSegment[] => {
        if (!slot) {
            // Plain bleed rectangle, but Pacdora keeps a vertex on the
            // top edge at left - (bleed - radius) where the slot
            // feature collapsed (E base split x 57.5, lid 59; White
            // base 57, in piece coordinates): five lines per piece,
            // starting at that split point, as in the SVG/DXF.
            const split = pt(left - (margin - radius), -margin);
            const corners = [pt(-margin, -margin), pt(-margin, H + margin), pt(W + margin, H + margin), pt(W + margin, -margin)];
            return [line(split, corners[0]), line(corners[0], corners[1]),
                line(corners[1], corners[2]), line(corners[2], corners[3]),
                line(corners[3], split)];
        }
        const mirrored = [...slot].reverse().map((seg) => reverseSeg(mapSeg(seg, (p) => pt(W - p.x, p.y))));
        const top: DielineSegment[] = [
            line(pt(-margin, -margin), slot[0].a),
            ...slot,
            line(slot[slot.length - 1].b, mirrored[0].a),
            ...mirrored,
            line(mirrored[mirrored.length - 1].b, pt(W + margin, -margin)),
        ];
        const bottom = [...top].reverse().map((seg) => reverseSeg(mapSeg(seg, (p) => pt(p.x, H - p.y))));
        return [
            ...top,
            line(pt(W + margin, -margin), pt(W + margin, H + margin)),
            ...bottom,
            line(pt(-margin, H + margin), pt(-margin, -margin)),
        ];
    };
    const cutSlot: DielineSegment[] = [
        line(pt(left - radius, 0), pt(left - radius, tip - radius)),
        ...quads.map((seg) => mapSeg(seg, (p) => pt(left + p.x, tip + p.y))),
        line(pt(left + radius, tip - radius), pt(left + radius, endRecess)),
    ];
    // The tongue curve is the scaled slotEnd above, kept structured
    // the same way: its quadratics are the curve the sampled tongue
    // points lie on.
    // Stepped bleed when the end flap is recessed and the slot is
    // narrower than the bleed: the top bleed edge steps down by the
    // recess between x left + (bleed - radius) and its mirror
    // (White 210g lid: step at piece x 65.27, depth 0.23, twelve
    // lines for the piece; base five, seventeen in all).
    const bleedSlot: DielineSegment[] | null = tongue ? [
        line(pt(left - tongueHalf, -bleed), pt(left - tongueHalf, tip - bleed - tongueHalf)),
        ...tongueQuads(tongueHalf, inset * tongueHalf / radius)
            .map((seg) => mapSeg(seg, (p) => pt(left + p.x, tip - bleed + p.y))),
        line(pt(left + tongueHalf, tip - bleed - tongueHalf), pt(left + tongueHalf, -bleed)),
    ] : endRecess > 0 ? [
        line(pt(left + bleed - radius, -bleed), pt(left + bleed - radius, -bleed + endRecess)),
    ] : null;
    const segments: DielinePieceSegments = {
        part,
        cut: outlineSegments(0, cutSlot),
        crease: folds.map(({ a, b }) => line(a, b)),
        bleed: bleed > 0 ? outlineSegments(bleed, bleedSlot) : [],
    };

    const paths = (dx = 0, dy = 0) => {
        const move = (p: Pt) => pt(p.x + dx, p.y + dy);
        const moveSeg = (seg: DielineSegment) => mapSeg(seg, move);
        return {
            cutPath: polygonsToPath([cut.map(move)]),
            creasePaths: folds.map(({ a, b }) => segmentToPath({ a: move(a), b: move(b) })),
            bleedPath: bleed > 0 ? polygonsToPath([green.map(move)]) : '',
            exportSegments: [{
                part,
                cut: segments.cut.map(moveSeg),
                crease: segments.crease.map(moveSeg),
                bleed: segments.bleed.map(moveSeg),
            }],
        };
    };
    return { panels, paths, W, H };
}

export function generateFefco0300(params: BoxParams): DielineResult {
    const { L, W, D, t } = innerDims(params), v = fefco0300Values(params);
    const baseL = L + 4 * t / 3, baseW = W + 8 * t / 3, baseH = D + 2 * t / 3;
    const lidL = baseL + v.telescopeFit, lidW = baseW + v.telescopeFit + v.telescopeShared;

    // Drawn slot = panel corner radius / fold offset, proven on the
    // Pacdora SVG downloads measured 2026-12-27 (manufacture
    // 302 x 204 x 61, both pieces, all four corners each): white 210g
    // walls centre +/-1, tip 0.5 past the end crease, join +0.8660;
    // E-flute +/-1.5, tip 1, join +1.4142; BB-flute +/-6, tip 4, join
    // +5.6569. Join = sqrt(inset x (2 radius - inset)) and the crease
    // endpoints (corner crease at the tip, end crease ending at the
    // join) match slotEnd/tray exactly at those three stocks, so the
    // per-stock table is the panel table: radius 1 (paper to 0.5 mm),
    // 1.5 (white 400g, N, F, E), then the caliper (B 3, C/BE 4, A 5,
    // BB 6, BC 7, AB 8, AC/AA 9); inset 0 (art 200g), 0.5 (other
    // paper), 1 (N/F/E), 2 (B), 3 (C/BE/A), 4 (BB), 5 (BC/AB), 6
    // (AC/AA). Stocks between the three downloads follow the same
    // panel formulas, not a separate export each.
    const radius = v.telescopeCornerRadius;
    const inset = v.telescopeFoldOffset;
    // Bleed tongue wherever the slot radius exceeds the bleed (BB
    // directly evidenced; BC/AB/AC/AA at bleed 5 follow the same
    // offset rule, A radius 5 = bleed keeps plain bleed). Both trays
    // share this gate, so the combined bleedPath and the per-part
    // partPaths (Base/Lid views, exports) always agree.
    const tongue = radius > v.bleed;
    // Lid end-flap recess below the corner edge: the end flap length
    // is lid height + fold, measured from the lid-corner crease, so
    // when the quantised lid corner exceeds that sum the flap top
    // sits that far below the piece top. White 210g: lid corner 62
    // - (61.27 + 0.5) = 0.23, exactly the step in its Pacdora cut
    // and bleed; E (63.5 - 63.5) and BB (71 - 71) are flush. Other
    // stocks follow the same formula, not a separate export each.
    const lidRecess = params.measuredPaperPreset
        ? Math.max(0, v.telescopeLidCorner - (v.telescopeLidHeight + v.telescopeFoldOffset)) : 0;
    const base = tray('base', baseL, baseW, baseH, radius, inset, v.bleed, tongue);
    const lid = tray('lid', lidL, lidW, v.telescopeLidHeight, radius, inset, v.bleed, tongue, lidRecess);
    const lidX = base.W + v.telescopeSpacing;
    const baseY = Math.max(0, (lid.H - base.H) / 2);
    const lidY = Math.max(0, (base.H - lid.H) / 2);
    const place = (panels: Panel[], dx: number, dy: number) => panels.map(p => ({
        ...p,
        polygon: translate(p.polygon, dx, dy),
        hinge: p.hinge && hinge(pt(p.hinge.a.x + dx, p.hinge.a.y + dy), pt(p.hinge.b.x + dx, p.hinge.b.y + dy)),
    }));
    const sheet = buildDielineResult([...place(base.panels, 0, baseY), ...place(lid.panels, lidX, lidY)], {
        parts: ['base', 'lid'], combinedSheet: true, bleed: v.bleed,
    });
    const a = base.paths(0, baseY), b = lid.paths(lidX, lidY);
    return {
        ...sheet,
        cutPath: `${a.cutPath} ${b.cutPath}`,
        creasePaths: [...a.creasePaths, ...b.creasePaths],
        bleedPath: [a.bleedPath, b.bleedPath].filter(Boolean).join(' '),
        dxfBleed: true,
        partPaths: { base: base.paths(), lid: lid.paths() },
        exportSegments: [...a.exportSegments, ...b.exportSegments],
        // Only the measured 160010 preset exports on the Pacdora
        // combined sheet; a generic FEFCO 0300 keeps the plain export.
        ...(params.measuredPaperPreset ? { exportPresentation: 'fefco0300' as const } : {}),
    };
}
