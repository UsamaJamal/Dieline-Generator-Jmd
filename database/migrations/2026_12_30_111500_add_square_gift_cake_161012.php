<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 161012 Square Gift Cake: Manufacture 102x101x25, White350 t0.5 locked default, bleed 3, design 453x220, cut 1939.6, crease 2644, Inner 99.4x99.4x24.4, Outer 102.4x101.4x25.4 (capture 2026-12-28/29). Details basic: W1 34, TW1 35, tray fold-in 10, lid fold-in 15, lid height 19, fold offset 0.5, part spacing 20. Registration only, generator geometry not yet matched. Style roll-lid-base is the closest existing registered style and is a generic placeholder here; it is NOT claimed as Cake 161012 geometry.
        Product::updateOrCreate(['slug' => 'square-gift-cake-161012'], [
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
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'square-gift-cake-161012')->update(['active' => false]);
    }
};
