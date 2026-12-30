<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds Inserts/Dividers Monolithic (Pacdora 310330, 202 x 152 x 83.5 mm E-flute) to the box library (under Trays & Inserts). */
return new class extends Migration
{
    private const SLUG = 'custom-dimensions-inserts-dividers-monolithic';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Custom Dimensions Inserts/Dividers Monolithic',
            'slug' => self::SLUG,
            'style' => 'divider-monolithic',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'divider-monolithic',
                'length' => 202,
                'width' => 152,
                'depth' => 83.5,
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
