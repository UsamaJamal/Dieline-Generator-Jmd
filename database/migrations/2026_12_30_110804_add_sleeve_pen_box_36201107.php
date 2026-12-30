<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36201107 sleeve pen: Manufacture 184.3x50x30, no material selector, custom thickness t2 (range 0.5-5), Inner 180x45.7x27.85, Outer 187.6x50.8x30.8, five pieces (capture 2026-12-29). No design/cut/crease totals shown. Generator geometry not yet matched; registration only.
        Product::updateOrCreate(['slug' => 'sleeve-pen-box-36201107'], [
            'name' => 'Sleeve Pen Box (Pacdora 36201107)',
            'style' => 'gift-sleeve',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'gift-sleeve',
                'length' => 184.3,
                'width' => 50,
                'depth' => 30,
                'thickness' => 2,
                'unit' => 'mm',
                'construction' => 'rigid',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'sleeve-pen-box-36201107')->update(['active' => false]);
    }
};
