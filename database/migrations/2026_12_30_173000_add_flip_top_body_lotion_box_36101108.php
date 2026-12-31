<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36101108, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'flip-top-body-lotion-box-36101108'], [
            'name' => 'Flip top body lotion box dieline',
            'style' => 'rigid-lotion-flip-top',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-lotion-flip-top',
                'length' => 184,
                'width' => 104,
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
