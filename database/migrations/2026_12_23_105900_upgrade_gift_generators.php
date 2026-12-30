<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            // Keep existing product IDs and custom dimensions. Tree Holiday already uses its final style.
            foreach ([
                ['round-lock-tuck-end-box', 'round-lock-tuck', 'tuck-round-lock', 'tuck-round-lock'],
                ['packaging-renovate-box', 'inclined-flip-sleeve', 'packaging-renovate-box', 'flip-top-renovate'],
                ['tuck-end-box-lid-110090', 'heart-lock-gift', 'tuck-lid-110090', 'tuck-lid-110090'],
                ['flower-type-box-with-lid', 'flower-lid', 'boxes-with-lid-flower-types', 'flower-lid-base'],
            ] as [$oldSlug, $oldStyle, $slug, $style]) {
                $product = Product::where('slug', $oldSlug)->where('style', $oldStyle)->first();
                if ($product) {
                    $product->slug = $slug;
                    $product->style = $style;
                    $product->default_params = array_replace($product->default_params ?? [], ['style' => $style]);
                    $product->save();
                }
            }
        });
    }

    public function down(): void
    {
        // Preserve products referenced by saved designs.
    }
};
