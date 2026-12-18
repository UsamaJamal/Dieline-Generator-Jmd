<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Cake Paper Bag to the box library (under Bags & Stationery and Food & Bakery). */
return new class extends Migration
{
    private const SLUG = 'cake-paper-bag';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Cake Paper Bag',
            'slug' => self::SLUG,
            'style' => 'cake-bag',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'cake-bag',
                'length' => 160,
                'width' => 100.6,
                'depth' => 100.6,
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
