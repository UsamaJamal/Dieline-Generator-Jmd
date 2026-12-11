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
        $params['length'] = 380;
        $params['width'] = 290;
        $params['depth'] = 57;
        $params['unit'] = 'mm';
        $product->forceFill(['default_params' => $params])->save();
    }

    public function down(): void
    {
        // Preserve product settings on rollback.
    }
};
