<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36018008 "Square perfume box with lid": rigid, manufacture
        // dimensions 230 x 220 x 60 mm, rigid t2 (0.5-5), 8 pieces.
        Product::firstOrCreate(['slug' => 'square-perfume-box-with-lid'], [
            'name' => 'Square perfume box with lid',
            'style' => 'rigid-lid-base',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-lid-base', 'construction' => 'rigid', 'unit' => 'mm',
                'length' => 230, 'width' => 220, 'depth' => 60, 'thickness' => 2,
                'squarePerfume36018008' => true,
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'square-perfume-box-with-lid')->update(['active' => false]);
    }
};
