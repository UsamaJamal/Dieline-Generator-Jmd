<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 114070, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'tuck-end-box-variations-triangle'], [
            'name' => 'Custom dimensions tuck end box variations triangle',
            'style' => 'triangle-twist',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'triangle-twist',
                'length' => 120.6,
                'width' => 120.6,
                'depth' => 120.6,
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
