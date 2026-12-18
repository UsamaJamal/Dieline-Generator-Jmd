<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the inserts / dividers supports (Pacdora 310140) to the box library (under Trays & Inserts). */
return new class extends Migration
{
    private const SLUG = 'custom-dimensions-inserts-dividers-supports';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Custom Dimensions Inserts/Dividers Supports',
            'slug' => self::SLUG,
            'style' => 'insert-support',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'insert-support',
                'length' => 200.6,
                'width' => 100.6,
                'depth' => 50.3,
                'thickness' => 0.5,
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
