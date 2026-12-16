<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Roofing Cord Buckle Bottom Box to the box library (under Gift & Luxury and Party). */
return new class extends Migration
{
    private const SLUG = 'roofing-cord-buckle-bottom-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Roofing Cord Buckle Bottom Box',
            'slug' => self::SLUG,
            'style' => 'cord-gable',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'cord-gable',
                'length' => 70,
                'width' => 50,
                'depth' => 60,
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
