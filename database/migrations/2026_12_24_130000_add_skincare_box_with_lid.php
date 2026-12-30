<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36601001, assigned to Farukh. DXF piece sizes match this preset.
        Product::firstOrCreate(
            ['slug' => 'skincare-box-with-lid'],
            [
                'name' => 'Skincare box with lid',
                'style' => 'rigid-lid-base',
                'construction' => 'rigid',
                'default_params' => [
                    'style' => 'rigid-lid-base', 'length' => 200, 'width' => 130, 'depth' => 60,
                    'thickness' => 2.1, 'unit' => 'mm', 'construction' => 'rigid',
                    'options' => ['skincareLid' => true],
                    'rigid' => ['boardThickness' => 2.1, 'turnIn' => 20, 'lidClearance' => 1.2],
                ],
                'categories' => ['gift', 'beauty'],
                'active' => true,
            ],
        );
    }

    public function down(): void
    {
        // Preserve the product and any existing designs using it.
    }
};
