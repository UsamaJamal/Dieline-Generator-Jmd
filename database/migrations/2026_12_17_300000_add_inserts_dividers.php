<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Inserts & Dividers to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'inserts-dividers';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Inserts & Dividers',
            'slug' => self::SLUG,
            'style' => 'inserts-dividers',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'inserts-dividers',
                'length' => 52,
                'width' => 52,
                'depth' => 150,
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
