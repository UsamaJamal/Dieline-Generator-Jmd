<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Custom Dimensions Boxes with Lid (hexagon) to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'custom-dimensions-boxes-with-lid';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Custom Dimensions Boxes with Lid',
            'slug' => self::SLUG,
            'style' => 'hex-lid-base',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'hex-lid-base',
                'length' => 61.6,
                'width' => 61.6,
                'depth' => 45.6,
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
