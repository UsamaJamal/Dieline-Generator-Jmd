import type { BoxParams } from '../../types/design';
import { fromMm } from './geometry';

/**
 * The hexagon and octagon boxes (and the hexagon box with a separate lid) are regular and sized like Pacdora's: their side length
 * (`length`) and height (`depth`). They have no width; `width` is kept equal to `length` and ignored.
 */
export const isRegularPolygon = (params: Pick<BoxParams, 'style'>) => params.style === 'polygon' || params.style === 'hex-lid-base' || params.style === 'polygonal-lid-181220';

/**
 * The carton with triangle walls stands on a square: its width goes with its length, and its height stays between half
 * that and the whole of it. `change` is what the customer typed; the answer is what the box becomes.
 */
export function withSquareFloor(params: Pick<BoxParams, 'style' | 'length' | 'depth'>, change: Partial<Pick<BoxParams, 'length' | 'width' | 'depth' | 'thickness'>>) {
    if (params.style !== 'triangle-twist') return change;
    const side = change.length ?? change.width ?? params.length;
    return { ...change, length: side, width: side, depth: Math.min(side, Math.max(side / 2, change.depth ?? params.depth)) };
}

/** A paper tube is round: `length` is its inside diameter, `width` is kept equal to it and ignored. */
export const isRound = (params: Pick<BoxParams, 'style'>) => params.style === 'rigid-tube';

/** Pacdora 111100: every wall and side of the rhombus is `length`. `width` is kept equal to it and ignored. */
export const isRhombus = (params: Pick<BoxParams, 'style'>) => params.style === 'rhombus-lid-base-111100';

/** Whether the box's inside size has a width to set and show. */
export const hasWidth = (params: Pick<BoxParams, 'style'>) => params.style === 'hexagon-tuck-variation' || (!isRegularPolygon(params) && !isRound(params) && !isRhombus(params) && params.style !== 'gusseted-polygon-tube');

/**
 * Whether it has a height (`depth`) to set and show. A presentation folder is flat: sized by its
 * covers (length × width), its pocket a set height; an envelope is sized by its face. `depth` is kept but ignored.
 */
export const hasDepth = (params: Pick<BoxParams, 'style'>) => params.style !== 'folder' && params.style !== 'envelope' && params.style !== 'hexagon-tuck-variation';

/**
 * The slotted shipping boxes, the roofing cord, the flip top gift, the hexagon lid, the board game box, the box with a locking lid, the easy flip top box, the hanging display box, the cake bag, the tuck top display, the cube box, the square mailer, the macaron box and the gift and book sleeve boxes' trays are sized like Pacdora's, from crease to crease (its "manufacture
 * dimensions"): the inside is about a board's thickness smaller.
 */
export const isCreaseSized = (params: Pick<BoxParams, 'style' | 'options'>) => (params.style === 'mailer' && (!!params.options?.fefco0427 || !!params.options?.sweetBox)) || ['rsc', 'full-overlap', 'half-slotted', 'cord-gable', 'cake-gable', 'cake-handle', 'flip-top-fixed', 'double-snap-lock', 'flip-top-gift', 'flip-top-insert', 'hex-lid-base', 'roll-lid-base', 'one-piece-folder', 'gift-drawer-insert', 'tuck-back-open', 'snap-back-open', 'four-fold-lid-base', 'sweet-lid-base', 'platform-lid-base', 'ribbon-tray', 'heart-lock', 'front-open', 'tear-open', 'square-box', 'triangle-twist', 'folding-display', 'tuck-end-handle', 'ampoule-lock-top', 'gift-sleeve-128024', 'six-grid', 'lock-end', 'gusseted-polygon-tube', 'rotating-gift', 'hanging-flip-top-window', 'slide-square-gift', 'flip-top-folio', 'fefco-0471', 'lock-lid-base', 'flip-top-easy', 'octagon-flip-top', 'cake-bag', 'tuck-top-display', 'cube', 'square-mailer', 'macaron', 'gift-sleeve', 'sleeve-tuck-front', 'book-sleeve', 'gusset-auto-lock', 'auto-lock-lid', 'finger-lid-base', 'fefco-0409', 'hanging-display', 'hook-window', 'fish-hang', 'insert-divider', 'insert-covered', 'insert-tuck', 'insert-support', 'tree-holiday', 'tuck-round-lock', 'flip-top-renovate', 'flower-lid-base', 'four-sided-corner-flip-top', 'divider-folds', 'divider-monolithic', 'square-lid-base', 'flip-top-rectangle-150083', 'fefco-0421', 'fefco-0429', 'polygonal-lid-181220', 'double-ears-lid-base', 'tuck-snap-lock', 'flip-top-handle', 'buckle-lock-mailer'].includes(params.style);

