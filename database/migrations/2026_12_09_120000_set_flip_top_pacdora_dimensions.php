<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $product = Product::where('slug', 'flip-top-box')->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        $params['style'] = 'flip-top';
        $params['length'] = 380;
        $params['width'] = 290;
        $params['depth'] = 57;
        $params['thickness'] = $params['thickness'] ?? 0.5;
        $product->forceFill(['default_params' => $params])->save();
    }

    public function down(): void
    {
        $product = Product::where('slug', 'flip-top-box')->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        $params['length'] = 150;
        $params['width'] = 100;
        $params['depth'] = 60;
        $product->forceFill(['default_params' => $params])->save();
    }
};
