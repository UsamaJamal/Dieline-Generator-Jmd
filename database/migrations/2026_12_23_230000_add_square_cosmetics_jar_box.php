<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 10001038. Manufacture 50 x 50 x 45 mm, 350 g white
        // paperboard (0.5 mm): design 212.5 x 166 mm, inner 49 x 49 x 44,
        // outer 50.5 x 50.5 x 45.5, bleed 3; E-flute design 212 x 165.5 mm
        // (live inspection 2026-12-24). Per-stock cut/crease outlines were
        // not checked.
        Product::firstOrCreate(['slug' => 'square-cosmetics-jar-box'], [
            'name' => 'Square Cosmetics Jar Box',
            'style' => 'reverse-tuck',
            'construction' => 'folding',
            'default_params' => ['style' => 'reverse-tuck', 'length' => 50, 'width' => 50, 'depth' => 45, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding', 'options' => ['cosmeticsJar' => true]],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve products and saved designs on rollback.
    }
};
