<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36201102, manufacture size in 2 mm board.
        Product::firstOrCreate(['slug' => 'square-drawer-gift-box-36201102'], [
            'name' => 'Square drawer gift box dieline',
            'style' => 'rigid-square-drawer',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-square-drawer',
                'length' => 100,
                'width' => 100,
                'depth' => 25,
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