/**
 * Whether the sheet's overall size is drawn around it. These boxes are many loose boards and papers
 * set out together, so the size of the whole layout means nothing. 128150 has none on Pacdora either, but 128091, of the
 * same style, names one for its tray and one for its sleeve.
 */
export const hasOverallSize = (params: Pick<BoxParams, 'style'> & Partial<Pick<BoxParams, 'giftTrayDrawer128091'>>) => !!params.giftTrayDrawer128091 || !['rigid-magnetic', 'rigid-book', 'rigid-drawer', 'rigid-shoulder', 'rigid-lid-base', 'rigid-double-door', 'rigid-double-door-open', 'rigid-magnetic-gift', 'rigid-jewelry', 'rigid-jewelry-drawer', 'rigid-jewelry-gift', 'rigid-flip-magnetic', 'rigid-lined-lid', 'rigid-flip-top-luxury', 'rigid-box-with-lid', 'rigid-luxury-360090', 'rigid-luxury-360151', 'rigid-square-drawer', 'rigid-book-handle', 'rigid-lotion-flip-top', 'gift-drawer-insert', 'front-open', 'lotion-lid-36601009', 'long-sleeve-drawer', 'rigid-open-gift', 'rigid-half-center-open', 'rigid-vslot-frame'].includes(params.style);

/** At the 362080 setting, the manufacture size is the interior chipboard floor and wall blank. */
export function doubleDoorManufactureAllowance(params: Pick<BoxParams, 'thickness' | 'rigid'>, key: 'length' | 'width' | 'depth' | 'thickness'): number {
    const board = params.rigid?.boardThickness ?? params.thickness;
    return key === 'thickness' ? 0 : key === 'depth' ? board : 2 * board;
}
/** The box's size as text: "L × W × D unit", without the width or height a style does not have. */
export function sizeText(params: Pick<BoxParams, 'style' | 'length' | 'width' | 'depth' | 'unit'>, sep = ' × ') {
    const parts = [
        isRound(params) ? `Ø${params.length}` : params.length,
        ...(hasWidth(params) ? [params.width] : []),
        ...(hasDepth(params) ? [params.depth] : []),
    ];
    return `${parts.join(sep)} ${params.unit ?? 'mm'}`;
}

/** Saved Pacdora 100010 manufacturing-size comparison, not a new catalogue default. */
export const REVERSE_TUCK_100010_REFERENCE = {
    params: { length: 120, width: 60, depth: 160, thickness: 0.5, unit: 'mm' },
    material: 'white-350g',
} as const;

/**
 * Pacdora 10001038 (Square Cosmetics Jar) size modes, in mm. The editor input
 * is the Manufacture size, which does not move with the board. Two Pacdora
 * captured at the 50 x 50 x 45 entered size and white 350 g (0.5 mm):
 * Manufacture Info inner 49.4 x 49.4 x 43.9, outer 50.4 x 50.4 x 45.9.
 * Inner/Outer mode keep those entered fields and reinterpret the knife size;
 * their captured Manufacture/Info triples are encoded below. The fallback
 * formula for other calipers and entered sizes is not Pacdora-verified.
 */
