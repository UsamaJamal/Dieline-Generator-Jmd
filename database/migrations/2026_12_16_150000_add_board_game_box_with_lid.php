<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Board Game Box with Lid to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'board-game-box-with-lid';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Board Game Box with Lid',
            'slug' => self::SLUG,
            'style' => 'roll-lid-base',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'roll-lid-base',
                'length' => 361,
                'width' => 261,
                'depth' => 52,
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
