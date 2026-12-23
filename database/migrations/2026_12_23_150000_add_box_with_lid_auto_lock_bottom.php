<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 161130, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'box-with-lid-auto-lock-bottom'], [
            'name' => 'Custom dimensions boxes with lid auto lock bottom',
            'style' => 'auto-lock-lid',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'auto-lock-lid',
                'length' => 80.6,
                'width' => 80.6,
                'depth' => 160.8,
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
