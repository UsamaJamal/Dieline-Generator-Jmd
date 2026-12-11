<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $product = Product::where('slug', 'sleeve')->first();
        if (! $product) {
            return;
        }

        $params = $product->default_params ?? [];
        $params['length'] = 55;
        $params['width'] = 20;
        $params['depth'] = 105;
        $params['unit'] = 'mm';
        $product->forceFill(['default_params' => $params])->save();
    }

    public function down(): void
    {
        // Preserve product settings on rollback.
    }
};
