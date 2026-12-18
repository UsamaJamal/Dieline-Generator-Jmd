<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $product = DB::table('products')->where('slug', 'fefco-0427-roll-end-tray')->first();
        if (! $product || ! is_array($params = json_decode($product->default_params, true))) return;
        $params['options']['fefco0427'] = true;
        DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params)]);
    }

    public function down(): void
    {
        $product = DB::table('products')->where('slug', 'fefco-0427-roll-end-tray')->first();
        if (! $product || ! is_array($params = json_decode($product->default_params, true))) return;
        unset($params['options']['fefco0427']);
        DB::table('products')->where('id', $product->id)->update(['default_params' => json_encode($params)]);
    }
};
