<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Product::updateOrCreate(
            ['slug' => 'custom-dimensions-tuck-end-hexagon'],
            [
                'name' => 'Custom Dimensions Tuck End Box Variations Hexagon Dieline',
                'style' => 'hexagon-tuck-variation',
                'construction' => 'folding',
                'default_params' => [
                    'style' => 'hexagon-tuck-variation',
                    'length' => 61,
                    'width' => 160,
                    'depth' => 61,
                    'thickness' => 0.35,
                    'unit' => 'mm',
                    'construction' => 'folding',
                ],
                'active' => true,
            ],
        );
    }

    public function down(): void
    {
        Product::where('slug', 'custom-dimensions-tuck-end-hexagon')->delete();
    }
};
