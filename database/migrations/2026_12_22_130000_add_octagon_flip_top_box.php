<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 158080, Manufacture size on 1.5 mm E-flute. Keep existing admin edits.
        Product::firstOrCreate(['slug' => 'octagon-flip-top'], [
            'name' => 'Octagon Flip Top Box',
            'style' => 'octagon-flip-top',
            'construction' => 'corrugated',
            'default_params' => [
                'style' => 'octagon-flip-top',
                'length' => 250,
                'width' => 250,
                'depth' => 50,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'corrugated',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // The product may predate this migration or be used by saved designs.
    }
};
