import { measuredDimensionValue } from '@/lib/dieline/geometry';

// Use two-decimal labels for measured catalogue routes, including material checks.
const preciseSheetRoutes = new Set([
    'arc-overlap-lids-box', 'snap-lock-bottom-box', 'tuck-end-box-snap-lock', 'straight-tuck', 'reverse-tuck',
    'shopping-bag', 'carry-handle-box', 'tuck-top-tray', 'hexagon-box', 'octagon-box',
    'envelope', 'drawer-box', 'lid-base-box', 'tray', 'mailer-box', 'flip-top-gift-box',
    'window-box', 'hanging-window-box', 'auto-lock-bottom-box', 'presentation-folder',
    'bakery-window-box', 'popcorn-box', 'roofing-cord-buckle-bottom-box', 'custom-dimensions-boxes-with-lid',
    'square-double-opening-perfume-box', 'deep-square-perfume-box', 'double-door-rigid-gift-box', 'double-door-open-luxury-box',
    'perfume-box-with-lid', 'lock-flip-top-152020', 'easy-flip-top-box',
    'buttonhole-face-cream-box', 'buttonhole-ampoule-box', 'cake-box-with-window', 'custom-dimensions-boxes-with-lid',
    'hanging-display-box',
    'tray-boxes-handle',
    'party-favor-box',
    'custom-dimensions-inserts-dividers-supports',
    'custom-dimensions-tuck-end-folding-inserts',
    'body-lotion-box',
    'gable-box',
    'fefco-0409-gift',
    'five-panel-folder',
    'self-lock-tray',
    'four-corner-tray',
    'shipping-box',
    'custom-dimensions-inserts-dividers-one-piece',
    'custom-dimensions-inserts-dividers-folds',
    'custom-dimensions-inserts-dividers-monolithic',
    'custom-dimensions-inserts-dividers-full-covered',
    'seal-end',
    'burger-box',
    'sleeve',
    'rigid-lid-base',
    'luxury-box-with-lid', 'hand-cream-box-with-lid', 'square-jewelry-box',
    'flip-top-box',
    'pillow-box',
    'custom-dimensions-flip-top-flip-covers',
    'gift-box-with-window',
    'book-sleeve-box',
    'auto-lock-box-with-rope-holes',
    'box-with-lid-auto-lock-bottom',
    'box-with-lid-finger-buckles', 'flip-top-jewelry-box', 'jewellery-drawer-box', 'fefco-0416-one-piece-folder', 'gift-drawer-box-with-insert', 'tuck-end-boxes-back-open',
    'boxes-with-lid-flower-types', 'box-with-lid-body-lotion', 'open-gift-box', 'luxury-jewelry-gift-box',
    // 150040: Pacdora overall is fractional on most stocks (F 589.6 × 563.8,
    // paper custom t0.2 592.6 × 561); rounding to whole mm hid the material
    // change and read as a different overall from Pacdora's.
    'fefco-0421-tray-hinged-lid',
    // 156200: Pacdora overall is fractional on most stocks (F 566 × 842.8,
    // E 566 × 842.5, paper 566 × 841.73/841.65); rounding to whole mm hid
    // the material/thickness change and read as a different overall.
    'flip-top-box-with-handle-156200',
    // 156410: Pacdora overall is fractional on kraft/flutes (kraft-190g
    // 487.48 x 538.72, F 495.6 x 540.2); whole-mm rounding read as a
    // different overall on every material/thickness change.
    'buckle-lock-mailer-156410',
    // 188260: Pacdora overall is fractional on paper grades/customs
    // (white-350g 374.5 x 635.75, custom white t0.4 374.7 x 636);
    // whole-mm rounding hid the thickness change.
    'square-box-with-lid',
]);

/** Formats an already generated sheet in mm; never changes manufacturing inputs. */
export function formatSheetStatSize(slug: string | null | undefined, box: { width: number; height: number }): string {
    const precise = !!slug && preciseSheetRoutes.has(slug);
    const format = (mm: number) => precise ? measuredDimensionValue(mm) : Math.round(mm);
    return `${format(box.width)} × ${format(box.height)}`;
}
