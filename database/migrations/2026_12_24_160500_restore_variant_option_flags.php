<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // cleanOptions() stripped these internal variant flags on save, so the
        // editor generated the generic style (e.g. Sliding surprise showed
        // 242x412.5 / 387x313 instead of Pacdora 240.9x418 / 423x349).
        $flags = [
            'sliding-surprise-gift-box' => 'slidingSurprise',
            'arc-holes-paper-bag' => 'arcHolesPaperBag',
            'sleeve-food-box' => 'sleeveFoodBox',
            'custom-dimensions-inserts-dividers-310370' => 'inserts310370',
            'skincare-box-with-lid' => 'skincareLid',
            'square-drawer-gift-box-36201103' => 'squareDrawer36201103',
        ];
        foreach ($flags as $slug => $flag) {
            $product = Product::where('slug', $slug)->first();
            if (! $product) {
                continue;
            }
            $params = $product->default_params ?? [];
            $params['options'] = array_merge($params['options'] ?? [], [$flag => true]);
            $product->default_params = $params;
            $product->save();
        }
    }

    public function down(): void
    {
        // Preserve the products and any existing designs using them.
    }
};
