<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 163030, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'gift-box-with-lid'], [
            'name' => 'Gift box with lid',
            'style' => 'platform-lid-base',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'platform-lid-base',
                'length' => 100.6,
                'width' => 100.6,
                'depth' => 100.6,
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
