import type { BoxParams } from '../../types/design';

/**
 * The hexagon and octagon boxes (and the hexagon box with a separate lid) are regular and sized like Pacdora's: their side length
 * (`length`) and height (`depth`). They have no width; `width` is kept equal to `length` and ignored.
 */
export const isRegularPolygon = (params: Pick<BoxParams, 'style'>) => params.style === 'polygon' || params.style === 'hex-lid-base';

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

/** Whether the box's inside size has a width to set and show. */
export const hasWidth = (params: Pick<BoxParams, 'style'>) => params.style === 'hexagon-tuck-variation' || (!isRegularPolygon(params) && !isRound(params));

/**
 * Whether it has a height (`depth`) to set and show. A presentation folder is flat: sized by its
 * covers (length × width), its pocket a set height; an envelope is sized by its face. `depth` is kept but ignored.
 */
export const hasDepth = (params: Pick<BoxParams, 'style'>) => params.style !== 'folder' && params.style !== 'envelope' && params.style !== 'hexagon-tuck-variation';

/**
 * The slotted shipping boxes, the roofing cord, the flip top gift, the hexagon lid, the board game box, the box with a locking lid, the easy flip top box, the hanging display box, the cake bag, the tuck top display, the cube box, the square mailer, the macaron box and the gift and book sleeve boxes' trays are sized like Pacdora's, from crease to crease (its "manufacture
 * dimensions"): the inside is about a board's thickness smaller.
 */
export const isCreaseSized = (params: Pick<BoxParams, 'style'>) => ['rsc', 'full-overlap', 'half-slotted', 'cord-gable', 'cake-gable', 'cake-handle', 'double-snap-lock', 'flip-top-gift', 'flip-top-insert', 'hex-lid-base', 'roll-lid-base', 'one-piece-folder', 'gift-drawer-insert', 'tuck-back-open', 'snap-back-open', 'four-fold-lid-base', 'sweet-lid-base', 'platform-lid-base', 'ribbon-tray', 'heart-lock', 'front-open', 'tear-open', 'square-box', 'triangle-twist', 'folding-display', 'tuck-end-handle', 'hanging-flip-top-window', 'slide-square-gift', 'flip-top-folio', 'fefco-0471', 'lock-lid-base', 'flip-top-easy', 'octagon-flip-top', 'cake-bag', 'tuck-top-display', 'cube', 'square-mailer', 'macaron', 'gift-sleeve', 'book-sleeve', 'gusset-auto-lock', 'auto-lock-lid', 'finger-lid-base', 'fefco-0409', 'hanging-display', 'hook-window', 'fish-hang', 'insert-divider', 'insert-covered', 'insert-tuck', 'insert-support'].includes(params.style);

/**
 * Whether the sheet's overall size is drawn around it. These boxes are many loose boards and papers
 * set out together, so the size of the whole layout means nothing.
 */
export const hasOverallSize = (params: Pick<BoxParams, 'style'>) => !['rigid-magnetic', 'rigid-book', 'rigid-drawer', 'rigid-shoulder', 'rigid-lid-base', 'rigid-double-door', 'rigid-double-door-open', 'rigid-magnetic-gift', 'rigid-jewelry', 'rigid-jewelry-drawer', 'rigid-jewelry-gift', 'rigid-flip-magnetic', 'rigid-lined-lid', 'rigid-flip-top-luxury', 'rigid-box-with-lid', 'rigid-luxury-360090', 'rigid-luxury-360151', 'gift-drawer-insert', 'front-open'].includes(params.style);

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
 * - 102051 (`hanging-flip-top-window`): the same (80 typed at 60 long came out 60).
 * - 156260 (`flip-top-folio`): a height above the length is drawn as the length (60 x 100 x 80 came out 60 high); above
 *   the width it stays (200 x 60 x 80).
 */
export function pacdoraFormSize(p: Pick<BoxParams, 'style' | 'length' | 'width' | 'depth'>): Partial<Pick<BoxParams, 'length' | 'width' | 'depth'>> {
    const out: Partial<Pick<BoxParams, 'length' | 'width' | 'depth'>> = {};
    if (p.style === 'fefco-0471') {
        const most = Math.min(p.width, p.length);
        if (p.depth > most) out.depth = most;
    } else if (p.style === 'flip-top-folio') {
        if (p.depth > p.length) out.depth = p.length;
    } else if (p.style === 'tuck-end-handle' || p.style === 'hanging-flip-top-window') {
        if (p.width > p.length) out.width = p.length;
    } else if (p.style === 'slide-square-gift') {
        if (p.width !== p.length) out.width = p.length;
        const depth = Math.min(2 * p.length, Math.max(p.length, p.depth));
        if (depth !== p.depth) out.depth = depth;
    }
    return out;
}
