<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36208001, 130 x 100 x 45 mm Manufacture on 2 mm board
        // with wrap paper, from its DXF. Keep existing admin edits.
        Product::firstOrCreate(['slug' => 'luxury-jewelry-gift-box'], [
            'name' => 'Luxury Jewelry Gift Box',
            'style' => 'rigid-half-center-open',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-half-center-open',
                'length' => 130,
                'width' => 100,
                'depth' => 45,
                'thickness' => 2,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 15],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // The product may predate this migration or be used by saved designs.
    }
};
