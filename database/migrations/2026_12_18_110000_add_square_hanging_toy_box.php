<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Square Hanging Toy Box with Window to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'square-hanging-toy-box-with-window';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Square Hanging Toy Box with Window',
            'slug' => self::SLUG,
            'style' => 'hook-window',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'hook-window',
                'length' => 102,
                'width' => 102,
                'depth' => 102,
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
