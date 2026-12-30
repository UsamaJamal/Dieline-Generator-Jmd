<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 160170, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'boxes-with-lid-four-folds'], [
            'name' => 'Custom dimensions boxes with lid four folds',
            'style' => 'four-fold-lid-base',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'four-fold-lid-base',
                'length' => 201.6,
                'width' => 201.6,
                'depth' => 50.6,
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
