<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the one-piece insert / divider (Pacdora 311050) to the box library (under Trays & Inserts). */
return new class extends Migration
{
    private const SLUG = 'custom-dimensions-inserts-dividers-one-piece';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Custom Dimensions Inserts/Dividers One-Piece',
            'slug' => self::SLUG,
            'style' => 'insert-divider',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'insert-divider',
                'length' => 52,
                'width' => 32,
                'depth' => 41,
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
