<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 128150, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'gift-drawer-box-with-insert'], [
            'name' => 'Gift drawer style boxes with insert',
            'style' => 'gift-drawer-insert',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'gift-drawer-insert',
                'length' => 100.6,
                'width' => 80.6,
                'depth' => 41.1,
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
