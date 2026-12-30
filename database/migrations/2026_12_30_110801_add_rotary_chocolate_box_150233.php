<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 150233 rotary chocolate: Manufacture 300x200x50, E-flute t1.5 default, design 513x822, cut 5421.57, crease 4861.5 (capture 2026-12-29). Generator geometry not yet matched; registration only.
        Product::updateOrCreate(['slug' => 'rotary-chocolate-box-150233'], [
            'name' => 'Rotary Chocolate Box (Pacdora 150233)',
            'style' => 'flip-top-gift',
            'construction' => 'corrugated',
            'default_params' => [
                'style' => 'flip-top-gift',
                'length' => 300,
                'width' => 200,
                'depth' => 50,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'corrugated',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'rotary-chocolate-box-150233')->update(['active' => false]);
    }
};
