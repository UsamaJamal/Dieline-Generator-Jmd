<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Replace the placeholder's generator while retaining the existing Gift record and its metadata. */
return new class extends Migration
{
    private const SLUG = 'double-snap-lock-auto-bottom-flip-top-box';

    public function up(): void
    {
        $product = Product::where('slug', self::SLUG)->where('style', 'flip-top-gift')->first();
        if (! $product) return;

        $params = $product->default_params;
        $params['style'] = 'double-snap-lock';
        $product->update(['style' => 'double-snap-lock', 'default_params' => $params]);
    }

    public function down(): void
    {
        $product = Product::where('slug', self::SLUG)->where('style', 'double-snap-lock')->first();
        if (! $product) return;

        $params = $product->default_params;
        $params['style'] = 'flip-top-gift';
        $product->update(['style' => 'flip-top-gift', 'default_params' => $params]);
    }
};
