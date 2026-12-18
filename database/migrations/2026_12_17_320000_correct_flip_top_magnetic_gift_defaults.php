<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $product = DB::table('products')->where('slug', 'flip-top-magnetic-gift-box')->first();
        if (! $product) return;

        $params = json_decode($product->default_params, true);
        if (($params['length'] ?? null) == 180 && ($params['width'] ?? null) == 100 && ($params['depth'] ?? null) == 40) {
            $params['length'] = 184;
            $params['width'] = 104;
            $params['depth'] = 42.15;
            DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params)]);
        }
    }

    public function down(): void {}
};
