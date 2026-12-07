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
        $product->forceFill([
            'name' => 'Flip Top Box with Front Tab Lock',
            'default_params' => $params,
        ])->save();
    }

    public function down(): void
    {
        $product = Product::where('slug', 'flip-top-box')->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        $product->forceFill([
            'name' => 'Flip Top Box',
            'default_params' => $params,
        ])->save();
    }
};
