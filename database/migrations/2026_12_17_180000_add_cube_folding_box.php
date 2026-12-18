<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Cube Folding Box to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'cube-folding-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Cube Folding Box',
            'slug' => self::SLUG,
            'style' => 'cube',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'cube',
                'length' => 100.6,
                'width' => 100.6,
                'depth' => 91.6,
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
