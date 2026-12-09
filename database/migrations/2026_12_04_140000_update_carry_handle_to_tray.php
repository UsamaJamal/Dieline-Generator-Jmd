<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $product = Product::where('slug', 'carry-handle-box')->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        $params['style'] = 'carry-handle';
        $params['length'] = 203;
        $params['width'] = 150;
        $params['depth'] = 52;
        $params['thickness'] = 0.5;
        $params['unit'] = 'mm';
        $params['construction'] = 'folding';
        $product->forceFill([
            'name' => 'Tray Box with Carry Handle',
            'default_params' => $params,
        ])->save();
    }

    public function down(): void
    {
        $product = Product::where('slug', 'carry-handle-box')->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        $params['length'] = 200;
        $params['width'] = 100;
        $params['depth'] = 150;
        $product->forceFill([
            'name' => 'Carry Handle Box',
            'default_params' => $params,
        ])->save();
    }
};
