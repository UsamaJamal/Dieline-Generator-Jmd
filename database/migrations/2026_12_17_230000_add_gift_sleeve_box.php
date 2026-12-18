<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Gift Sleeve Box to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'gift-sleeve-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Gift Sleeve Box',
            'slug' => self::SLUG,
            'style' => 'gift-sleeve',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'gift-sleeve',
                'length' => 200.6,
                'width' => 110.6,
                'depth' => 51,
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
