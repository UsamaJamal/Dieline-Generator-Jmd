<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $product = Product::where('slug', 'gift-tuck-end-box')->first();
        if (! $product) return;
        $params = $product->default_params;
        if (($params['length'] ?? null) == 120.6 && ($params['width'] ?? null) == 60.6 && ($params['depth'] ?? null) == 161.6) {
            $params['length'] = 120;
            $params['width'] = 60;
            $params['depth'] = 160;
        }
        $params['options'] = array_merge($params['options'] ?? [], ['giftTuckEnd' => true]);
        $product->update(['default_params' => $params]);
    }

    public function down(): void
    {
        // Preserve any subsequent edits to product defaults.
    }
};
