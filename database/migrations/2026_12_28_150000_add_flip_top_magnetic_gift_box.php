<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 360110, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'flip-top-magnetic-gift-box-360110'], [
            'name' => 'Flip top magnetic gift box',
            'style' => 'rigid-flip-magnetic',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-flip-magnetic',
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
