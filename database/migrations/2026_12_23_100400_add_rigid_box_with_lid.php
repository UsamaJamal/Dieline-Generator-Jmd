<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 366012, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'rigid-box-with-lid'], [
            'name' => 'Rigid box with lid dieline',
            'style' => 'rigid-box-with-lid',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-box-with-lid',
                'length' => 279,
                'width' => 189,
                'depth' => 114,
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
