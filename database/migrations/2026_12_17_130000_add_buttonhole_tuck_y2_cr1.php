<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $product = DB::table('products')->where('slug', 'buttonhole-face-cream-box')->first(['default_params']);
        if (!$product) {
            return;
        }

        $params = json_decode($product->default_params ?: '{}', true, 512, JSON_THROW_ON_ERROR);
        $params['flapSizes'] ??= [];
        $params['flapSizes']['lockNotch'] = 0.5;
        $params['flapSizes']['lockRadius'] = 0.5;

        DB::table('products')->where('slug', 'buttonhole-face-cream-box')->update([
            'default_params' => json_encode($params, JSON_THROW_ON_ERROR),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        $product = DB::table('products')->where('slug', 'buttonhole-face-cream-box')->first(['default_params']);
        if (!$product) {
            return;
        }

        $params = json_decode($product->default_params ?: '{}', true, 512, JSON_THROW_ON_ERROR);
        foreach (['lockNotch', 'lockRadius'] as $key) {
            if (($params['flapSizes'][$key] ?? null) === 0.5) {
                unset($params['flapSizes'][$key]);
            }
        }

        DB::table('products')->where('slug', 'buttonhole-face-cream-box')->update([
            'default_params' => json_encode($params, JSON_THROW_ON_ERROR),
            'updated_at' => now(),
        ]);
    }
};