export function cosmeticsJarSizeModes(params: Pick<BoxParams, 'length' | 'width' | 'depth' | 'thickness' | 'unit'>) {
    const k = params.unit === 'in' ? 25.4 : 1;
    const [L, W, D, t] = [params.length, params.width, params.depth, params.thickness].map((v) => v * k);
    const observed = [
        { manufacture: [50, 50, 45], inner: [49.4, 49.4, 43.9], outer: [50.4, 50.4, 45.9] },
        { manufacture: [50.6, 50.6, 46.1], inner: [50, 50, 45], outer: [51, 51, 47] },
        { manufacture: [49.6, 49.6, 44.1], inner: [49, 49, 43], outer: [50, 50, 45] },
    ].find((row) => Math.abs(t - 0.5) < 1e-6 && row.manufacture.every((v, i) => Math.abs(v - [L, W, D][i]) < 1e-6));
    if (observed) {
        const triple = ([length, width, depth]: number[]) => ({ length, width, depth });
        return { manufacture: triple(observed.manufacture), inner: triple(observed.inner), outer: triple(observed.outer) };
    }
    // Live Pacdora custom white paperboard endpoints at the same entered
    // Manufacture size. Keep these screen readings ahead of the fallback.
    if (Math.abs(L - 50) < 1e-6 && Math.abs(W - 50) < 1e-6 && Math.abs(D - 45) < 1e-6) {
        const point = Math.abs(t - 0.2) < 1e-6
            ? { inner: [49.8, 49.8, 44.8], outer: [50.2, 50.2, 45.6] }
            : Math.abs(t - 0.8) < 1e-6
                ? { inner: [49, 49, 43.2], outer: [50.6, 50.6, 46.4] }
                : undefined;
        if (point) {
            const triple = ([length, width, depth]: number[]) => ({ length, width, depth });
            return { manufacture: { length: L, width: W, depth: D }, inner: triple(point.inner), outer: triple(point.outer) };
        }
    }
    const s = Math.max(0, Math.min(1, t - 0.5));
    const innerSide = t < 0.5 ? 2 * t : 1 + s;
    const outerSide = t < 0.5 ? t : 0.5 + 0.5 * s;
    const innerDepth = t < 0.5 ? 2 * t : 1 + 2.5 * s;
    const outerDepth = t < 0.5 ? t : 0.5 + 2 * s;
    return {
        manufacture: { length: L, width: W, depth: D },
        inner: { length: L - innerSide, width: W - innerSide, depth: D - innerDepth },
        outer: { length: L + outerSide, width: W + outerSide, depth: D + outerDepth },
    };
}

/** Screen-read 10001038 mode interpretation at the default white 350 g board. */
export function cosmeticsJarEffectiveParams(params: BoxParams): BoxParams {
    if (!params.options?.cosmeticsJar || params.unit !== 'mm' || Math.abs(params.thickness - 0.5) > 1e-6
        || params.length !== 50 || params.width !== 50 || params.depth !== 45) return params;
    const manufacture = params.cosmeticsJarSizeMode === 'inside' ? [50.6, 50.6, 46.1]
        : params.cosmeticsJarSizeMode === 'outer' ? [49.6, 49.6, 44.1] : undefined;
    if (!manufacture) return params;
    return { ...params, length: manufacture[0], width: manufacture[1], depth: manufacture[2], cosmeticsJarSizeMode: 'manufacture' };
}

/**
 * Pacdora 112310 (FEFCO 0217) size modes, in mm. The editor input is the
 * Manufacture size, which does not move with the board. At the catalogue
 * 302 x 152 x 182 mm size, these Inner and Outer values were read from the
 * editor Info panel after each material or thickness change had settled.
 * Other input sizes and calipers retain the older estimate pending a read.
 */
