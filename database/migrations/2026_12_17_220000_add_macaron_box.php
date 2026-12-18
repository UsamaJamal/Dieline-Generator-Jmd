<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Macaron Box to the box library (under Food & Bakery and Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'macaron-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Macaron Box',
            'slug' => self::SLUG,
            'style' => 'macaron',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'macaron',
                'length' => 60,
                'width' => 60,
                'depth' => 180,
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
