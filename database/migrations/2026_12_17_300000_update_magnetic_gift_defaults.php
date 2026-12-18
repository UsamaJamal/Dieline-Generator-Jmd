<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $product = DB::table('products')->where('slug', 'magnetic-gift-box')->first();
        if (! $product) return;
        $params = json_decode($product->default_params, true);
        if (($params['length'] ?? null) == 298 && ($params['width'] ?? null) == 211 && ($params['depth'] ?? null) == 74) {
            $params['length'] = 184;
            $params['width'] = 104;
            $params['depth'] = 42.5;
            DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params)]);
        }
    }

    public function down(): void {}
};
