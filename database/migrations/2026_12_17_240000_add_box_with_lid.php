<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Box with Lid to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'box-with-lid';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Box with Lid',
            'slug' => self::SLUG,
            'style' => 'lock-lid-base',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'lock-lid-base',
                'length' => 302,
                'width' => 302,
                'depth' => 251,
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
