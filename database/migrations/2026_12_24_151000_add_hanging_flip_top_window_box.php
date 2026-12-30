<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 102052 "Hanging flip-top window box": folding, manufacture
        // dimensions 180 x 50 x 120 mm, 350g white paperboard t 0.5 mm.
        Product::firstOrCreate(['slug' => 'hanging-flip-top-window-box-102052'], [
            'name' => 'Hanging flip-top window box (102052)',
            'style' => 'flip-top',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'flip-top', 'construction' => 'folding', 'unit' => 'mm',
                'length' => 180, 'width' => 50, 'depth' => 120, 'thickness' => 0.5,
                'hanging102052' => true,
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'hanging-flip-top-window-box-102052')->update(['active' => false]);
    }
};
