<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // New10-C (2026-12-29), from their Pacdora DXFs at the defaults.
        // Keep existing admin edits.
        Product::firstOrCreate(['slug' => 'rhombus-lid-and-base-box-111100'], [
            'name' => 'Rhombus Lid and Base Box',
            'style' => 'rhombus-lid-base-111100',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'rhombus-lid-base-111100', 'length' => 80, 'width' => 80, 'depth' => 60,
                'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding',
            ],
            'active' => true,
        ]);
        Product::firstOrCreate(['slug' => 'magnet-flip-top-box-151040'], [
            'name' => 'Magnet Flip Top Box',
            'style' => 'magnet-flip-top-151040',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'magnet-flip-top-151040', 'length' => 200.6, 'width' => 100.9, 'depth' => 50.45,
                'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // The products may predate this migration or be used by saved designs.
    }
};
