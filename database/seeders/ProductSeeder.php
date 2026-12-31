<?php

namespace Database\Seeders;

use App\Models\Material;
use App\Models\Product;
use Illuminate\Database\Seeder;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $products = [
            [
                'name' => 'FEFCO 0217 Carrying Handle Box',
                'slug' => 'fefco-0217-carrying-handle',
                'style' => 'fefco-0217',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'fefco-0217', 'length' => 302, 'width' => 152, 'depth' => 182, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'FEFCO 0300 Full Telescope Side Slotted Box',
                // Pacdora 160010: manufacture 302 x 204 x 61, inner 300 x 200 x 60,
                // outer 309 x 213.5 x 63, design 872 x 336.5 at E-flute 1.5 mm.
                'slug' => 'fefco-0300-full-telescope',
                'style' => 'fefco-0300',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'fefco-0300', 'length' => 302, 'width' => 204, 'depth' => 61, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                // Pacdora 150011 (flip-top mailer); roll-end layout, manufacture dimensions.
                // Design 590 x 576, inner/outer, flap defaults and greyed stocks
                // checked vs Pacdora 2026-12-24 at E 1.5 (A 5: 590 x 597);
                // cut/crease panel-by-panel not checked.
                'name' => 'FEFCO 0427 Roll End Tray with Locking Cover',
                'slug' => 'fefco-0427-roll-end-tray',
                'style' => 'mailer',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'mailer', 'length' => 315, 'width' => 202, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated', 'options' => ['fefco0427' => true]],
            ],
            [
                'name' => 'Drawer Gift Box',
                'slug' => 'drawer-gift-box',
                'style' => 'drawer',
                'construction' => 'folding',
                'default_params' => ['style' => 'drawer', 'length' => 341.6, 'width' => 241.6, 'depth' => 61, 'thickness' => 0.27, 'unit' => 'mm', 'construction' => 'folding', 'drawer128020' => true], // Pacdora default stock: 210 g white (0.27 mm)
            ],
            [
                'name' => 'Mailer Box',
                'slug' => 'mailer-box',
                'style' => 'mailer',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'mailer', 'length' => 300, 'width' => 200, 'depth' => 60, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Sweet Box',
                'slug' => 'sweet-box',
                'style' => 'mailer',
                'construction' => 'corrugated',
                // Pacdora 15001002 live: manufacture 315 x 202 x 80 mm,
                // E-flute 1.5 mm default, design 648 x 644 mm, bleed 5.
                'default_params' => ['style' => 'mailer', 'length' => 315, 'width' => 202, 'depth' => 80, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated', 'options' => ['sweetBox' => true]],
            ],
            [
                'name' => 'Reverse Tuck Box',
                'slug' => 'reverse-tuck',
                'style' => 'reverse-tuck',
                'construction' => 'folding',
                'default_params' => ['style' => 'reverse-tuck', 'length' => 100, 'width' => 60, 'depth' => 140, 'thickness' => 0.4, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                // Pacdora 10001038: Manufacture 50 x 50 x 45 mm, 350 g white
                // paperboard (0.5 mm), overall 212.5 x 166 mm, bleed 3.
                'name' => 'Square Cosmetics Jar Box',
                'slug' => 'square-cosmetics-jar-box',
                'style' => 'reverse-tuck',
                'construction' => 'folding',
                'default_params' => ['style' => 'reverse-tuck', 'length' => 50, 'width' => 50, 'depth' => 45, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding', 'options' => ['cosmeticsJar' => true]],
            ],
            [
                'name' => 'Straight Tuck Box',
                'slug' => 'straight-tuck',
                'style' => 'straight-tuck',
                'construction' => 'folding',
                'default_params' => ['style' => 'straight-tuck', 'length' => 100, 'width' => 60, 'depth' => 140, 'thickness' => 0.4, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Burger Box',
                'slug' => 'burger-box',
                'style' => 'burger',
                'construction' => 'folding',
                'default_params' => ['style' => 'burger', 'length' => 115, 'width' => 115, 'depth' => 85, 'thickness' => 0.4, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Open Tray',
                'slug' => 'tray',
                'style' => 'tray',
                'construction' => 'folding',
                'default_params' => ['style' => 'tray', 'length' => 180, 'width' => 120, 'depth' => 45, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Box Sleeve',
                'slug' => 'sleeve',
                'style' => 'sleeve',
                'construction' => 'folding',
                'default_params' => ['style' => 'sleeve', 'length' => 55, 'width' => 20, 'depth' => 105, 'thickness' => 0.35, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Rigid Lid & Base',
                'slug' => 'rigid-lid-base',
                'style' => 'rigid-lid-base',
                'construction' => 'rigid',
                // Pacdora 366010 default: 180 × 100 × 40 mm.
                'default_params' => [
                    'style' => 'rigid-lid-base',
                    'length' => 180,
                    'width' => 100,
                    'depth' => 40,
                    'thickness' => 2.0,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2.0, 'turnIn' => 15, 'lidClearance' => 1.4],
                ],
            ],
            [
                'name' => 'Rigid Magnetic Closure',
                'slug' => 'rigid-magnetic',
                'style' => 'rigid-magnetic',
                'construction' => 'rigid',
                'default_params' => [
                    'style' => 'rigid-magnetic',
                    'length' => 220,
                    'width' => 160,
                    'depth' => 70,
                    'thickness' => 2.0,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2.0, 'turnIn' => 18, 'magnet' => true],
                ],
            ],
            [
                // Pacdora 361011 default: Manufacture 184 x 104 x 42.15 mm at 2 mm board
                // (inner 180 x 100 x 40, outer 190.3 x 109.3 x 47.6). Stored inside size
                // is 180 x 100 x 40.15 so the rigid formula (manufacture = inside +
                // 2 x board, depth + board) displays the Pacdora Manufacture size.
                'name' => 'Flip Top Magnetic Box',
                'slug' => 'flip-top-magnetic-gift-box',
                'style' => 'rigid-magnetic',
                'construction' => 'rigid',
                'default_params' => [
                    'style' => 'rigid-magnetic',
                    'length' => 180,
                    'width' => 100,
                    'depth' => 40.15,
                    'thickness' => 2.0,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2.0, 'turnIn' => 18, 'magnet' => true],
                ],
            ],
            [
                'name' => 'Rigid Drawer Box',
                'slug' => 'rigid-drawer',
                'style' => 'rigid-drawer',
                'construction' => 'rigid',
                'default_params' => [
                    'style' => 'rigid-drawer',
                    'length' => 180,
                    'width' => 120,
                    'depth' => 45,
                    'thickness' => 2.0,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2.0, 'turnIn' => 16, 'lidClearance' => 1.5, 'ribbonPull' => true],
                ],
            ],
            [
                'name' => 'Square Drawer Gift Box',
                'slug' => 'square-drawer-gift-box',
                'style' => 'rigid-drawer',
                'construction' => 'rigid',
                'default_params' => ['style' => 'rigid-drawer', 'length' => 210, 'width' => 210, 'depth' => 60, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 16, 'lidClearance' => 1.5, 'ribbonPull' => true]],
            ],
            [
                'name' => 'Long Sleeve Gift Drawer Box',
                'slug' => 'long-sleeve-drawer-gift-box',
                'style' => 'long-sleeve-drawer',
                'construction' => 'rigid',
                // Pacdora 360210, DXF at 304 x 84 x 84 mm on 2 mm greyboard (2026-12-24):
                // rigid drawer tube with a shorter sleeve sliding over it.
                'default_params' => ['style' => 'long-sleeve-drawer', 'length' => 304, 'width' => 84, 'depth' => 84, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 30, 'lidClearance' => 1], 'flapSizes' => ['standard' => true]],
            ],
            [
                'name' => 'Sleeve Drawer Perfume Box',
                'slug' => 'sleeve-drawer-perfume-box',
                'style' => 'rigid-drawer',
                'construction' => 'rigid',
                // Pacdora 36201105 DXF 170 x 130 x 35 mm, board 2 mm, five sheets.
                'default_params' => ['style' => 'rigid-drawer', 'length' => 170, 'width' => 130, 'depth' => 35, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'lidClearance' => 1.5]],
            ],
            [
                // Pacdora 36201103 (Farukh): same name/size as 36201101 above, sleeve wrap 2 mm longer.
                'name' => 'Square drawer gift box',
                'slug' => 'square-drawer-gift-box-36201103',
                'style' => 'rigid-drawer',
                'construction' => 'rigid',
                'default_params' => ['style' => 'rigid-drawer', 'length' => 210, 'width' => 210, 'depth' => 60, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'options' => ['squareDrawer36201103' => true], 'rigid' => ['boardThickness' => 2, 'turnIn' => 16, 'lidClearance' => 1.5, 'ribbonPull' => true]],
            ],
            [
                'name' => 'FEFCO Five panel folder (FPF)',
                'slug' => 'fefco-0409-gift',
                'style' => 'fefco-0409',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'fefco-0409', 'length' => 305, 'width' => 202, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'FEFCO 0421 Tray with Hinged Lid',
                'slug' => 'fefco-0421-tray-hinged-lid',
                'style' => 'fefco-0421',
                'construction' => 'corrugated',
                // Pacdora 150040 DXF: 310 x 203.5 x 62 mm, E-flute 1.5 mm.
                'default_params' => ['style' => 'fefco-0421', 'length' => 310, 'width' => 203.5, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'FEFCO 0429 Tray with Hinged Lid',
                'slug' => 'fefco-0429-tray-hinged-lid',
                'style' => 'fefco-0429',
                'construction' => 'corrugated',
                // Pacdora 150020 DXF: 313 x 202 x 62 mm, E-flute 1.5 mm.
                'default_params' => ['style' => 'fefco-0429', 'length' => 313, 'width' => 202, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Barbie favor box',
                'slug' => 'barbie-favor-box',
                'style' => 'barbie-favor-112100',
                'construction' => 'folding',
                'default_params' => ['style' => 'barbie-favor-112100', 'length' => 150, 'width' => 93, 'depth' => 350, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Barbie gift box',
                'slug' => 'barbie-gift-box',
                'style' => 'barbie-gift',
                'construction' => 'folding',
                'default_params' => ['style' => 'barbie-gift', 'length' => 120, 'width' => 60, 'depth' => 180, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Tray Boxes Handle',
                'slug' => 'tray-boxes-handle',
                'style' => 'tray-handles',
                'construction' => 'folding',
                'default_params' => ['style' => 'tray-handles', 'length' => 91, 'width' => 61, 'depth' => 41, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Gift Box with Window',
                'slug' => 'gift-box-with-window',
                'style' => 'gift-box-with-window',
                'construction' => 'folding',
                // Pacdora 112046, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'gift-box-with-window', 'length' => 180, 'width' => 100, 'depth' => 210, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'House Gift Box',
                'slug' => 'house-gift-box',
                'style' => 'house-gift',
                'construction' => 'folding',
                'default_params' => ['style' => 'house-gift', 'length' => 140, 'width' => 125, 'depth' => 105, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Square Double opening perfume box',
                'slug' => 'square-double-opening-perfume-box',
                'style' => 'rigid-lid-base',
                'construction' => 'rigid',
                'default_params' => ['style' => 'rigid-lid-base', 'length' => 230, 'width' => 220, 'depth' => 60, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'lidClearance' => 1.9, 'reference' => 'square-double-opening-perfume']],
            ],
            [
                'name' => 'Deep Square Perfume Box',
                'slug' => 'deep-square-perfume-box',
                'style' => 'rigid-shoulder',
                'construction' => 'rigid',
                // Pacdora 36018007: 230 x 220 x 60 mm Manufacture, 2 mm board,
                // 20 mm turn-ins, 25 mm lid, interior frame 23 mm above the base.
                'default_params' => ['style' => 'rigid-shoulder', 'length' => 230, 'width' => 220, 'depth' => 60, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'lidDepth' => 25, 'shoulderHeight' => 23]],
            ],
            [
                'name' => 'Square Jewelry Box',
                'slug' => 'square-jewelry-box',
                'style' => 'rigid-vslot-frame',
                'construction' => 'rigid',
                // Pacdora 36018006: 55 x 55 x 27 mm Manufacture, 1 mm board,
                // two identical halves over a V-slot interior frame, DXF-measured.
                'default_params' => ['style' => 'rigid-vslot-frame', 'length' => 55, 'width' => 55, 'depth' => 27, 'thickness' => 1, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 1, 'turnIn' => 15], 'flapSizes' => ['standard' => true]],
            ],
            [
                'name' => 'Rigid Shoulder & Neck',
                'slug' => 'rigid-shoulder',
                'style' => 'rigid-shoulder',
                'construction' => 'rigid',
                'default_params' => [
                    'style' => 'rigid-shoulder',
                    'length' => 180,
                    'width' => 130,
                    'depth' => 75,
                    'thickness' => 2.0,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2.0, 'turnIn' => 18, 'lidDepth' => 35, 'lidClearance' => 1.5, 'shoulderHeight' => 20],
                ],
            ],
            [
                'name' => 'Rigid Book Style',
                'slug' => 'rigid-book',
                'style' => 'rigid-book',
                'construction' => 'rigid',
                'default_params' => [
                    'style' => 'rigid-book',
                    'length' => 210,
                    'width' => 150,
                    'depth' => 55,
                    'thickness' => 2.0,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2.0, 'turnIn' => 18],
                ],
            ],
            [
                'name' => 'Cake Paper Bag',
                'slug' => 'cake-paper-bag',
                'style' => 'cake-bag',
                'construction' => 'folding',
                // Pacdora 18022001: 6.2992 × 3.9606 × 3.9606 in.
                'default_params' => ['style' => 'cake-bag', 'length' => 160, 'width' => 100.6, 'depth' => 100.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Tuck Top Display Box',
                'slug' => 'tuck-top-display-box',
                'style' => 'tuck-top-display',
                'construction' => 'folding',
                // Pacdora 15130001: 4.0551 × 4.2126 × 2.874 in.
                'default_params' => ['style' => 'tuck-top-display', 'length' => 103, 'width' => 107, 'depth' => 73, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Open Square Mailer Box',
                'slug' => 'open-square-mailer-box',
                'style' => 'square-mailer',
                'construction' => 'folding',
                // Pacdora 15001001: 5.9055 × 5.9055 × 1.9685 in, E-flute.
                'default_params' => ['style' => 'square-mailer', 'length' => 150, 'width' => 150, 'depth' => 50, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Gift Sleeve Box',
                'slug' => 'gift-sleeve-box',
                'style' => 'gift-sleeve',
                'construction' => 'folding',
                // Pacdora 128022: 7.8976 × 4.3543 × 2.0079 in, 350g white board.
                'default_params' => ['style' => 'gift-sleeve', 'length' => 200.6, 'width' => 110.6, 'depth' => 51, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Book sleeve box',
                'slug' => 'book-sleeve-box',
                'style' => 'book-sleeve',
                'construction' => 'folding',
                // Pacdora 128021, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'book-sleeve', 'length' => 241.6, 'width' => 341.6, 'depth' => 61, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Gift drawer style boxes with insert',
                'slug' => 'gift-drawer-box-with-insert',
                'style' => 'gift-drawer-insert',
                'construction' => 'folding',
                // Pacdora 128150, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'gift-drawer-insert', 'length' => 100.6, 'width' => 80.6, 'depth' => 41.1, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions tuck end boxes back open',
                'slug' => 'tuck-end-boxes-back-open',
                'style' => 'tuck-back-open',
                'construction' => 'folding',
                // Pacdora 103090, manufacture size in E-flute.
                'default_params' => ['style' => 'tuck-back-open', 'length' => 204, 'width' => 139, 'depth' => 130, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions auto bottome snap lock boxes back open',
                'slug' => 'auto-bottome-snap-lock-boxes-back-open',
                'style' => 'snap-back-open',
                'construction' => 'folding',
                // Pacdora 103010, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'snap-back-open', 'length' => 120.6, 'width' => 60.6, 'depth' => 161.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions boxes with lid four folds',
                'slug' => 'boxes-with-lid-four-folds',
                'style' => 'four-fold-lid-base',
                'construction' => 'folding',
                // Pacdora 160170, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'four-fold-lid-base', 'length' => 201.6, 'width' => 201.6, 'depth' => 50.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Sweet box with lid',
                'slug' => 'sweet-box-with-lid',
                'style' => 'sweet-lid-base',
                'construction' => 'folding',
                // Pacdora 16101202, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'sweet-lid-base', 'length' => 300, 'width' => 200, 'depth' => 50, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions tuck end boxes front open',
                'slug' => 'custom-dimensions-tuck-end-boxes-front-open',
                'style' => 'front-open',
                'construction' => 'folding',
                // Pacdora 105110, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'front-open', 'length' => 120.6, 'width' => 80.6, 'depth' => 161.1, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions tuck end box variations heart-shaped',
                'slug' => 'custom-dimensions-tuck-end-box-variations-heart-shaped',
                'style' => 'heart-lock',
                'construction' => 'folding',
                // Pacdora 110081, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'heart-lock', 'length' => 230, 'width' => 10, 'depth' => 310, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions tray boxes ribbon holes',
                'slug' => 'custom-dimensions-tray-boxes-ribbon-holes',
                'style' => 'ribbon-tray',
                'construction' => 'folding',
                // Pacdora 120260, manufacture size in N flute.
                'default_params' => ['style' => 'ribbon-tray', 'length' => 121, 'width' => 123, 'depth' => 83, 'thickness' => 1, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Gift box with lid',
                'slug' => 'gift-box-with-lid',
                'style' => 'platform-lid-base',
                'construction' => 'folding',
                // Pacdora 163030, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'platform-lid-base', 'length' => 100.6, 'width' => 100.6, 'depth' => 100.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Square box',
                'slug' => 'square-box',
                'style' => 'square-box',
                'construction' => 'folding',
                // Pacdora 10001001, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'square-box', 'length' => 60, 'width' => 60, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions tuck end box variations tear open',
                'slug' => 'tuck-end-box-variations-tear-open',
                'style' => 'tear-open',
                'construction' => 'folding',
                // Pacdora 114090, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'tear-open', 'length' => 150.6, 'width' => 100.6, 'depth' => 20.1, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions tuck end box variations triangle',
                'slug' => 'tuck-end-box-variations-triangle',
                'style' => 'triangle-twist',
                'construction' => 'folding',
                // Pacdora 114070, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'triangle-twist', 'length' => 120.6, 'width' => 120.6, 'depth' => 120.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Folding display box',
                'slug' => 'folding-display-box',
                'style' => 'folding-display',
                'construction' => 'folding',
                // Pacdora 150022, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'folding-display', 'length' => 300, 'width' => 200, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions tuck end box variations auto lock bottom',
                'slug' => 'auto-lock-box-with-rope-holes',
                'style' => 'gusset-auto-lock',
                'construction' => 'folding',
                // Pacdora 116730, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'gusset-auto-lock', 'length' => 120.6, 'width' => 80.6, 'depth' => 101.1, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions boxes with lid auto lock bottom',
                'slug' => 'box-with-lid-auto-lock-bottom',
                'style' => 'auto-lock-lid',
                'construction' => 'folding',
                // Pacdora 161130, manufacture size on 350 g white paperboard.
                'default_params' => ['style' => 'auto-lock-lid', 'length' => 80.6, 'width' => 80.6, 'depth' => 160.8, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions boxes with lid finger buckles',
                'slug' => 'box-with-lid-finger-buckles',
                'style' => 'finger-lid-base',
                'construction' => 'folding',
                // Pacdora 160161, manufacture size in E-flute.
                'default_params' => ['style' => 'finger-lid-base', 'length' => 361, 'width' => 261, 'depth' => 52, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'FEFCO 0416 one piece folder (OPF) with dust and tuck flaps',
                'slug' => 'fefco-0416-one-piece-folder',
                'style' => 'one-piece-folder',
                'construction' => 'folding',
                // Pacdora 151110, manufacture size in E-flute.
                'default_params' => ['style' => 'one-piece-folder', 'length' => 155, 'width' => 155, 'depth' => 52, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Tuck-End Round Lock Box',
                'slug' => 'tuck-round-lock',
                'style' => 'tuck-round-lock',
                'construction' => 'folding',
                // Pacdora 110080, Manufacture dimensions 230 x 10 x 310 mm on 350g white (public page + free DXF, 2026-12-23).
                'default_params' => ['style' => 'tuck-round-lock', 'length' => 230, 'width' => 10, 'depth' => 310, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Tuck End Box Snap Lock',
                'slug' => 'tuck-end-box-snap-lock',
                'style' => 'tuck-snap-lock',
                'construction' => 'folding',
                // Pacdora 156004, signed-in DXF 2026-12-24: 162.5 x 102 x 82 mm.
                'default_params' => ['style' => 'tuck-snap-lock', 'length' => 162.5, 'width' => 102, 'depth' => 82, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Back Open Box Auto Lock Bottom',
                'slug' => 'back-open-auto-lock',
                'style' => 'back-open-auto-lock',
                'construction' => 'folding',
                // Pacdora 106010: 350g white, Manufacture dimensions (public page 2026-12-24);
                // recorded size 120.6 x 60.6 x 161.6 mm. No DXF in browser_downloads this run.
                'default_params' => ['style' => 'back-open-auto-lock', 'length' => 120.6, 'width' => 60.6, 'depth' => 161.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Macaron Box',
                'slug' => 'macaron-box',
                'style' => 'macaron',
                'construction' => 'folding',
                // Pacdora 10263003: 2.3622 × 2.3622 × 7.0866 in, 350g white board.
                'default_params' => ['style' => 'macaron', 'length' => 60, 'width' => 60, 'depth' => 180, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Cube Folding Box',
                'slug' => 'cube-folding-box',
                'style' => 'cube',
                'construction' => 'folding',
                // Pacdora 101612: 3.9606 × 3.9606 × 3.6063 in.
                'default_params' => ['style' => 'cube', 'length' => 100.6, 'width' => 100.6, 'depth' => 91.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Luxury Box with Lid',
                'slug' => 'luxury-box-with-lid',
                'style' => 'rigid-lid-base',
                'construction' => 'rigid',
                // Pacdora 366010: 7.0866 × 3.937 × 1.5748 in.
                'default_params' => [
                    'style' => 'rigid-lid-base',
                    'length' => 180,
                    'width' => 100,
                    'depth' => 40,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 15, 'lidClearance' => 1.4],
                ],
            ],
            [
                'name' => 'Hand Cream Box with Lid',
                'slug' => 'hand-cream-box-with-lid',
                'style' => 'rigid-lid-base',
                'construction' => 'rigid',
                // Pacdora 36601008 (not 366010): 180 x 120 x 55 mm, 2 mm greyboard, DXF-measured.
                'default_params' => [
                    'style' => 'rigid-lid-base',
                    'length' => 180,
                    'width' => 120,
                    'depth' => 55,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 15, 'lidClearance' => 1.4],
                ],
            ],
            [
                'name' => 'Skincare box with lid',
                'slug' => 'skincare-box-with-lid',
                'style' => 'rigid-lid-base',
                'construction' => 'rigid',
                // Pacdora 36601001: 200 x 130 x 60 mm, default board 2 mm (the DXF pieces are at 2.1 mm).
                'default_params' => [
                    'style' => 'rigid-lid-base',
                    'length' => 200,
                    'width' => 130,
                    'depth' => 60,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'options' => ['skincareLid' => true],
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'lidClearance' => 1.2],
                ],
            ],
            [
                'name' => 'Cosmetics box with lid',
                'slug' => 'cosmetics-box-with-lid',
                'style' => 'rigid-lid-base',
                'construction' => 'rigid',
                // Pacdora 36101111: manufacture 180 x 150 x 40 mm, custom thickness 2 mm (0.5-3).
                'default_params' => [
                    'style' => 'rigid-lid-base',
                    'length' => 180,
                    'width' => 150,
                    'depth' => 40,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigidCoreProfile' => 36101111,
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 29.6, 'lidDepth' => 42.5],
                ],
            ],
            [
                'name' => 'Magnetic Gift Box',
                'slug' => 'magnetic-gift-box',
                'style' => 'rigid-magnetic-gift',
                'construction' => 'rigid',
                // Inside size (Pacdora 36101102: 11.8898 × 8.4646 × 2.9921 in with its boards).
                'default_params' => [
                    'style' => 'rigid-magnetic-gift',
                    'length' => 184,
                    'width' => 104,
                    'depth' => 42.15,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 30, 'lidClearance' => 1.5, 'magnet' => true],
                ],
            ],
            [
                'name' => 'Flip top jewelry box',
                'slug' => 'flip-top-jewelry-box',
                'style' => 'rigid-jewelry',
                'construction' => 'rigid',
                // Pacdora 361010, manufacture size: the tray's boards, outside.
                'default_params' => [
                    'style' => 'rigid-jewelry',
                    'length' => 184,
                    'width' => 104,
                    'depth' => 42,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 30, 'magnet' => true],
                ],
            ],
            [
                'name' => 'Jewellery drawer box',
                'slug' => 'jewellery-drawer-box',
                'style' => 'rigid-jewelry-drawer',
                'construction' => 'rigid',
                // Pacdora 362010, manufacture size: the tray's boards, outside.
                'default_params' => [
                    'style' => 'rigid-jewelry-drawer',
                    'length' => 184,
                    'width' => 104,
                    'depth' => 42,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Flip Top Magnetic Perfume Box',
                'slug' => 'flip-top-magnetic-perfume-box',
                'style' => 'rigid-flip-magnetic',
                'construction' => 'rigid',
                // Pacdora 36101109 DXF 184 x 130 x 42.15 mm, board 2 mm; depth is inside (42.15-2).
                'default_params' => [
                    'style' => 'rigid-flip-magnetic',
                    'length' => 184,
                    'width' => 130,
                    'depth' => 40.15,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 30.3, 'lidDepth' => 44.65, 'lidClearance' => 1.5, 'magnet' => true],
                ],
            ],
            [
                'name' => 'Jewelry gift box',
                'slug' => 'jewelry-gift-box',
                'style' => 'rigid-jewelry-gift',
                'construction' => 'rigid',
                // Pacdora 36018004, manufacture size: one tray's boards, outside.
                'default_params' => [
                    'style' => 'rigid-jewelry-gift',
                    'length' => 370,
                    'width' => 120,
                    'depth' => 45,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Flip top magnetic gift box',
                'slug' => 'flip-top-magnetic-gift-box-360110',
                'style' => 'rigid-flip-magnetic',
                'construction' => 'rigid',
                // Pacdora 360110, manufacture size: the tray's boards.
                'default_params' => [
                    'style' => 'rigid-flip-magnetic',
                    'length' => 184,
                    'width' => 104,
                    'depth' => 42,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Custom dimensions box with lid luxury box',
                'slug' => 'custom-dimensions-box-with-lid-luxury-box',
                'style' => 'rigid-lined-lid',
                'construction' => 'rigid',
                // Pacdora 360011, manufacture size: the bottom box's boards.
                'default_params' => [
                    'style' => 'rigid-lined-lid',
                    'length' => 184.3,
                    'width' => 104.3,
                    'depth' => 42.15,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Flip top luxury rigid box dieline',
                'slug' => 'flip-top-luxury-rigid-box',
                'style' => 'rigid-flip-top-luxury',
                'construction' => 'rigid',
                // Pacdora 360130, manufacture size: across the two side walls, and a side wall's board.
                'default_params' => [
                    'style' => 'rigid-flip-top-luxury',
                    'length' => 254,
                    'width' => 200,
                    'depth' => 100,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'magnet' => true],
                ],
            ],
            [
                'name' => 'Rigid box with lid dieline',
                'slug' => 'rigid-box-with-lid',
                'style' => 'rigid-box-with-lid',
                'construction' => 'rigid',
                // Pacdora 366012, manufacture size: the tray's floor board and its walls' height.
                'default_params' => [
                    'style' => 'rigid-box-with-lid',
                    'length' => 279,
                    'width' => 189,
                    'depth' => 114,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Custom dimensions luxury box rigid box dieline 360090',
                'slug' => 'luxury-rigid-box-360090',
                'style' => 'rigid-luxury-360090',
                'construction' => 'rigid',
                // Pacdora 360090, manufacture size: a tray's floor board and its walls' height.
                'default_params' => [
                    'style' => 'rigid-luxury-360090',
                    'length' => 208.6,
                    'width' => 158.6,
                    'depth' => 42,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Custom dimensions luxury box rigid box dieline 360151',
                'slug' => 'luxury-rigid-box-360151',
                'style' => 'rigid-luxury-360151',
                'construction' => 'rigid',
                // Pacdora 360151, manufacture size: the cover outside.
                'default_params' => [
                    'style' => 'rigid-luxury-360151',
                    'length' => 111.6,
                    'width' => 107.6,
                    'depth' => 107.6,
                    'thickness' => 2,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Square drawer gift box dieline',
                'slug' => 'square-drawer-gift-box-36201102',
                'style' => 'rigid-square-drawer',
                'construction' => 'rigid',
                // Pacdora 36201102, manufacture size: the tray's floor board and its walls' height.
                'default_params' => [
                    'style' => 'rigid-square-drawer', 'length' => 100, 'width' => 100, 'depth' => 25,
                    'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Book box with handle dieline 361030',
                'slug' => 'book-box-with-handle-361030',
                'style' => 'rigid-book-handle',
                'construction' => 'rigid',
                // Pacdora 361030, manufacture size: the tray's floor board and its walls' height.
                'default_params' => [
                    'style' => 'rigid-book-handle', 'length' => 184, 'width' => 104, 'depth' => 42,
                    'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Flip top body lotion box dieline',
                'slug' => 'flip-top-body-lotion-box-36101108',
                'style' => 'rigid-lotion-flip-top',
                'construction' => 'rigid',
                // Pacdora 36101108, manufacture size: the tray's floor board and its walls' height.
                'default_params' => [
                    'style' => 'rigid-lotion-flip-top', 'length' => 184, 'width' => 104, 'depth' => 42.15,
                    'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
                ],
            ],
            [
                'name' => 'Double Door Open Luxury Box',
                'slug' => 'double-door-open-luxury-box',
                'style' => 'rigid-double-door-open',
                'construction' => 'rigid',
                // 362080 manufacture size 123 × 103 × 41.5 mm; the generator uses inside size.
                'default_params' => [
                    'style' => 'rigid-double-door-open', 'length' => 120, 'width' => 100, 'depth' => 40,
                    'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 1.5, 'turnIn' => 15, 'lidClearance' => 1.4],
                ],
            ],
            [
                'name' => 'Double Door Rigid Gift Box',
                'slug' => 'double-door-rigid-gift-box',
                'style' => 'rigid-double-door',
                'construction' => 'rigid',
                // Inside size (Pacdora 362081: 4.8425 × 4.0551 × 1.6339 in with its boards).
                'default_params' => [
                    'style' => 'rigid-double-door',
                    'length' => 120,
                    'width' => 100,
                    'depth' => 40,
                    'thickness' => 1.5,
                    'unit' => 'mm',
                    'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 1.5, 'turnIn' => 15, 'lidClearance' => 1.4],
                ],
            ],
            [
                'name' => 'Full Overlap Carton (0203)',
                'slug' => 'full-overlap',
                'style' => 'full-overlap',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'full-overlap', 'length' => 300, 'width' => 200, 'depth' => 150, 'thickness' => 3, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Half Slotted Carton (0200)',
                'slug' => 'half-slotted',
                'style' => 'half-slotted',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'half-slotted', 'length' => 300, 'width' => 200, 'depth' => 150, 'thickness' => 3, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Five Panel Folder (0410)',
                'slug' => 'five-panel-folder',
                'style' => 'five-panel-folder',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'five-panel-folder', 'length' => 400, 'width' => 120, 'depth' => 80, 'thickness' => 3, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Seal End Box',
                'slug' => 'seal-end',
                'style' => 'seal-end',
                'construction' => 'folding',
                'default_params' => ['style' => 'seal-end', 'length' => 120, 'width' => 80, 'depth' => 150, 'thickness' => 0.4, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Popcorn Box',
                'slug' => 'popcorn-box',
                'style' => 'popcorn',
                'construction' => 'folding',
                // Length × width = the foot; depth = a wall's height (the tub widens to the top).
                'default_params' => ['style' => 'popcorn', 'length' => 64, 'width' => 64, 'depth' => 106, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Roofing Cord Buckle Bottom Box',
                'slug' => 'roofing-cord-buckle-bottom-box',
                'style' => 'cord-gable',
                'construction' => 'folding',
                // Depth = the walls, up to the roof (Pacdora 112047: 2.7559 × 1.9685 × 2.3622 in).
                'default_params' => ['style' => 'cord-gable', 'length' => 70, 'width' => 50, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Flip Top Gift Box',
                'slug' => 'flip-top-gift-box',
                'style' => 'flip-top-gift',
                'construction' => 'folding',
                // E-flute, crease to crease (Pacdora 15001103: 11.9685 × 11.9685 × 3.9764 in).
                'default_params' => ['style' => 'flip-top-gift', 'length' => 304, 'width' => 304, 'depth' => 101, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Buttonhole Ampoule Box Dieline',
                'slug' => 'buttonhole-ampoule-box',
                'style' => 'buttonhole-ampoule',
                'construction' => 'folding',
                'default_params' => ['style' => 'buttonhole-ampoule', 'length' => 44, 'width' => 39, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Flip Top Boxes Flip Covers Dieline',
                'slug' => 'custom-dimensions-flip-top-flip-covers',
                'style' => 'flip-cover-151070',
                'construction' => 'corrugated',
                'default_params' => ['style' => 'flip-cover-151070', 'length' => 302, 'width' => 205.5, 'depth' => 52, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Flip Top Box with Handle',
                'slug' => 'flip-top-box-with-handle-156200',
                'style' => 'flip-top-handle',
                'construction' => 'corrugated',
                // Pacdora 156200, E-flute (DXF 2026-12-24: 305 × 205.5 × 100.5 mm).
                'default_params' => ['style' => 'flip-top-handle', 'length' => 305, 'width' => 205.5, 'depth' => 100.5, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Custom Dimensions Flip Top Boxes Interlocking Buckles Dieline',
                'slug' => 'buckle-lock-mailer-156410',
                'style' => 'buckle-lock-mailer',
                'construction' => 'corrugated',
                // Pacdora 156410, E-flute (DXF 2026-12-28: 150 × 132 × 82 mm Manufacture, overall 495 × 539).
                'default_params' => ['style' => 'buckle-lock-mailer', 'length' => 150, 'width' => 132, 'depth' => 82, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Rhombus Lid and Base Box',
                'slug' => 'rhombus-lid-and-base-box-111100',
                'style' => 'rhombus-lid-base-111100',
                'construction' => 'folding',
                // Pacdora 111100, white-350g (DXF 2026-12-28: rhombus side 80, base depth 60).
                'default_params' => ['style' => 'rhombus-lid-base-111100', 'length' => 80, 'width' => 80, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Magnet Flip Top Box',
                'slug' => 'magnet-flip-top-box-151040',
                'style' => 'magnet-flip-top-151040',
                'construction' => 'folding',
                // Pacdora 151040, white-350g (DXF 2026-12-28: 200.6 x 100.9 x 50.45 mm).
                'default_params' => ['style' => 'magnet-flip-top-151040', 'length' => 200.6, 'width' => 100.9, 'depth' => 50.45, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Boxes with Lid',
                'slug' => 'custom-dimensions-boxes-with-lid',
                'style' => 'hex-lid-base',
                'construction' => 'folding',
                // A hexagon sized by its side and height, crease to crease (Pacdora 161080: 2.4252 × 1.7953 in, 350g white).
                'default_params' => ['style' => 'hex-lid-base', 'length' => 61.6, 'width' => 61.6, 'depth' => 45.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Box with Lid',
                'slug' => 'box-with-lid',
                'style' => 'lock-lid-base',
                'construction' => 'folding',
                // Two trays whose walls lock with tabs, crease to crease (Pacdora 160024: 11.8898 × 11.8898 × 9.8819 in, E-flute).
                'default_params' => ['style' => 'lock-lid-base', 'length' => 302, 'width' => 302, 'depth' => 251, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Four-sided Corner Flip Top Box',
                'slug' => 'four-sided-corner-flip-top-box',
                'style' => 'four-sided-corner-flip-top',
                'construction' => 'folding',
                // Pacdora 151240 factory DXF: Manufacture 120 mm cube on white
                // board t = 0.5 mm (350g white).
                'default_params' => ['style' => 'four-sided-corner-flip-top', 'length' => 120, 'width' => 120, 'depth' => 120, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Box with Lid (Body Lotion)',
                'slug' => 'box-with-lid-body-lotion',
                'style' => 'lotion-lid-36601009',
                'construction' => 'rigid',
                // Pacdora 36601009 DXF: 180 x 100 x 40 mm inside, 2 mm board,
                // turn-in 15, lid clearance 1.4, four parts (board + wrap x2).
                'default_params' => ['style' => 'lotion-lid-36601009', 'length' => 180, 'width' => 100, 'depth' => 40, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 15, 'lidClearance' => 1.4]],
            ],
            [
                'name' => 'Square Box with Lid',
                'slug' => 'square-box-with-lid',
                'style' => 'square-lid-base',
                'construction' => 'folding',
                // Hinged lid with tuck, half side walls and a double divider
                // (Pacdora 188260: 120 x 120 x 161 mm, 350g white, DXF-verified).
                'default_params' => ['style' => 'square-lid-base', 'length' => 120, 'width' => 120, 'depth' => 161, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Variable Quantity Polygonal Box with Lid',
                'slug' => 'variable-quantity-polygonal-box-with-lid',
                'style' => 'polygonal-lid-181220',
                'construction' => 'folding',
                // Pentagonal tube with a separate lid cap (Pacdora 181220 DXF: L60 apothem x H180, white 0.5; materials unverified).
                'default_params' => ['style' => 'polygonal-lid-181220', 'length' => 60, 'width' => 60, 'depth' => 180, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Boxes with Lid (Double Ears)',
                'slug' => 'boxes-with-lid-double-ears',
                'style' => 'double-ears-lid-base',
                'construction' => 'folding',
                // Double-wall lid and base trays, two corner ears per corner, Manufacture size
                // (Pacdora 161013: 202.6 x 201.6 x 40.6 mm, 350g white, DXF 2026-12-24).
                'default_params' => ['style' => 'double-ears-lid-base', 'length' => 202.6, 'width' => 201.6, 'depth' => 40.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Open Gift Box',
                'slug' => 'open-gift-box',
                'style' => 'rigid-open-gift',
                'construction' => 'rigid',
                // Peaked-flap rigid cover over a tray, six sheets (Pacdora 36011001:
                // 184 x 104 x 42 mm, 2 mm greyboard with wrap paper, from its DXF).
                'default_params' => ['style' => 'rigid-open-gift', 'length' => 184, 'width' => 104, 'depth' => 42, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 15]],
            ],
            [
                'name' => 'Luxury Jewelry Gift Box',
                'slug' => 'luxury-jewelry-gift-box',
                'style' => 'rigid-half-center-open',
                'construction' => 'rigid',
                // Two half doors meeting at the centre over a tray, seven sheets
                // (Pacdora 36208001: 130 x 100 x 45 mm Manufacture, 2 mm board
                // with wrap paper, from its DXF).
                'default_params' => ['style' => 'rigid-half-center-open', 'length' => 130, 'width' => 100, 'depth' => 45, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 15]],
            ],
            [
                'name' => 'Square Magnetic Gift Box',
                'slug' => 'square-magnetic-gift-box-36012001',
                'style' => 'rigid-flip-magnetic',
                'construction' => 'rigid',
                // Tray cube under a cover whose two half flaps meet at the
                // front, five sheets (Pacdora 36012001: 180 x 180 x 180 mm
                // Manufacture, 2 mm board with wrap paper, from its DXFs).
                'default_params' => ['style' => 'rigid-flip-magnetic', 'length' => 180, 'width' => 180, 'depth' => 180, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 30, 'lidClearance' => 1.5, 'magnet' => true]],
            ],
            [
                'name' => 'Square Magnetic Gift Box',
                'slug' => 'square-magnetic-gift-box-36010101',
                'style' => 'rigid-book',
                'construction' => 'rigid',
                // Book cover over a tray, seven sheets (Pacdora 36010101:
                // 110 x 110 x 50 mm Manufacture, 2 mm board with wrap
                // paper, from its DXFs).
                'default_params' => ['style' => 'rigid-book', 'length' => 110, 'width' => 110, 'depth' => 50, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 15]],
            ],
            [
                'name' => 'Open Square Magnetic Gift Box',
                'slug' => 'open-square-magnetic-gift-box-36010102',
                'style' => 'rigid-book',
                'construction' => 'rigid',
                // Book cover over a tray, seven sheets (Pacdora 36010102:
                // 215 x 215 x 90 mm Manufacture, 2 mm board with wrap
                // paper, from its DXFs).
                'default_params' => ['style' => 'rigid-book', 'length' => 215, 'width' => 215, 'depth' => 90, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 20]],
            ],
            [
                'name' => 'Drawer Gift Box',
                'slug' => 'drawer-gift-box-36201104',
                'style' => 'rigid-drawer',
                'construction' => 'rigid',
                // Sleeve drawer, five sheets (Pacdora 36201104: 240 x 166 x 80 mm
                // Manufacture, 2 mm board with wrap paper, from its DXFs).
                'default_params' => ['style' => 'rigid-drawer', 'length' => 240, 'width' => 166, 'depth' => 80, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'lidClearance' => 1.5]],
            ],
            [
                'name' => 'Jewelry Luxury Gift Box',
                'slug' => 'jewelry-luxury-gift-box-36018003',
                'style' => 'rigid-vslot-frame',
                'construction' => 'rigid',
                // Bottom and deeper top halves over an interior frame, eight sheets
                // (Pacdora 36018003: 100 x 100 x 30 mm Manufacture, 2 mm board
                // with wrap paper, from its DXFs).
                'default_params' => ['style' => 'rigid-vslot-frame', 'length' => 100, 'width' => 100, 'depth' => 30, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 15]],
            ],
            [
                'name' => 'Flip Top Square Magnetic Box',
                'slug' => 'flip-top-square-magnetic-box',
                'style' => 'rigid-flip-magnetic',
                'construction' => 'rigid',
                // Tray under a one-piece magnetic cover, six sheets (Pacdora
                // 36101101: 200 x 200 x 100 mm Manufacture, 2 mm board with
                // wrap paper, from its DXFs).
                'default_params' => ['style' => 'rigid-flip-magnetic', 'length' => 200, 'width' => 200, 'depth' => 100, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 30.3, 'lidDepth' => 102.5, 'lidClearance' => 1.5, 'magnet' => true]],
            ],
            [
                'name' => 'Shoulder Neck Box',
                'slug' => 'shoulder-neck-box-360120',
                'style' => 'rigid-shoulder',
                'construction' => 'rigid',
                // Full-depth tray, one-piece neck strip and liner, five sheets
                // (Pacdora 360120: 304.3 x 204.3 x 102.15 mm Manufacture,
                // 2 mm board with wrap paper, from its DXFs).
                'default_params' => ['style' => 'rigid-shoulder', 'length' => 304.3, 'width' => 204.3, 'depth' => 102.15, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 30]],
            ],
            [
                'name' => 'Gift Tray Drawer Box',
                'slug' => 'gift-tray-drawer-box-128091',
                'style' => 'gift-drawer-insert',
                'construction' => 'folding',
                // Double-walled tray with a lock insert window and a tabbed
                // sleeve, two pieces (Pacdora 128091: 120 x 60 x 160 mm
                // Manufacture on white 350g, from its DXFs).
                'default_params' => ['style' => 'gift-drawer-insert', 'length' => 120, 'width' => 60, 'depth' => 160, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Easy Flip Top Box',
                'slug' => 'easy-flip-top-box',
                'style' => 'flip-top-easy',
                'construction' => 'folding',
                // The top shuts in two halves over hooks, without glue, crease to crease (Pacdora 152210: 3.9606 × 5.9291 × 3.9803 in, 350g white).
                'default_params' => ['style' => 'flip-top-easy', 'length' => 100.6, 'width' => 150.6, 'depth' => 101.1, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Flip Top Rectangle Packaging Box',
                'slug' => 'flip-top-rectangle-150083',
                'style' => 'flip-top-rectangle-150083',
                'construction' => 'folding',
                // Pacdora 150083, Manufacture dimensions 150 x 150 x 80 mm on 350g white (DXF, 2026-12-24).
                'default_params' => ['style' => 'flip-top-rectangle-150083', 'length' => 150, 'width' => 150, 'depth' => 80, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Drawer Gift Box',
                'slug' => 'drawer-gift-box-36021001',
                'style' => 'drawer-gift-36021001',
                'construction' => 'rigid',
                // Pacdora 36021001, Manufacture dimensions 185 x 133 x 100 mm on 2 mm board (signed-in DXF, 2026-12-24): six rigid pieces, drawer tube in a shorter case tube.
                'default_params' => ['style' => 'drawer-gift-36021001', 'length' => 185, 'width' => 133, 'depth' => 100, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 25, 'lidClearance' => 2]],
            ],
            [
                'name' => 'Octagon Flip Top Box',
                'slug' => 'octagon-flip-top',
                'style' => 'octagon-flip-top',
                'construction' => 'corrugated',
                // Pacdora 158080, fixed Manufacture size on 1.5 mm E-flute.
                'default_params' => ['style' => 'octagon-flip-top', 'length' => 250, 'width' => 250, 'depth' => 50, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                'name' => 'Sleeve Box (Tuck Front)',
                'slug' => 'sleeve-tuck-front',
                'style' => 'sleeve-tuck-front',
                'construction' => 'folding',
                // Pacdora 150120, Manufacture dimensions 300 x 200 x 60 mm on 350g white (public page, 2026-12-23).
                'default_params' => ['style' => 'sleeve-tuck-front', 'length' => 300, 'width' => 200, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Hanging Display Box',
                'slug' => 'hanging-display-box',
                'style' => 'hanging-display',
                'construction' => 'folding',
                // A tuck end box whose back opens, with a hang tab on its top wall, crease to crease (Pacdora 102660: 4.7244 × 1.5748 × 7.0866 in, 350g white).
                'default_params' => ['style' => 'hanging-display', 'length' => 120, 'width' => 40, 'depth' => 180, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Square Hanging Toy Box with Window',
                'slug' => 'square-hanging-toy-box-with-window',
                'style' => 'hook-window',
                'construction' => 'folding',
                // A tuck end box with a window in its front and a two ply hang tab on its back, crease to crease (Pacdora 102622: 4.0157 × 4.0157 × 4.0157 in, 350g white).
                'default_params' => ['style' => 'hook-window', 'length' => 102, 'width' => 102, 'depth' => 102, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Hanging fish-shaped box',
                'slug' => 'hanging-fish-shaped-box',
                'style' => 'fish-hang',
                'construction' => 'folding',
                // A flat fish with a fin, and a tail with a hanging hole, plus a head piece cut apart, crease to crease (Pacdora 189020: 3.1732 × 0.811 × 7.1102 in, 350g white).
                'default_params' => ['style' => 'fish-hang', 'length' => 80.6, 'width' => 20.6, 'depth' => 180.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Inserts/Dividers One-Piece',
                'slug' => 'custom-dimensions-inserts-dividers-one-piece',
                'style' => 'insert-divider',
                'construction' => 'folding',
                // A ring of eight panels round a square hole that folds into two cells, one up and one down, crease to crease (Pacdora 311050: 2.0472 × 1.2598 × 1.6142 in, E-flute).
                'default_params' => ['style' => 'insert-divider', 'length' => 52, 'width' => 32, 'depth' => 41, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Inserts/Dividers Folds',
                'slug' => 'custom-dimensions-inserts-dividers-folds',
                'style' => 'divider-folds',
                'construction' => 'folding',
                // Two bases joined by a folded central divider strip with tie straps, crease to crease (Pacdora 311030 DXF: 202 x 154 x 52 mm, B-flute corrugated, 3 mm).
                'default_params' => ['style' => 'divider-folds', 'length' => 202, 'width' => 154, 'depth' => 52, 'thickness' => 3, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Inserts/Dividers Monolithic',
                'slug' => 'custom-dimensions-inserts-dividers-monolithic',
                'style' => 'divider-monolithic',
                'construction' => 'folding',
                // A tube with a hollow column, and a sleeve on a quarter-ring gusset that wraps it as a centre divider, crease to crease (Pacdora 310330: 202 x 152 x 83.5 mm, E-flute, 1.5 mm).
                'default_params' => ['style' => 'divider-monolithic', 'length' => 202, 'width' => 152, 'depth' => 83.5, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Inserts/Dividers Full-Covered',
                'slug' => 'custom-dimensions-inserts-dividers-full-covered',
                'style' => 'insert-covered',
                'construction' => 'folding',
                // A covered block with a hollow tube at each end, its two covers meeting on top, crease to crease (Pacdora 310270: 11.8898 × 7.9528 × 2.4409 in, E-flute).
                'default_params' => ['style' => 'insert-covered', 'length' => 302, 'width' => 202, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Inserts/Dividers Supports',
                'slug' => 'custom-dimensions-inserts-dividers-supports',
                'style' => 'insert-support',
                'construction' => 'folding',
                // A platform with a pocket, its walls down round it and a shelf under it, crease to crease on the top (Pacdora 310140: 7.8976 × 3.9606 × 1.9803 in, 350g white paperboard).
                'default_params' => ['style' => 'insert-support', 'length' => 200.6, 'width' => 100.6, 'depth' => 50.3, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Tuck End Folding Inserts',
                'slug' => 'custom-dimensions-tuck-end-folding-inserts',
                'style' => 'insert-tuck',
                'construction' => 'folding',
                // A base with a hollow tube at each end, shut by a lid with a front, a tuck under the base and side flaps, crease to crease on the lid (Pacdora 310190: 11.8898 × 7.9528 × 2.0472 in, E-flute).
                'default_params' => ['style' => 'insert-tuck', 'length' => 302, 'width' => 202, 'depth' => 52, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Flip Top Boxes Rectangular Inserts',
                'slug' => 'custom-dimensions-flip-top-boxes-rectangular-inserts',
                'style' => 'flip-top-insert',
                'construction' => 'folding',
                // The flip top gift box with an insert on its front wall, crease to crease (Pacdora 150170: 12.3228 × 7.9528 × 2.4409 in, E-flute).
                'default_params' => ['style' => 'flip-top-insert', 'length' => 313, 'width' => 202, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Inserts & Dividers',
                'slug' => 'inserts-dividers',
                'style' => 'inserts-dividers',
                'construction' => 'folding',
                'default_params' => ['style' => 'inserts-dividers', 'length' => 52, 'width' => 52, 'depth' => 150, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Cake Box with Window',
                'slug' => 'cake-box-with-window',
                'style' => 'cake-gable',
                'construction' => 'folding',
                // A pitched roof that ends in a handle, snap-lock bottom, crease to crease (Pacdora 11229001: 8.6614 × 4.3307 × 4.7244 in, 350g white).
                'default_params' => ['style' => 'cake-gable', 'length' => 220, 'width' => 110, 'depth' => 120, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Cake box with handle dieline',
                'slug' => 'cake-box-with-handle',
                'style' => 'cake-handle',
                'construction' => 'folding',
                // Slotted closing flaps over two arched handles, crash-lock bottom (Pacdora 11208301: 150 × 150 × 151 mm Manufacture, 350g white).
                'default_params' => ['style' => 'cake-handle', 'length' => 150, 'width' => 150, 'depth' => 151, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Tuck end box with handle dieline 112043',
                'slug' => 'tuck-end-box-with-handle',
                'style' => 'tuck-end-handle',
                'construction' => 'folding',
                // Gable top with handle slots under a tuck flap, 1-2-3 lock bottom (Pacdora 112043: 120.6 × 60.6 × 200.6 mm Manufacture, 350g white).
                'default_params' => ['style' => 'tuck-end-handle', 'length' => 120.6, 'width' => 60.6, 'depth' => 200.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Gusseted polygonal tube box with integrated lid dieline',
                'slug' => 'gusseted-polygonal-tube-box-with-integrated-lid',
                'style' => 'gusseted-polygon-tube',
                'construction' => 'folding',
                // Five walls with a pleated lid of their own (Pacdora 181230: length 60, height 200 mm Manufacture, 350 g white). No width: kept at the length.
                'default_params' => ['style' => 'gusseted-polygon-tube', 'length' => 60, 'width' => 60, 'depth' => 200, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Easy lock-top tuck end ampoule box dieline',
                'slug' => 'easy-lock-top-tuck-end-ampoule-box',
                'style' => 'ampoule-lock-top',
                'construction' => 'folding',
                // Tuck end tube whose tongue snaps on a tab of the back wall (Pacdora 10201801: 50 × 50 × 70 mm Manufacture, 350 g white).
                'default_params' => ['style' => 'ampoule-lock-top', 'length' => 50, 'width' => 50, 'depth' => 70, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Gift sleeve box dieline',
                'slug' => 'gift-sleeve-box-128024',
                'style' => 'gift-sleeve-128024',
                'construction' => 'folding',
                // Pacdora 128024: its Manufacture default, 350 g white board.
                'default_params' => ['style' => 'gift-sleeve-128024', 'length' => 200.6, 'width' => 110.6, 'depth' => 50.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Rotating magnetic gift box dieline',
                'slug' => 'rotating-magnetic-gift-box',
                'style' => 'rotating-gift',
                'construction' => 'folding',
                // An outer box whose top opens to both sides and a tray in the opening (Pacdora 184130: 100.6 × 60.6 × 21.1 mm Manufacture, 350 g white).
                'default_params' => ['style' => 'rotating-gift', 'length' => 100.6, 'width' => 60.6, 'depth' => 21.1, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions folding box 6 grid dieline',
                'slug' => 'folding-box-6-grid',
                'style' => 'six-grid',
                'construction' => 'folding',
                // One sheet with its own six cells and a handle held by two hooks (Pacdora 204030: 304 × 204 × 130 mm Manufacture, E-flute).
                'default_params' => ['style' => 'six-grid', 'length' => 304, 'width' => 204, 'depth' => 130, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions cartons lock-end dieline 203010',
                'slug' => 'cartons-lock-end-203010',
                'style' => 'lock-end',
                'construction' => 'folding',
                // A base whose walls lock into its floor and a lid over it (Pacdora 203010: 322 × 204 × 102 mm Manufacture, B-flute).
                'default_params' => ['style' => 'lock-end', 'length' => 322, 'width' => 204, 'depth' => 102, 'thickness' => 3, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions flip top boxes fixed dieline',
                'slug' => 'flip-top-boxes-fixed',
                'style' => 'flip-top-fixed',
                'construction' => 'folding',
                // One-sheet flip top mailer with a raised liner of its own at both ends (Pacdora 150440: 333 × 101 × 41 mm Manufacture, E-flute).
                'default_params' => ['style' => 'flip-top-fixed', 'length' => 333, 'width' => 101, 'depth' => 41, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Hanging flip-top window box dieline',
                'slug' => 'hanging-flip-top-window-box',
                'style' => 'hanging-flip-top-window',
                'construction' => 'folding',
                // Tuck end tube with a window, a hang tab above the top and a cover over the front (Pacdora 102051: 120 × 20 × 160 mm Manufacture, 350g white).
                'default_params' => ['style' => 'hanging-flip-top-window', 'length' => 120, 'width' => 20, 'depth' => 160, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Slide square gift box dieline 16302001',
                'slug' => 'slide-square-gift-box',
                'style' => 'slide-square-gift',
                'construction' => 'folding',
                // Two pieces on one sheet: a scalloped piece whose petals close over the top, standing in a cross-shaped tray with double walls (Pacdora 16302001: 100 × 100 × 100 mm Manufacture, 350g white).
                'default_params' => ['style' => 'slide-square-gift', 'length' => 100, 'width' => 100, 'depth' => 100, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom dimensions flip top boxes folio dieline 156260',
                'slug' => 'flip-top-boxes-folio',
                'style' => 'flip-top-folio',
                'construction' => 'folding',
                // One-sheet folio mailer: doubled side walls with lock tabs, and two lids with tuck flaps that meet over the middle (Pacdora 156260: 211 × 302 × 62 mm Manufacture, 1.5 mm E-flute).
                'default_params' => ['style' => 'flip-top-folio', 'length' => 211, 'width' => 302, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'FEFCO 0471 custom dimensions flip top boxes polygonal mailer dieline',
                'slug' => 'fefco-0471-polygonal-mailer',
                'style' => 'fefco-0471',
                'construction' => 'folding',
                // One-sheet flip top mailer: doubled side walls with a lock tab, a lid hinged on the back wall with a front flap and two rounded ears (Pacdora 156000: 165 × 102 × 83.5 mm Manufacture, 1.5 mm E-flute).
                'default_params' => ['style' => 'fefco-0471', 'length' => 165, 'width' => 102, 'depth' => 83.5, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Custom Dimensions Tuck End Box Variations Hexagon Dieline',
                'slug' => 'custom-dimensions-tuck-end-hexagon',
                'style' => 'hexagon-tuck-variation',
                'construction' => 'folding',
                // Rounded defaults close to the Pacdora reference dimensions.
                'default_params' => ['style' => 'hexagon-tuck-variation', 'length' => 61, 'width' => 160, 'depth' => 61, 'thickness' => 0.35, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Board Game Box with Lid',
                'slug' => 'board-game-box-with-lid',
                'style' => 'roll-lid-base',
                'construction' => 'folding',
                // Two trays with rolled double walls, crease to crease (Pacdora 160160: 14.2126 × 10.2756 × 2.0472 in, E-flute).
                'default_params' => ['style' => 'roll-lid-base', 'length' => 361, 'width' => 261, 'depth' => 52, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Four Corner Tray',
                'slug' => 'four-corner-tray',
                'style' => 'four-corner-tray',
                'construction' => 'folding',
                'default_params' => ['style' => 'four-corner-tray', 'length' => 180, 'width' => 120, 'depth' => 50, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                'name' => 'Christmas eve gift box packaging',
                'slug' => 'christmas-eve-gift-box',
                'style' => 'flip-top-gift',
                'construction' => 'folding',
                // Pacdora 112031: manufacture 80 x 80 x 120 mm, 350g white t0.5, overall 335.5x280.
                'default_params' => [
                    'style' => 'flip-top-gift', 'construction' => 'folding', 'unit' => 'mm',
                    'length' => 80, 'width' => 80, 'depth' => 120, 'thickness' => 0.5,
                    'christmas112031' => true,
                ],
            ],
            [
                'name' => 'Flip-top lock box',
                'slug' => 'flip-top-lock-box',
                'style' => 'flip-top',
                'construction' => 'folding',
                // Pacdora 158230: manufacture 50.6 x 11.1 x 91.6 mm, 350g white t0.5, overall 173x174.62.
                'default_params' => [
                    'style' => 'flip-top', 'construction' => 'folding', 'unit' => 'mm',
                    'length' => 50.6, 'width' => 11.1, 'depth' => 91.6, 'thickness' => 0.5,
                    'flipTop158230' => true,
                ],
            ],
            [
                'name' => 'Square perfume box with lid',
                'slug' => 'square-perfume-box-with-lid',
                'style' => 'rigid-lid-base',
                'construction' => 'rigid',
                // Pacdora 36018008: manufacture 230 x 220 x 60 mm, rigid t2 (0.5-5), 8 pieces.
                'default_params' => [
                    'style' => 'rigid-lid-base', 'construction' => 'rigid', 'unit' => 'mm',
                    'length' => 230, 'width' => 220, 'depth' => 60, 'thickness' => 2,
                    'squarePerfume36018008' => true,
                ],
            ],
            [
                'name' => 'Tall bottle snap cover box',
                'slug' => 'tall-bottle-snap-cover-box',
                'style' => 'rigid-tube',
                'construction' => 'rigid',
                // Pacdora 362110: manufacture 113.5 x 113.5 x 258.5 mm, rigid t2 (0.5-3 at default), 8 pieces.
                'default_params' => [
                    'style' => 'rigid-tube', 'construction' => 'rigid', 'unit' => 'mm',
                    'length' => 113.5, 'width' => 113.5, 'depth' => 258.5, 'thickness' => 2,
                    'snapCover362110' => true,
                ],
            ],
            [
                'name' => 'Book luxury box',
                'slug' => 'book-luxury-box',
                'style' => 'rigid-book',
                'construction' => 'rigid',
                // Pacdora 360091: manufacture 208.6 x 158.6 x 44.3 mm, rigid t2 (0.5-4), 12 pieces.
                'default_params' => [
                    'style' => 'rigid-book', 'construction' => 'rigid', 'unit' => 'mm',
                    'length' => 208.6, 'width' => 158.6, 'depth' => 44.3, 'thickness' => 2,
                    'bookLuxury360091' => true,
                ],
            ],
        ];

        $products = array_merge($products, GiftTuckSeeder::products());
        foreach ($products as $product) {
            Product::updateOrCreate(['slug' => $product['slug']], $product + ['active' => true]);
        }

        $materials = [
            ['name' => 'White SBS / Coated', 'slug' => 'white', 'category' => 'standard', 'properties' => ['color' => '#ffffff', 'roughness' => 0.45]],
            ['name' => 'Natural Kraft', 'slug' => 'kraft', 'category' => 'standard', 'properties' => ['color' => '#c29b6f', 'roughness' => 0.85]],
            ['name' => 'Transparent / Clear', 'slug' => 'transparent', 'category' => 'specialty', 'properties' => ['transmission' => 0.9, 'roughness' => 0.15]],
            ['name' => 'Wrap Paper', 'slug' => 'wrap-paper', 'category' => 'rigid', 'properties' => ['color' => '#f8fafc', 'roughness' => 0.55]],
            ['name' => 'Linen Texture', 'slug' => 'linen', 'category' => 'rigid', 'properties' => ['color' => '#ebe6dd', 'roughness' => 0.8]],
            ['name' => 'Leatherette', 'slug' => 'leatherette', 'category' => 'rigid', 'properties' => ['color' => '#2b2b2b', 'roughness' => 0.65]],
        ];

        foreach ($materials as $material) {
            Material::updateOrCreate(['slug' => $material['slug']], $material + ['active' => true]);
        }
    }
}
