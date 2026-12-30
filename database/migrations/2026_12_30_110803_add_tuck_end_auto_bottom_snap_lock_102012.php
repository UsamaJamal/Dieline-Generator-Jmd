<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 102012 tuck end auto bottom snap lock: Manufacture 120.6x60.6x161.1, White350 t0.5 locked default, design 377.9x282.25, cut 1813.46, crease 1369.03 (capture 2026-12-29). Generator geometry not yet matched; registration only.
        Product::updateOrCreate(['slug' => 'tuck-end-auto-bottom-snap-lock-102012'], [
            'name' => 'Tuck End Auto Bottom Snap Lock (Pacdora 102012)',
            'style' => 'double-snap-lock',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'double-snap-lock',
                'length' => 120.6,
                'width' => 60.6,
                'depth' => 161.1,
                'thickness' => 0.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'tuck-end-auto-bottom-snap-lock-102012')->update(['active' => false]);
    }
};
