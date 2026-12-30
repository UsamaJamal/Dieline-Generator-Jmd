<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 12802001, assigned to Farukh. DXF pieces 240.9x418 and 423x349 mm.
        Product::firstOrCreate(
            ['slug' => 'sliding-surprise-gift-box'],
            [
                'name' => 'Sliding surprise gift box', 'style' => 'drawer', 'construction' => 'folding',
                'default_params' => [
                    'style' => 'drawer', 'length' => 240, 'width' => 166, 'depth' => 30,
                    'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding',
                    'options' => ['slidingSurprise' => true],
                ],
                'categories' => ['gift'], 'active' => true,
            ],
        );
    }

    public function down(): void
    {
        // Preserve the product and any existing designs using it.
    }
};
