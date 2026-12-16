<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $product = Product::where('slug', 'gift-tuck-end-box')->first();
        if ($product && ($product->default_params['flapSizes'] ?? null) === ['standard' => true]) {
            $params = $product->default_params;
            $params['flapSizes'] = ['standard' => true, 'glue' => 15.5, 'tuck' => 14.5];
            $product->update(['default_params' => $params]);
        }
    }

    public function down(): void
    {
        // Preserve any changes made to the product defaults after migration.
    }
};
