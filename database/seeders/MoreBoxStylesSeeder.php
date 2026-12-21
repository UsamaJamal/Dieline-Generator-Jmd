<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * The 15 box styles added after the first 11, plus a few variants of existing styles made
 * with options (the same base style, different bottom / window / hang tab). Existing rows
 * with the same slug are left alone so admin edits survive re-running it.
 */
class MoreBoxStylesSeeder extends Seeder
{
    public const PRODUCTS = [
        // New base styles
        ['Sweet Box', 'sweet-box', 'mailer', [315, 202, 80, 1.5], ['sweetBox' => true]],
        ['Square Cosmetics Jar Box', 'square-cosmetics-jar-box', 'reverse-tuck', [50, 50, 45, 0.5], ['cosmeticsJar' => true]],
        ['Face Cream Open Tuck End Box', 'face-cream-open-tuck-end-box', 'reverse-tuck', [65, 65, 69, 0.5]],
        ['Flip Top Magnetic Gift Box', 'flip-top-magnetic-gift-box', 'rigid-magnetic-gift', [184, 104, 42.15, 2]],
        ['Drawer Gift Box', 'drawer-gift-box', 'drawer', [340, 240, 60, 0.5]],
        ['FEFCO 0427 Roll End Tray with Locking Cover', 'fefco-0427-roll-end-tray', 'mailer', [315, 202, 62, 1.5], ['fefco0427' => true]],
        ['Square Gift Cake Box with Lid', 'square-gift-cake-box-with-lid', 'roll-lid-base', [102, 101, 25, 0.5]],
        ['Double Snap Lock Auto Bottom Flip Top Box', 'double-snap-lock-auto-bottom-flip-top-box', 'double-snap-lock', [306, 201, 61, 1.5]],
        ['Body Lotion Box', 'body-lotion-box', 'reverse-tuck', [60, 45, 120, 0.5], ['bottom' => 'tuck', 'bodyLotion' => true], ['glue' => 13, 'glueAngle' => 15, 'tuck' => 13, 'lock' => 6, 'tuckRadius' => 7, 'tuckAngle' => 0, 'tuckGap' => 0.5, 'lockOffset' => 0.75, 'lockNotch' => 0.5, 'lockRadius' => 0.5, 'dust' => 29, 'dustRadius' => 7, 'dustAngle' => 13, 'dustGap' => 0.3, 'dustFoot' => 4, 'dustShoulderWidth' => 3, 'dustShoulderHeight' => 3, 'dustLidTop' => 3.5, 'dustLidFoot' => 4.5, 'dustLidGap' => 3.5, 'dustRelief' => 0.65, 'dustOffset' => 0.5, 'bleed' => 3]],
        ['Lock Flip Top Box', 'lock-flip-top-152020', 'flip-top', [151.6, 100.6, 60.6, 0.5], ['lockFlipTop' => true]],
        ['Perfume Box with Lid', 'perfume-box-with-lid', 'lid-base', [240, 200, 60, 1.5], ['perfumeLid' => true]],
        ['Tuck End Box with Arc Overlap Lids', 'arc-overlap-lids-box', 'reverse-tuck', [163.5, 62, 208, 1.5], ['arcOverlap' => true], ['glue' => 5, 'bleed' => 5]],
        ['Double Door Open Luxury Box', 'double-door-luxury-box', 'rigid-book', [123, 103, 41.5, 1.5], ['doubleDoor' => true]],
        ['Party Favor Box', 'party-favor-box', 'reverse-tuck', [160, 160, 160, 0.5], ['bottom' => 'snap-lock', 'partyFavor' => true], ['glue' => 25, 'bleed' => 3]],
        ['Shipping Box (RSC)', 'shipping-box', 'rsc', [300, 200, 150, 3]],
        ['Lid & Base Box', 'lid-base-box', 'lid-base', [200, 150, 80, 0.5]],
        ['FEFCO 0300 full telescope side slotted box (FTSSC)', 'fefco-0300-full-telescope', 'fefco-0300', [300, 200, 60, 1], []],
        ['FEFCO 0331 full telescope container', 'fefco-0331-full-telescope', 'fefco-0331', [300, 200, 60, 1.5], []],
        ['Self-Locking Tray', 'self-lock-tray', 'self-lock-tray', [200, 150, 50, 0.5]],
        ['Pizza Box', 'tuck-top-tray', 'hinged-lid-tray', [200, 200, 36, 1.5]], // E-flute
        ['Drawer Box', 'drawer-box', 'drawer', [150, 100, 50, 0.5]],
        ['Gable Box with Window', 'gable-box', 'gable', [300, 150, 180, 0.4], ['bottom' => 'snap-lock', 'window' => true]],
        ['FEFCO 0217 carrying handle top - snap lock bottom box', 'fefco-0217-carrying-handle', 'fefco-0217', [300, 150, 180, 1.5], ['bottom' => 'snap-lock']],
        ['Tray Box with Carry Handle', 'carry-handle-box', 'carry-handle', [203, 150, 52, 1.5]], // E-flute, as Pacdora's
        // Pacdora reference: 380 × 290 × 57 mm (14.9606 × 11.4173 × 2.2441 in).
        ['Flip Top Box with Front Tab Lock', 'flip-top-box', 'flip-top', [380, 290, 57, 0.5]],
        ['Buttonhole Face Cream Box', 'buttonhole-face-cream-box', 'reverse-tuck', [80, 75, 60, 0.4], ['bottom' => 'snap-lock', 'buttonholeFaceCream' => true], ['glue' => 16, 'glueAngle' => 15, 'tuck' => 13, 'lock' => 8, 'tuckRadius' => 7, 'tuckAngle' => 0, 'tuckGap' => 0.5, 'lockOffset' => 0.75, 'lockNotch' => 0.5, 'lockRadius' => 0.5, 'dust' => 37, 'dustRadius' => 11, 'dustAngle' => 13, 'dustGap' => 0.3, 'dustFoot' => 6, 'dustShoulderWidth' => 3, 'dustShoulderHeight' => 3, 'dustLidTop' => 3.5, 'dustLidFoot' => 4.5, 'dustLidGap' => 3.5, 'dustRelief' => 0.65, 'dustOffset' => 0.5, 'bleed' => 3]],
        ['Counter Display Box', 'display-box', 'display', [250, 150, 120, 1.5]], // E-flute, as Pacdora's
        ['Pillow Box', 'pillow-box', 'pillow', [160, 100, 40, 0.35]],
        ['Paper Shopping Bag', 'shopping-bag', 'shopping-bag', [260, 120, 320, 0.2]],
        ['Hexagon Box', 'hexagon-box', 'polygon', [58, 58, 120, 0.4], ['sides' => 6]], // length = side (regular hexagon, no width)
        ['Octagon Box', 'octagon-box', 'polygon', [42, 42, 80, 0.4], ['sides' => 8]], // length = side (regular octagon, no width)
        ['Envelope', 'envelope', 'envelope', [220, 110, 20, 0.15]],
        ['Presentation Folder', 'presentation-folder', 'folder', [230, 310, 100, 0.35]],
        ['Circular Insert Tray Box', 'box-insert', 'insert', [180, 120, 30, 1.5], ['holes' => ['rows' => 2, 'cols' => 3, 'shape' => 'round']]],
        ['Tuck End Box', 'gift-tuck-end-box', 'straight-tuck', [120, 60, 160, 0.4], ['giftTuckEnd' => true]],

        // Variants of existing styles, made with options only
        ['Auto Lock Bottom Box', 'auto-lock-bottom-box', 'reverse-tuck', [100, 60, 140, 0.4], ['bottom' => 'auto-lock']],
        ['Snap Lock Bottom Box', 'snap-lock-bottom-box', 'reverse-tuck', [100, 60, 140, 0.4], ['bottom' => 'snap-lock']],
        ['Window Box', 'window-box', 'reverse-tuck', [100, 60, 140, 0.4], ['window' => true, 'doubleTray' => true]],
        ['Hanging Window Box', 'hanging-window-box', 'reverse-tuck', [100, 40, 160, 0.4], ['hangTab' => true, 'window' => true]],
        ['Bakery Box with Window', 'bakery-window-box', 'hinged-lid-tray', [250, 250, 100, 0.5], ['window' => true]],
    ];

    public function run(): void
    {
        foreach (self::PRODUCTS as $row) {
            [$name, $slug, $style, [$length, $width, $depth, $thickness]] = $row;
            $construction = Product::constructionFor($style);
            $params = compact('style', 'length', 'width', 'depth', 'thickness') + ['unit' => 'mm', 'construction' => $construction];
            if (! empty($row[4])) {
                $params['options'] = $row[4];
            }
            if ($slug === 'gift-tuck-end-box') {
                $params['flapSizes'] = ['standard' => true, 'glue' => 15.5, 'tuck' => 14.5];
            }
            if (! empty($row[5])) {
                $params['flapSizes'] = $row[5];
            }
            Product::firstOrCreate(
                ['slug' => $slug],
                ['name' => $name, 'style' => $style, 'construction' => $construction, 'default_params' => $params, 'active' => true],
            );
        }
    }
}
