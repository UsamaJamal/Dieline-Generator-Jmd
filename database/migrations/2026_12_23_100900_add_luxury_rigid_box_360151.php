<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 360151, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'luxury-rigid-box-360151'], [
            'name' => 'Custom dimensions luxury box rigid box dieline 360151',
            'style' => 'rigid-luxury-360151',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-luxury-360151',
                'length' => 111.6,
                'width' => 107.6,
                'depth' => 107.6,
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
