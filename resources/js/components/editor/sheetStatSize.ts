import { measuredDimensionValue } from '@/lib/dieline/geometry';

// Use two-decimal labels for measured catalogue routes, including material checks.
const preciseSheetRoutes = new Set([
    'arc-overlap-lids-box', 'snap-lock-bottom-box', 'straight-tuck', 'reverse-tuck',
    'shopping-bag', 'carry-handle-box', 'tuck-top-tray', 'hexagon-box', 'octagon-box',
    'envelope', 'drawer-box', 'lid-base-box', 'tray', 'mailer-box', 'sweet-box', 'flip-top-gift-box',
    'window-box', 'hanging-window-box', 'auto-lock-bottom-box', 'presentation-folder',
    'bakery-window-box', 'popcorn-box', 'roofing-cord-buckle-bottom-box', 'custom-dimensions-boxes-with-lid',
    'square-double-opening-perfume-box', 'double-door-rigid-gift-box', 'double-door-open-luxury-box',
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
    'custom-dimensions-inserts-dividers-full-covered',
    'seal-end',
    'burger-box',
    'sleeve',
    'rigid-lid-base',
    'luxury-box-with-lid',
    'cosmetics-box-with-lid',
    'flip-top-box',
    'pillow-box',
    'custom-dimensions-flip-top-flip-covers',
    'gift-box-with-window',
    'book-sleeve-box',
    'auto-lock-box-with-rope-holes',
    'box-with-lid-auto-lock-bottom',
    'box-with-lid-finger-buckles', 'flip-top-jewelry-box', 'jewellery-drawer-box', 'jewelry-gift-box', 'flip-top-magnetic-gift-box-360110', 'custom-dimensions-box-with-lid-luxury-box', 'fefco-0416-one-piece-folder', 'gift-drawer-box-with-insert', 'tuck-end-boxes-back-open', 'auto-bottome-snap-lock-boxes-back-open', 'boxes-with-lid-four-folds', 'sweet-box-with-lid', 'gift-box-with-lid', 'custom-dimensions-tray-boxes-ribbon-holes', 'custom-dimensions-tuck-end-box-variations-heart-shaped', 'custom-dimensions-tuck-end-boxes-front-open', 'tuck-end-box-variations-tear-open', 'square-box', 'tuck-end-box-variations-triangle', 'folding-display-box', 'tuck-end-box-with-handle', 'hanging-flip-top-window-box', 'cake-box-with-handle', 'slide-square-gift-box',
    'flip-top-boxes-folio',
    'fefco-0471-polygonal-mailer',
    'flip-top-luxury-rigid-box',
    'rigid-box-with-lid',
    'luxury-rigid-box-360090',
    'luxury-rigid-box-360151',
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
