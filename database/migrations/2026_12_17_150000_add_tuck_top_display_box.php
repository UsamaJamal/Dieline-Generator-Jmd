<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Tuck Top Display Box to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'tuck-top-display-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Tuck Top Display Box',
            'slug' => self::SLUG,
            'style' => 'tuck-top-display',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'tuck-top-display',
                'length' => 103,
                'width' => 107,
                'depth' => 73,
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
