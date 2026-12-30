<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 110081, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'custom-dimensions-tuck-end-box-variations-heart-shaped'], [
            'name' => 'Custom dimensions tuck end box variations heart-shaped',
            'style' => 'heart-lock',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'heart-lock',
                'length' => 230,
                'width' => 10,
                'depth' => 310,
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
