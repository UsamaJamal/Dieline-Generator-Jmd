<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void {
        $product = DB::table('products')->where('slug', 'arc-overlap-lids-box')->first();
        if (!$product) return;
        $params = json_decode($product->default_params, true) ?: [];
        if (($params['flapSizes']['bleed'] ?? 3) == 3) {
            $params['flapSizes']['bleed'] = 5;
            DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params, JSON_THROW_ON_ERROR), 'updated_at' => now()]);
        }
    }
    public function down(): void {}
};
