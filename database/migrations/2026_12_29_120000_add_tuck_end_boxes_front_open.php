<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 105110, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'custom-dimensions-tuck-end-boxes-front-open'], [
            'name' => 'Custom dimensions tuck end boxes front open',
            'style' => 'front-open',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'front-open',
                'length' => 120.6,
                'width' => 80.6,
                'depth' => 161.1,
                'thickness' => 0.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve existing catalogue entries and saved designs.
    }
};
