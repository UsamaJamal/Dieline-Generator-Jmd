<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Hanging Display Box to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'hanging-display-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Hanging Display Box',
            'slug' => self::SLUG,
            'style' => 'hanging-display',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'hanging-display',
                'length' => 120,
                'width' => 40,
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
