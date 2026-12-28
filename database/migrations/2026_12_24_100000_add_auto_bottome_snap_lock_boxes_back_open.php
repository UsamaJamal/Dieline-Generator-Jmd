<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 103010, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'auto-bottome-snap-lock-boxes-back-open'], [
            'name' => 'Custom dimensions auto bottome snap lock boxes back open',
            'style' => 'snap-back-open',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'snap-back-open',
                'length' => 120.6,
                'width' => 60.6,
                'depth' => 161.6,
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
