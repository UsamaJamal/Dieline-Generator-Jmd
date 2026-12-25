<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 360130, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'flip-top-luxury-rigid-box'], [
            'name' => 'Flip top luxury rigid box dieline',
            'style' => 'rigid-flip-top-luxury',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-flip-top-luxury',
                'length' => 254,
                'width' => 200,
                'depth' => 100,
                'thickness' => 2,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'magnet' => true],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve existing catalogue entries and saved designs.
    }
};
