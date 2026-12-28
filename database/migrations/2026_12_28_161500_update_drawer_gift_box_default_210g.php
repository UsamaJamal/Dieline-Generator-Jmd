<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 128020 opens in 210 g white paperboard (0.27 mm),
        // not 350 g (Abdullah screenshot 2026-12-28). Manufacture
        // size 341.6 x 241.6 x 61 is unchanged; only the default
        // caliper moves, so a fresh editor open matches Pacdora.
        $product = Product::where('slug', 'drawer-gift-box')->first();
        if ($product) {
            $params = $product->default_params ?? [];
            $params['thickness'] = 0.27;
            $product->update(['default_params' => $params]);
        }
    }

    public function down(): void
    {
        $product = Product::where('slug', 'drawer-gift-box')->first();
        if ($product) {
            $params = $product->default_params ?? [];
            $params['thickness'] = 0.5;
            $product->update(['default_params' => $params]);
        }
    }
};
