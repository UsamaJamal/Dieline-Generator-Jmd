<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36018004, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'jewelry-gift-box'], [
            'name' => 'Jewelry gift box',
            'style' => 'rigid-jewelry-gift',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-jewelry-gift',
                'length' => 370,
                'width' => 120,
                'depth' => 45,
                'thickness' => 2,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve existing catalogue entries and saved designs.
    }
};