export function fefco0217SizeModes(params: Pick<BoxParams, 'length' | 'width' | 'depth' | 'thickness' | 'unit'>) {
    const k = params.unit === 'in' ? 25.4 : 1;
    const [L, W, D, t] = [params.length, params.width, params.depth, params.thickness].map((v) => v * k);
    const observed: Record<number, { inner: [number, number, number]; outer: [number, number, number] }> = {
        0.2: { inner: [301.8, 151.8, 181.8], outer: [302.2, 152.2, 182.4] },
        0.26: { inner: [301.7, 151.7, 181.7], outer: [302.22, 152.22, 182.48] },
        0.27: { inner: [301.7, 151.7, 181.7], outer: [302.24, 152.24, 182.51] },
        0.32: { inner: [301.6, 151.6, 181.6], outer: [302.24, 152.24, 182.56] },
        0.33: { inner: [301.6, 151.6, 181.6], outer: [302.26, 152.26, 182.59] },
        0.35: { inner: [301.6, 151.6, 181.6], outer: [302.3, 152.3, 182.65] },
        0.42: { inner: [301.5, 151.5, 181.5], outer: [302.34, 152.34, 182.76] },
        0.46: { inner: [301.4, 151.4, 181.4], outer: [302.32, 152.32, 182.78] },
        0.5: { inner: [301.4, 151.4, 181.4], outer: [302.4, 152.4, 182.9] },
        0.55: { inner: [301.3, 151.3, 181.3], outer: [302.4, 152.4, 182.95] },
        1: { inner: [301, 151, 181], outer: [303, 153, 184] },
        1.1: { inner: [301, 151, 181], outer: [303.2, 153.2, 184.3] },
        1.2: { inner: [301, 151, 181], outer: [303.4, 153.4, 184.6] },
        1.5: { inner: [300, 150, 180], outer: [303, 153, 184.5] },
        1.6: { inner: [300, 150, 180], outer: [303.4, 153.4, 185.1] },
        1.7: { inner: [300, 150, 180], outer: [303.4, 153.4, 185.1] },
        1.8: { inner: [300, 150, 180], outer: [303.6, 153.6, 185.4] },
        1.9: { inner: [300, 150, 180], outer: [303.8, 153.8, 185.7] },
        2: { inner: [300, 150, 180], outer: [304, 154, 186] },
        3: { inner: [298, 148, 178], outer: [304, 154, 187] },
        4: { inner: [297, 147, 177], outer: [305, 155, 189] },
        5: { inner: [296, 146, 176], outer: [306, 156, 191] },
    };
    const row = L === 302 && W === 152 && D === 182
        ? Object.entries(observed).find(([caliper]) => Math.abs(t - Number(caliper)) < 1e-6)?.[1]
        : undefined;
    if (row) {
        const [length, width, depth] = row.inner;
        const [outerLength, outerWidth, outerDepth] = row.outer;
        return {
            manufacture: { length: L, width: W, depth: D },
            inner: { length, width, depth },
            outer: { length: outerLength, width: outerWidth, depth: outerDepth },
        };
    }
    return {
        manufacture: { length: L, width: W, depth: D },
        inner: { length: L - 4 * t / 3, width: W - 4 * t / 3, depth: D - 4 * t / 3 },
        outer: { length: L + 2 * t / 3, width: W + 2 * t / 3, depth: D + 5 * t / 3 },
    };
}

/**
 * Pacdora 361011 (Flip Top Magnetic) size modes, in mm. Stored dimensions are
 * inside-based (Manufacture = stored + two boards across, one under the
 * depth), so the default stored 180 x 100 x 40.15 at 2 mm board shows
 * Manufacture 184 x 104 x 42.15. Recorded at 2 mm board: inner
 * 180 x 100 x 40, outer 190.3 x 109.3 x 47.6. The 0.5 / 4 mm values
 * (inner 183 x 103 x 41.5 / 176 x 96 x 38, outer 190.3 x 106.3 x 44.6 /
 * 192.3 x 113.3 x 51.6) are live Pacdora Info reads at the default
 * Manufacture size. Hence, from Manufacture: inner is two boards under
 * across and a board + 0.15 under in depth. At the default size outer
 * length gains two board increments above 3 mm. Outer
 * width two boards + 1.3 over and outer depth two boards + 1.45 over.
 * Thickness changes keep Manufacture fixed, so inner shrinks and outer
 * grows. Other Manufacture sizes use the same offsets (extrapolation).
 */
