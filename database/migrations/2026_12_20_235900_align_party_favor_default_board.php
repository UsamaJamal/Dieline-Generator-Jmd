<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $this->changeDefault(0.4, 0.5);
    }

    public function down(): void
    {
        $this->changeDefault(0.5, 0.4);
    }

    private function changeDefault(float $from, float $to): void
    {
        $query = DB::table('products')->where('slug', 'party-favor-box')->where('style', 'reverse-tuck');
        $product = $query->first(['id', 'default_params']);
        if (! $product || ! is_string($product->default_params)) {
            return;
        }

        $params = json_decode($product->default_params, true);
        if (! is_array($params)
            || ($params['style'] ?? null) !== 'reverse-tuck'
            || ($params['unit'] ?? null) !== 'mm'
            || ($params['construction'] ?? null) !== 'folding'
            || ($params['options']['partyFavor'] ?? null) !== true
            || ($params['options']['bottom'] ?? null) !== 'snap-lock'
            || ($params['length'] ?? null) != 160
            || ($params['width'] ?? null) != 160
            || ($params['depth'] ?? null) != 160
            || ($params['flapSizes']['glue'] ?? null) != 25
            || ($params['flapSizes']['bleed'] ?? null) != 3
            || ($params['thickness'] ?? null) !== $from
        ) {
            return;
        }

        $params['thickness'] = $to;
        $query->where('id', $product->id)
            ->where('default_params', $product->default_params)
            ->update(['default_params' => json_encode($params, JSON_THROW_ON_ERROR), 'updated_at' => now()]);
    }
};
