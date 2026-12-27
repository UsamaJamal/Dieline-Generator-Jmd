<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 116730, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'auto-lock-box-with-rope-holes'], [
            'name' => 'Custom dimensions tuck end box variations auto lock bottom',
            'style' => 'gusset-auto-lock',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'gusset-auto-lock',
                'length' => 120.6,
                'width' => 80.6,
                'depth' => 101.1,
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
