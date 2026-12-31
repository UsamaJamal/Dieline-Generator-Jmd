import { measuredDimensionValue } from '@/lib/dieline/geometry';

// Use two-decimal labels for measured catalogue routes, including material checks.
const preciseSheetRoutes = new Set([
    'arc-overlap-lids-box', 'snap-lock-bottom-box', 'tuck-end-box-snap-lock', 'straight-tuck', 'reverse-tuck',
    'shopping-bag', 'carry-handle-box', 'tuck-top-tray', 'hexagon-box', 'octagon-box',
    'envelope', 'drawer-box', 'lid-base-box', 'tray', 'mailer-box', 'sweet-box', 'flip-top-gift-box',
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
    'face-cream-open-tuck-end-box',
    'skincare-box-with-lid',
    'arc-holes-paper-bag',
    'sliding-surprise-gift-box',
    'sleeve-food-box',
    'custom-dimensions-inserts-dividers-310370',
    'square-drawer-gift-box',
    'square-drawer-gift-box-36201103',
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
    'cosmetics-box-with-lid',
    'flip-top-box',
    'pillow-box',
    'custom-dimensions-flip-top-flip-covers',
    'gift-box-with-window',
    'book-sleeve-box',
    'auto-lock-box-with-rope-holes',
    'box-with-lid-auto-lock-bottom',
    'box-with-lid-finger-buckles', 'flip-top-jewelry-box', 'jewellery-drawer-box', 'jewelry-gift-box', 'flip-top-magnetic-gift-box-360110', 'custom-dimensions-box-with-lid-luxury-box', 'fefco-0416-one-piece-folder', 'gift-drawer-box-with-insert', 'tuck-end-boxes-back-open',
    'boxes-with-lid-flower-types', 'box-with-lid-body-lotion', 'open-gift-box', 'luxury-jewelry-gift-box',
    // 150040: Pacdora overall is fractional on most stocks (F 589.6 × 563.8,
    // paper custom t0.2 592.6 × 561); rounding to whole mm hid the material
    // change and read as a different overall from Pacdora's.
    'fefco-0421-tray-hinged-lid',
    'fefco-0429-tray-hinged-lid', // 150020: fractional on most stocks too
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
    // New10-A rigid boxes: sheets are fractional at the DXF defaults
    // (36012001 tray wrap 585.9 square, cover wrap 246.3 x 774;
    // 36010101 tray band 362.1 x 125.2, back strip 106.7 x 69.5;
    // 36010102 tray band 687.1 x 205.2, cover liner 217 x 352.7) and
    // move fractionally with the board; whole-mm rounding hid it.
    'square-magnetic-gift-box-36012001', 'square-magnetic-gift-box-36010101', 'open-square-magnetic-gift-box-36010102',
    // New10-B rigid boxes: every sheet is fractional at the DXF defaults
    // (36201104 drawer wrap 572.3 x 498.3, sleeve 351.4 x 539.8;
    // 36018003 wraps 196.3/226.3 square; 36101101 tray wrap 611.8
    // square, cover wrap 270.6 x 683.6) and moves fractionally with the
    // board; whole-mm rounding hid the thickness change on each sheet.
    'drawer-gift-box-36201104', 'jewelry-luxury-gift-box-36018003', 'flip-top-square-magnetic-box',
    // 111100/151040: Pacdora overall is fractional at the default stock
    // (111100 white-350g 349.5 x 271.02, 151040 301.5 x 352.15);
    // whole-mm rounding read 350 x 271 / 302 x 352 and hid every
    // material/thickness change.
    'rhombus-lid-and-base-box-111100', 'magnet-flip-top-box-151040',
    // 360120: every sheet is fractional (tray wrap 574.4 x 474.4, neck
    // wrap 370.6 x 666.75 at board 2); whole-mm rounding hid the board
    // change and read as a different overall from Pacdora's DXF.
    'shoulder-neck-box-360120',
    // 128091: sleeve 161 x 398.07 and tray 309 x 375.5 at white t=0.5
    // (160.4 x 397.88 at t=0.2); whole-mm rounding hid the thickness.
    'gift-tray-drawer-box-128091', 'auto-bottome-snap-lock-boxes-back-open', 'boxes-with-lid-four-folds', 'sweet-box-with-lid', 'gift-box-with-lid', 'custom-dimensions-tray-boxes-ribbon-holes', 'custom-dimensions-tuck-end-box-variations-heart-shaped', 'custom-dimensions-tuck-end-boxes-front-open', 'tuck-end-box-variations-tear-open', 'square-box', 'tuck-end-box-variations-triangle', 'folding-display-box', 'tuck-end-box-with-handle', 'folding-box-6-grid', 'cartons-lock-end-203010', 'flip-top-boxes-fixed', 'gift-sleeve-box-128024', 'easy-lock-top-tuck-end-ampoule-box', 'gusseted-polygonal-tube-box-with-integrated-lid', 'rotating-magnetic-gift-box', 'hanging-flip-top-window-box', 'cake-box-with-handle', 'slide-square-gift-box',
    'flip-top-boxes-folio',
    'fefco-0471-polygonal-mailer',
    'flip-top-luxury-rigid-box',
    'rigid-box-with-lid',
    'luxury-rigid-box-360090',
    'luxury-rigid-box-360151',
    'square-drawer-gift-box-36201102',
    'book-box-with-handle-361030',
    'flip-top-body-lotion-box-36101108',
    // 110430/102052: overall moves in sub-mm steps with custom thickness;
    // integer rounding hid the change in the editor sheet stat.
    'tuck-end-bottle-box',
    'christmas-eve-gift-box', 'flip-top-lock-box', 'square-perfume-box-with-lid',
    'tall-bottle-snap-cover-box', 'book-luxury-box',
    'fefco-0427-roll-end-tray', 'flip-top-magnetic-gift-box',
    'rigid-magnetic', // Pacdora 361011, same template as Flip Top Magnetic: a resized box can match either card, so both keep two decimals
    'square-cosmetics-jar-box', // Pacdora 10001038
    'drawer-gift-box', // Pacdora 128020 default White 210g: sleeve 342.11 x 639.97, tray 649.06 x 549.06 (White 350g: 342.5 x 640.2 / 648.6 x 548.6)
    'fefco-0217-carrying-handle', // Pacdora 112310: 952.5 x 440 paper, 952 x 439 E-flute
    'fefco-0300-full-telescope', // Pacdora 160010: 872 x 336.5 E-flute, 865.9 x 329.4 custom white
    'cake-paper-bag', // Pacdora 18022001: 980 x 1015.66 at 800 x 450 x 90 art 200g; whole-mm hid the last decimal
]);

/** Formats an already generated sheet in mm; never changes manufacturing inputs. */
export function formatSheetStatSize(slug: string | null | undefined, box: { width: number; height: number }): string {
    const precise = !!slug && preciseSheetRoutes.has(slug);
    // Pacdora 128020 truncates to 2dp (White210 sleeve 342.11, not
    // rounded 342.12; live 2026-12-28). Display only, this slug only.
    const trunc2dp = (mm: number) => Math.trunc((mm + 1e-9) * 100) / 100;
    const format = (mm: number) => slug === 'drawer-gift-box' ? trunc2dp(mm) : precise ? measuredDimensionValue(mm) : Math.round(mm);
    return `${format(box.width)} × ${format(box.height)}`;
}
