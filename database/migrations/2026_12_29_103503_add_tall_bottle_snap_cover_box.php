<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 362110 "Tall bottle snap cover box": rigid, manufacture
        // dimensions 113.5 x 113.5 x 258.5 mm, rigid t2 (0.5-3 at default), 8 pieces.
        Product::firstOrCreate(['slug' => 'tall-bottle-snap-cover-box'], [
            'name' => 'Tall bottle snap cover box',
            'style' => 'rigid-tube',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-tube', 'construction' => 'rigid', 'unit' => 'mm',
                'length' => 113.5, 'width' => 113.5, 'depth' => 258.5, 'thickness' => 2,
                'snapCover362110' => true,
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'tall-bottle-snap-cover-box')->update(['active' => false]);
    }
};
