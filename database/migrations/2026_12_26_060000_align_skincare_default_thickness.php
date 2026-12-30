<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        // Pacdora 36601001 defaults to a 2 mm board; the DXF pieces are at 2.1 mm.
        $this->changeDefault(2.1, 2);
    }

    public function down(): void
    {
        $this->changeDefault(2, 2.1);
    }

    private function changeDefault(float|int $from, float|int $to): void
    {
        $query = DB::table('products')->where('slug', 'skincare-box-with-lid')->where('style', 'rigid-lid-base');
        $product = $query->first(['id', 'default_params']);
        if (! $product || ! is_string($product->default_params)) {
            return;
        }

        $params = json_decode($product->default_params, true);
        if (! is_array($params)
            || ($params['style'] ?? null) !== 'rigid-lid-base'
            || ($params['unit'] ?? null) !== 'mm'
            || ($params['construction'] ?? null) !== 'rigid'
            || ($params['options']['skincareLid'] ?? null) !== true
            || ($params['length'] ?? null) != 200
            || ($params['width'] ?? null) != 130
            || ($params['depth'] ?? null) != 60
            || ($params['thickness'] ?? null) != $from
            || ($params['rigid']['boardThickness'] ?? null) != $from
            || ($params['rigid']['turnIn'] ?? null) != 20
            || ($params['rigid']['lidClearance'] ?? null) != 1.2
        ) {
            return;
        }

        $params['thickness'] = $to;
        $params['rigid']['boardThickness'] = $to;
        $query->where('id', $product->id)
            ->where('default_params', $product->default_params)
            ->update(['default_params' => json_encode($params, JSON_THROW_ON_ERROR), 'updated_at' => now()]);
    }
};
