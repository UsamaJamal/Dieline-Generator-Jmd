<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $params = ['style' => 'reverse-tuck', 'length' => 160, 'width' => 160, 'depth' => 160, 'thickness' => 0.4, 'unit' => 'mm', 'construction' => 'folding', 'options' => ['bottom' => 'snap-lock', 'partyFavor' => true], 'flapSizes' => ['glue' => 25, 'bleed' => 3]];
        $now = now();
        if (! DB::table('products')->where('slug', 'party-favor-box')->exists()) {
            DB::table('products')->insert(['name' => 'Party Favor Box', 'slug' => 'party-favor-box', 'style' => 'reverse-tuck', 'construction' => 'folding', 'default_params' => json_encode($params, JSON_THROW_ON_ERROR), 'categories' => json_encode(['gift', 'party'], JSON_THROW_ON_ERROR), 'active' => true, 'created_at' => $now, 'updated_at' => $now]);
        }
    }

    public function down(): void
    {
        DB::table('products')->where('slug', 'party-favor-box')->delete();
    }
};
