<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 360011, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'custom-dimensions-box-with-lid-luxury-box'], [
            'name' => 'Custom dimensions box with lid luxury box',
            'style' => 'rigid-lined-lid',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-lined-lid',
                'length' => 184.3,
                'width' => 104.3,
                'depth' => 42.15,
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
