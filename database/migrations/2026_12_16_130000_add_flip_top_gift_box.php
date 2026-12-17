<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Flip Top Gift Box to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'flip-top-gift-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Flip Top Gift Box',
            'slug' => self::SLUG,
            'style' => 'flip-top-gift',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'flip-top-gift',
                'length' => 304,
                'width' => 304,
                'depth' => 101,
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
