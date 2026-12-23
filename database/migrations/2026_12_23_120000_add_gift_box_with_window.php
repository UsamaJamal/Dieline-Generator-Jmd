<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 112046, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'gift-box-with-window'], [
            'name' => 'Gift Box with Window',
            'style' => 'gift-box-with-window',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'gift-box-with-window',
                'length' => 180,
                'width' => 100,
                'depth' => 210,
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
