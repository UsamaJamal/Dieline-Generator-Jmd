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
    'flip-top-box',
    'pillow-box',
    'custom-dimensions-flip-top-flip-covers',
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
