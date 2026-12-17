<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Custom Dimensions Flip Top Boxes Rectangular Inserts to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'custom-dimensions-flip-top-boxes-rectangular-inserts';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Custom Dimensions Flip Top Boxes Rectangular Inserts',
            'slug' => self::SLUG,
            'style' => 'flip-top-insert',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'flip-top-insert',
                'length' => 313,
                'width' => 202,
                'depth' => 62,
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