export function magnetic361011SizeModes(params: Pick<BoxParams, 'length' | 'width' | 'depth' | 'thickness' | 'unit' | 'rigid'>) {
    const k = params.unit === 'in' ? 25.4 : 1;
    const t = (params.rigid?.boardThickness ?? params.thickness) * k;
    const manufacture = {
        length: params.length * k + 2 * t,
        width: params.width * k + 2 * t,
        depth: params.depth * k + t,
    };
    const recordedOuterLength = Math.abs(manufacture.length - 184) < 1e-6
        && Math.abs(manufacture.width - 104) < 1e-6
        && Math.abs(manufacture.depth - 42.15) < 1e-6
        ? 190.3 + 2 * Math.max(0, t - 3) : undefined;
    return {
        manufacture,
        inner: {
            length: manufacture.length - 2 * t,
            width: manufacture.width - 2 * t,
            depth: manufacture.depth - t - 0.15,
        },
        outer: {
            length: recordedOuterLength ?? manufacture.length + 6.3,
            width: manufacture.width + 2 * t + 1.3,
            depth: manufacture.depth + 2 * t + 1.45,
        },
    };
}

export function acceptsReverseTuck100010Reference(params: BoxParams): boolean {
    if (params.style !== 'reverse-tuck' || params.construction !== 'folding') return false;
    if (Object.entries(params.options ?? {}).some(([key, value]) => key === 'bottom' ? value !== undefined && value !== 'tuck' : !!value)) return false;
    return !params.flapSizes || (params.flapSizes.standard === true &&
        !Object.entries(params.flapSizes).some(([key, value]) => key !== 'standard' && value !== undefined));
}

/**
 * A typed size as Pacdora's own form takes it on five of its boxes, where one dimension follows another instead of
 * being refused (read on its editor pages, December 2026). Returns only the dimensions that change; any unit.
 * - 156000 (`fefco-0471`): the height is never drawn above the width or the length; it comes down to the smaller
 *   (a width typed under the height lowers the height; 66 long x 102 wide was drawn 66 high, 83 x 102 at 83).
 * - 112043 (`tuck-end-handle`): a width above the length is drawn as the length (80.6 typed at 70.6 long came out 70.6).
 * - 16302001 (`slide-square-gift`): square, the width kept at the length, and the height from the length to twice it.
 * - 163020 (`flower-lid-base`): the same (150.9 typed at 100.6 came out a 150.9 cube, 20 at 100.6 as 20 x 20 x 40).
 * - 102051 (`hanging-flip-top-window`): the same (80 typed at 60 long came out 60).
 * - 310330 (`divider-monolithic`): the same (152 typed at 101 long came out 101).
 * - 156004 (`tuck-snap-lock`): no higher than wide or long (81.3 x 102 x 82 came out 81.3 high, 162.5 x 51 x 82 at 51).
 * - 156410 (`buckle-lock-mailer`): the same (75 x 132 x 82 came out 75 high, 150 x 66 x 82 at 66).
 * - 156200 (`flip-top-handle`): no higher than wide (305 x 50 x 100.5 came out 50 high).
 * - 181600 (`tree-holiday`): no lower a tree than 0.6 of its base (180 x 100 came out 108 high, 324 x 120 at 194.4).
 * - 156260 (`flip-top-folio`): a height above the length is drawn as the length (60 x 100 x 80 came out 60 high); above
 *   the width it stays (200 x 60 x 80).
 * - 18022001 (`cake-bag`): a width above the length comes back to the length (W400 typed at L300, H100.6, art 200 g
 *   reverted to 300 and cut 501.2 x 742.22, 2026-12-31). Lowering the length under an entered width leaves the
 *   width field as typed on Pacdora; the geometry cap in the generator covers that order (BoxSettings).
 * - 10201801 (`ampoule-lock-top`): a width above the length is drawn as the length (50 x 100 and 50 x 200).
 * - 203010 (`lock-end`): a height above the shorter of the two sides is drawn as that side (100 x 204 x 150 and 204 x 100 x 150 came out
 *   100 high); a width above the length stays (322 x 800).
 * - 150440 (`flip-top-fixed`): a height above a quarter of the length is drawn as that quarter.
 * - 128024 (`gift-sleeve-128024`): a width above the length is drawn as the length, a height above the width as the width.
 * - 36101108 (`rigid-lotion-flip-top`): a width above one and a half times the length is drawn as that (60 x 104 and 184 x 300).
 */
