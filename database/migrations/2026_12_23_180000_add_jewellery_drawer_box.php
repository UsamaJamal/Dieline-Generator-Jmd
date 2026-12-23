<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 362010, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'jewellery-drawer-box'], [
            'name' => 'Jewellery drawer box',
            'style' => 'rigid-jewelry-drawer',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-jewelry-drawer',
                'length' => 184,
                'width' => 104,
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
