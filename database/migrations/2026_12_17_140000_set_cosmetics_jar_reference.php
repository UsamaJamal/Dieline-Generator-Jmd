<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $product = DB::table('products')->where('slug', 'square-cosmetics-jar-box')->first();
        if (! $product || ! is_array($params = json_decode($product->default_params, true))) return;
        $params['options']['cosmeticsJar'] = true;
        DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params)]);
    }
    public function down(): void
    {
        $product = DB::table('products')->where('slug', 'square-cosmetics-jar-box')->first();
        if (! $product || ! is_array($params = json_decode($product->default_params, true))) return;
        unset($params['options']['cosmeticsJar']);
        DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params)]);
    }
};
