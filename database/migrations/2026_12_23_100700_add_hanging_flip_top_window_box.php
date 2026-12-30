<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Hanging Flip-Top Window Box (Pacdora 102051) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'hanging-flip-top-window-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Hanging flip-top window box dieline',
            'style' => 'hanging-flip-top-window',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'hanging-flip-top-window',
                'length' => 120,
                'width' => 20,
                'depth' => 160,
                'thickness' => 0.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Keep the product and any designs made from it.
    }
};
