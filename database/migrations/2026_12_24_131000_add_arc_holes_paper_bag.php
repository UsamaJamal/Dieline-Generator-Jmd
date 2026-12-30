<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 220041, assigned to Farukh. DXF overall 619.74 x 340 mm at 0.26 mm board.
        Product::firstOrCreate(
            ['slug' => 'arc-holes-paper-bag'],
            [
                'name' => 'Arc holes paper bag',
                'style' => 'shopping-bag',
                'construction' => 'folding',
                'default_params' => [
                    'style' => 'shopping-bag', 'length' => 220, 'width' => 80, 'depth' => 280,
                    'thickness' => 0.26, 'unit' => 'mm', 'construction' => 'folding',
                    'options' => ['arcHolesPaperBag' => true],
                ],
                'categories' => ['gift'],
                'active' => true,
            ],
        );
    }

    public function down(): void
    {
        // Preserve the product and any existing designs using it.
    }
};
