<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Square Gift Cake Pacdora 161012, captured 2026-12-28/29:
 * Manufacture 102x101x25, White350 t0.5 locked, bleed 3,
 * design 453x220, cut 1939.6, crease 2644.
 * Registration/defaults only; generator geometry not yet matched.
 * Style roll-lid-base is a generic placeholder, not Cake geometry.
 */
class SquareGiftCake161012Seeder extends Seeder
{
    public static function products(): array
    {
        return [[
            'slug' => 'square-gift-cake-161012',
            'name' => 'Square Gift Cake (Pacdora 161012)',
            'style' => 'roll-lid-base',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'roll-lid-base',
                'length' => 102,
                'width' => 101,
                'depth' => 25,
                'thickness' => 0.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
        ]];
    }

    public function run(): void
    {
        foreach (self::products() as $product) {
            Product::updateOrCreate(['slug' => $product['slug']], $product + ['active' => true]);
        }
    }
}
