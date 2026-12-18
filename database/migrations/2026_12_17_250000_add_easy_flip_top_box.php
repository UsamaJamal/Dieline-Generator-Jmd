<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Easy Flip Top Box to the box library (under Gift & Luxury and Retail & Display). */
return new class extends Migration
{
    private const SLUG = 'easy-flip-top-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Easy Flip Top Box',
            'slug' => self::SLUG,
            'style' => 'flip-top-easy',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'flip-top-easy',
                'length' => 100.6,
                'width' => 150.6,
                'depth' => 101.1,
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
