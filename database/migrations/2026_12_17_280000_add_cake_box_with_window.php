<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Cake Box with Window to the box library (under Gift & Luxury and Food & Bakery). */
return new class extends Migration
{
    private const SLUG = 'cake-box-with-window';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Cake Box with Window',
            'slug' => self::SLUG,
            'style' => 'cake-gable',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'cake-gable',
                'length' => 220,
                'width' => 110,
                'depth' => 120,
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
