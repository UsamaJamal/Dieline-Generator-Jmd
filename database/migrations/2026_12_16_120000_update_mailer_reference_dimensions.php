<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $product = Product::where('slug', 'mailer-box')->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        // Preserve a catalog size the user has customised.
        if (($params['unit'] ?? 'mm') !== 'mm' || (float) ($params['length'] ?? 0) !== 220.0 || (float) ($params['width'] ?? 0) !== 160.0 || (float) ($params['depth'] ?? 0) !== 70.0) return;
        $params['length'] = 300;
        $params['width'] = 200;
        $params['depth'] = 60;
        $product->default_params = $params;
        $product->save();
    }

    public function down(): void
    {
        // Leave catalog changes in place; they may have been edited since this migration.
    }
};
