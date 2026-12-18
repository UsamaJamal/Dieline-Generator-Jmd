<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the full-covered insert / divider (Pacdora 310270) to the box library (under Trays & Inserts). */
return new class extends Migration
{
    private const SLUG = 'custom-dimensions-inserts-dividers-full-covered';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Custom Dimensions Inserts/Dividers Full-Covered',
            'slug' => self::SLUG,
            'style' => 'insert-covered',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'insert-covered',
                'length' => 302,
                'width' => 202,
                'depth' => 62,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', self::SLUG)->delete();
    }
};
