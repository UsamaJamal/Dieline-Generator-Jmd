<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        $product = Product::where('slug', 'square-double-opening-perfume-box')->first();
        if (!$product) return;

        $params = $product->default_params ?? [];
        $params['style'] = 'rigid-lid-base';
        $params['length'] = 230;
        $params['width'] = 220;
        $params['depth'] = 60;
        $params['thickness'] = 2;
        $params['unit'] = 'mm';
        $params['construction'] = 'rigid';
        $params['rigid'] = array_merge($params['rigid'] ?? [], [
            'boardThickness' => 2,
            'turnIn' => 20,
            'lidClearance' => 1.9,
            'reference' => 'square-double-opening-perfume',
        ]);
        $product->default_params = $params;
        $product->save();
    }

    public function down(): void
    {
        $product = Product::where('slug', 'square-double-opening-perfume-box')->first();
        if (!$product) return;

        $params = $product->default_params ?? [];
        $params['rigid'] = array_diff_key($params['rigid'] ?? [], ['reference' => true]);
        $params['rigid']['turnIn'] = 15;
        $params['rigid']['lidClearance'] = 1.5;
        $product->default_params = $params;
        $product->save();
    }
};
