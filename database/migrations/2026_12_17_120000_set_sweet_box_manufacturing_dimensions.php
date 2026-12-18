<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $product = DB::table('products')->where('slug', 'sweet-box')->first();
        if (! $product) return;
        $params = json_decode($product->default_params, true);
        if (! is_array($params)) return;
        $params['options']['sweetBox'] = true;
        DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params)]);
    }

    public function down(): void
    {
        $product = DB::table('products')->where('slug', 'sweet-box')->first();
        if (! $product) return;
        $params = json_decode($product->default_params, true);
        if (! is_array($params)) return;
        unset($params['options']['sweetBox']);
        DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params)]);
    }
};
