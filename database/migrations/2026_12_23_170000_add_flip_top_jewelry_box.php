<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 361010, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'flip-top-jewelry-box'], [
            'name' => 'Flip top jewelry box',
            'style' => 'rigid-jewelry',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-jewelry',
                'length' => 184,
                'width' => 104,
                'depth' => 42,
                'thickness' => 2,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 30, 'magnet' => true],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve existing catalogue entries and saved designs.
    }
};
