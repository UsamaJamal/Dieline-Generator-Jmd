<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Hanging fish-shaped box to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'hanging-fish-shaped-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Hanging fish-shaped box',
            'slug' => self::SLUG,
            'style' => 'fish-hang',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'fish-hang',
                'length' => 80.6,
                'width' => 20.6,
                'depth' => 180.6,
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
