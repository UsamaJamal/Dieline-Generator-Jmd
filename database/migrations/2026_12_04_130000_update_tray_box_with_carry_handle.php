<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('products')
            ->where('slug', 'carry-handle-box')
            ->update([
                'name' => 'Tray Box with Carry Handle',
                'default_params' => json_encode([
                    'style' => 'carry-handle',
                    'length' => 203,
                    'width' => 150,
                    'depth' => 52,
                    'thickness' => 0.4,
                    'unit' => 'mm',
                    'construction' => 'folding',
                ]),
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        DB::table('products')
            ->where('slug', 'carry-handle-box')
            ->update([
                'name' => 'Carry Handle Box',
                'default_params' => json_encode([
                    'style' => 'carry-handle',
                    'length' => 200,
                    'width' => 100,
                    'depth' => 150,
                    'thickness' => 0.5,
                    'unit' => 'mm',
                    'construction' => 'folding',
                ]),
                'updated_at' => now(),
            ]);
    }
};
