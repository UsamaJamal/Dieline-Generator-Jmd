<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 150022, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'folding-display-box'], [
            'name' => 'Folding display box',
            'style' => 'folding-display',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'folding-display',
                'length' => 300,
                'width' => 200,
                'depth' => 60,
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
