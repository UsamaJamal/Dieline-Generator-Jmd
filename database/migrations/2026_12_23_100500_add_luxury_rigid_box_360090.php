<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 360090, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'luxury-rigid-box-360090'], [
            'name' => 'Custom dimensions luxury box rigid box dieline 360090',
            'style' => 'rigid-luxury-360090',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-luxury-360090',
                'length' => 208.6,
                'width' => 158.6,
                'depth' => 42,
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
