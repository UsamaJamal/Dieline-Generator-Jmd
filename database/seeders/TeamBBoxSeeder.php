<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Team B five Pacdora boxes (151030, 150233, 112370, 102012, 36201107),
 * captured 2026-12-29. Registration/defaults only; generator geometry
 * for these models is not yet matched to Pacdora.
 */
class TeamBBoxSeeder extends Seeder
{
    public static function products(): array
    {
        $products = [];
        foreach ([
            ['slug' => 'flip-top-tuck-front-mailer-151030', 'name' => 'Flip Top Tuck Front Mailer (Pacdora 151030)', 'style' => 'mailer', 'construction' => 'corrugated', 'length' => 309, 'width' => 204.5, 'depth' => 102, 'thickness' => 1.5],
            ['slug' => 'rotary-chocolate-box-150233', 'name' => 'Rotary Chocolate Box (Pacdora 150233)', 'style' => 'flip-top-gift', 'construction' => 'corrugated', 'length' => 300, 'width' => 200, 'depth' => 50, 'thickness' => 1.5],
            ['slug' => 'roof-suitcase-box-112370', 'name' => 'Roof Suitcase Box (Pacdora 112370)', 'style' => 'tuck-roof-type', 'construction' => 'corrugated', 'length' => 302, 'width' => 122, 'depth' => 203.5, 'thickness' => 1.5],
            ['slug' => 'tuck-end-auto-bottom-snap-lock-102012', 'name' => 'Tuck End Auto Bottom Snap Lock (Pacdora 102012)', 'style' => 'double-snap-lock', 'construction' => 'folding', 'length' => 120.6, 'width' => 60.6, 'depth' => 161.1, 'thickness' => 0.5],
            ['slug' => 'sleeve-pen-box-36201107', 'name' => 'Sleeve Pen Box (Pacdora 36201107)', 'style' => 'gift-sleeve', 'construction' => 'rigid', 'length' => 184.3, 'width' => 50, 'depth' => 30, 'thickness' => 2],
        ] as $box) {
            $products[] = [
                'slug' => $box['slug'],
                'name' => $box['name'],
                'style' => $box['style'],
                'construction' => $box['construction'],
                'default_params' => [
                    'style' => $box['style'],
                    'length' => $box['length'],
                    'width' => $box['width'],
                    'depth' => $box['depth'],
                    'thickness' => $box['thickness'],
                    'unit' => 'mm',
                    'construction' => $box['construction'],
                ],
            ];
        }
        return $products;
    }

    public function run(): void
    {
        foreach (self::products() as $product) {
            Product::updateOrCreate(['slug' => $product['slug']], $product + ['active' => true]);
        }
    }
}
