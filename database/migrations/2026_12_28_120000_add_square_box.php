<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 10001001, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'square-box'], [
            'name' => 'Square box',
            'style' => 'square-box',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'square-box',
                'length' => 60,
                'width' => 60,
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
