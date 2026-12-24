<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * New catalogue cards for the Pacdora gift list. The eight new templates currently use
 * starter geometry from their nearest local family; see pacdora-template-map.csv for parity status.
 * Safe to run again: an existing product (and any admin edit to it) is kept.
 */
class PacdoraGiftBoxesSeeder extends Seeder
{
    public static function products(): array
    {
        return [
            [
                // Pacdora 36018006: V-grooved lid and base with a middle frame, 1.5 mm greyboard.
                'name' => 'Square Jewelry Box',
                'slug' => 'square-jewelry-box',
                'style' => 'rigid-vslot-frame',
                'construction' => 'rigid',
                'default_params' => [
                    'style' => 'rigid-vslot-frame', 'length' => 55, 'width' => 55, 'depth' => 27,
                    'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'rigid',
                    'rigid' => ['boardThickness' => 1.5, 'turnIn' => 15],
                ],
            ],
            [
                // Pacdora 156410, Manufacture 150 × 132 × 82 mm: 14 measured stocks (E-flute default), see styles/buckle156410.ts.
                'name' => 'Flip-top Box with Interlocking Buckles', 'slug' => 'flip-top-interlocking-buckles',
                'style' => 'buckle-lock-mailer', 'construction' => 'corrugated',
                'default_params' => ['style' => 'buckle-lock-mailer', 'length' => 150, 'width' => 132, 'depth' => 82, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            ],
            [
                // Pacdora 150120; measured from the editor capture of all 16 material options at
                // Manufacture 300 x 200 x 60 mm (reference/sleeve-150120-materials.json).
                'name' => 'Sleeve Box with Tuck Front', 'slug' => 'sleeve-box-tuck-front',
                'style' => 'sleeve-mailer', 'construction' => 'folding',
                'default_params' => ['style' => 'sleeve-mailer', 'length' => 300, 'width' => 200, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                // Pacdora 36208001 is distinct from local Pacdora 362080; starter uses the existing rigid door family.
                'name' => 'Luxury Jewelry Gift Box', 'slug' => 'luxury-jewelry-gift-box-36208001',
                'style' => 'rigid-half-center-open', 'construction' => 'rigid',
                'default_params' => ['style' => 'rigid-half-center-open', 'length' => 130, 'width' => 100, 'depth' => 45, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 15]],
            ],
            [
                // Pacdora 181600.
                'name' => 'Tree-shaped Holiday Box', 'slug' => 'tree-shaped-holiday-box',
                'style' => 'tree-holiday', 'construction' => 'folding',
                'default_params' => ['style' => 'tree-holiday', 'length' => 180, 'width' => 200, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                // Pacdora 110080 API default: L230 × W10 × H310 mm (manufacture dimensions).
                'name' => 'Round Lock Tuck-end Box', 'slug' => 'tuck-round-lock',
                'style' => 'tuck-round-lock', 'construction' => 'folding',
                'default_params' => ['style' => 'tuck-round-lock', 'length' => 230, 'width' => 10, 'depth' => 310, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                // Pacdora 157080.
                'name' => 'Packaging Renovate Box', 'slug' => 'packaging-renovate-box',
                'style' => 'flip-top-renovate', 'construction' => 'folding',
                'default_params' => ['style' => 'flip-top-renovate', 'length' => 150, 'width' => 60, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                // Pacdora 110090 API default: L164 × W164 × H270 mm; distinct from local 110900.
                'name' => 'Tuck-end Box with Lid', 'slug' => 'tuck-lid-110090',
                'style' => 'tuck-lid-110090', 'construction' => 'folding',
                'default_params' => ['style' => 'tuck-lid-110090', 'length' => 164, 'width' => 164, 'depth' => 270, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
            [
                // Pacdora 163020.
                'name' => 'Flower-type Box with Lid', 'slug' => 'boxes-with-lid-flower-types',
                'style' => 'flower-lid-base', 'construction' => 'folding',
                'default_params' => ['style' => 'flower-lid-base', 'length' => 100.6, 'width' => 100.6, 'depth' => 100.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            ],
        ];
    }

    public function run(): void
    {
        foreach (self::products() as $product) {
            Product::firstOrCreate(['slug' => $product['slug']], $product + ['active' => true]);
        }
    }
}