export function pacdoraFormSize(p: Pick<BoxParams, 'style' | 'length' | 'width' | 'depth' | 'giftTrayDrawer128091'> & Partial<Pick<BoxParams, 'options' | 'unit'>>): Partial<Pick<BoxParams, 'length' | 'width' | 'depth'>> {
    const least40 = fromMm(40, p.unit ?? 'mm');
    const out: Partial<Pick<BoxParams, 'length' | 'width' | 'depth'>> = {};
    // 10201103: width never above length; Pacdora clamps L15.6/W10.6/H20.6
    // (sweep 2026-12-31). Maximum not established (225 accepted).
    if (p.options?.buttonholeFaceCream) {
        const mm = p.unit === 'in' ? 1 / 25.4 : 1;
        const length = Math.max(p.length, 15.6 * mm);
        if (length !== p.length) out.length = length;
        const width = Math.min(Math.max(p.width, 10.6 * mm), length);
        if (width !== p.width) out.width = width;
        if (p.depth < 20.6 * mm) out.depth = 20.6 * mm;
    }
    // 112030: length and width are linked (W follows L), Pacdora
    // clamps L at 15 and H at 20.6 (sweep 2026-12-31). Maximum not
    // established (1000 accepted). Which field drives on Pacdora was
    // not read; width follows length as on the other square boxes.
    if (p.options?.partyFavor) {
        const mm = p.unit === 'in' ? 1 / 25.4 : 1;
        const length = Math.max(p.length, 15 * mm);
        if (length !== p.length) out.length = length;
        if (p.width !== length) out.width = length;
        if (p.depth < 20.6 * mm) out.depth = 20.6 * mm;
    }
    // 10001029: Pacdora clamps L15/W10.6/H15.6, W at most ~2.5L
    // (sweep 2026-12-31; 2.5 factor fitted, threshold not probed).
    if (p.options?.bodyLotion) {
        const mm = p.unit === 'in' ? 1 / 25.4 : 1;
        const length = Math.max(p.length, 15 * mm);
        if (length !== p.length) out.length = length;
        const width = Math.min(Math.max(p.width, 10.6 * mm), 2.5 * length);
        if (width !== p.width) out.width = width;
        if (p.depth < 15.6 * mm) out.depth = 15.6 * mm;
    }
    // 310140: Pacdora clamps L/W at 20.6 and H at 30.3 (sweep 2026-12-31).
    if (p.style === 'insert-support') {
        const mm = p.unit === 'in' ? 1 / 25.4 : 1;
        if (p.length < 20.6 * mm) out.length = 20.6 * mm;
        if (p.width < 20.6 * mm) out.width = 20.6 * mm;
        if (p.depth < 30.3 * mm) out.depth = 30.3 * mm;
    }
    // 15001103: height at most the length, comes down to it when typed
    // over. Width has no 2L + 2 cap: Pacdora accepted W912 at L304
    // (2026-12-31), so a length edit must not destructively clamp the
    // width (restoring the length then showed a different overall).
    // 151010: L/W clamp at 22, W at most L (re-inspection 2026-12-31;
    // H20 accepted).
    if (p.style === 'fefco-0409') {
        const mm = p.unit === 'in' ? 1 / 25.4 : 1;
        const length = Math.max(p.length, 22 * mm);
        if (length !== p.length) out.length = length;
        const width = Math.min(Math.max(p.width, 22 * mm), length);
        if (width !== p.width) out.width = width;
    }
    // 112290: Pacdora clamps L/W at 40, H at 40.6, max 2000, W at most L
    // (sweep 2026-12-31). Scoped to gable+window+snap-lock only.
    if (p.style === 'gable' && p.options?.window && (p.options.bottom ?? 'snap-lock') === 'snap-lock') {
        const mm = p.unit === 'in' ? 1 / 25.4 : 1;
        const length = Math.min(Math.max(p.length, 40 * mm), 2000 * mm);
        if (length !== p.length) out.length = length;
        const width = Math.min(Math.max(p.width, 40 * mm), length, 2000 * mm);
        if (width !== p.width) out.width = width;
        const depth = Math.min(Math.max(p.depth, 40.6 * mm), 2000 * mm);
        if (depth !== p.depth) out.depth = depth;
    }
    if (p.style === 'flip-top-gift') {
        if (p.depth > p.length) out.depth = p.length;
    }
    if (p.style === 'fefco-0471' || p.style === 'lock-end') {
        const most = Math.min(p.width, p.length);
        if (p.depth > most) out.depth = most;
    } else if (p.style === 'double-ears-lid-base') {
        const most = Math.min(p.width, p.length);
        if (p.depth > most) out.depth = most;
    } else if (p.style === 'magnet-flip-top-151040') {
        // From 40 long, no wider than long, and no deeper than half the width.
        const length = Math.max(least40, p.length), width = Math.min(p.width, length);
        const depth = Math.min(p.depth, Math.floor(width * 50 + 1e-6) / 100);
        if (length !== p.length) out.length = length;
        if (width !== p.width) out.width = width;
        if (depth !== p.depth) out.depth = depth;
    } else if (p.giftTrayDrawer128091 || p.style === 'flip-top-renovate' || p.style === 'cake-bag') {
        if (p.width > p.length) out.width = p.length;
    } else if (p.style === 'tuck-snap-lock' || p.style === 'buckle-lock-mailer') {
        const most = Math.min(p.width, p.length);
        if (p.depth > most) out.depth = most;
    } else if (p.style === 'flip-top-handle') {
        if (p.depth > p.width) out.depth = p.width;
    } else if (p.style === 'flip-top-folio' || p.style === 'fefco-0429' || p.style === 'fefco-0421' || p.style === 'sleeve-tuck-front' || p.style === 'sleeve-mailer') {
        if (p.depth > p.length) out.depth = p.length;
    } else if (p.style === 'tuck-end-handle' || p.style === 'ampoule-lock-top' || p.style === 'hanging-flip-top-window' || p.style === 'divider-monolithic' || p.style === 'back-open-auto-lock') {
        if (p.width > p.length) out.width = p.length;
        // 106010: 40 high or more.
        if (p.style === 'back-open-auto-lock' && p.depth < least40) out.depth = least40;
    } else if (p.style === 'christmas-heart-112060') {
        // From 40 long.
        if (p.length < 40) out.length = 40;
    } else if (p.style === 'tree-holiday') {
        const least = Math.round(p.length * 60) / 100;
        if (p.width < least) out.width = least;
    } else if (p.style === 'square-lid-base') {
        if (p.width > 2 * p.length) out.width = 2 * p.length;
    } else if (p.style === 'gift-sleeve-128024') {
        const width = Math.min(p.width, p.length);
        if (width !== p.width) out.width = width;
        if (p.depth > width) out.depth = width;
    } else if (p.style === 'rigid-lotion-flip-top') {
        if (p.width > 1.5 * p.length) out.width = 1.5 * p.length;
    } else if (p.style === 'flip-top-fixed') {
        if (p.depth > p.length / 4) out.depth = p.length / 4;
    } else if (p.style === 'slide-square-gift' || p.style === 'flower-lid-base') {
        if (p.width !== p.length) out.width = p.length;
        const depth = Math.min(2 * p.length, Math.max(p.length, p.depth));
        if (depth !== p.depth) out.depth = depth;
    }
    return out;
}
