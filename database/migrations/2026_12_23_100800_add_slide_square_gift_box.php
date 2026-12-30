<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Slide Square Gift Box (Pacdora 16302001) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'slide-square-gift-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Slide square gift box dieline 16302001',
            'style' => 'slide-square-gift',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'slide-square-gift',
                'length' => 100,
                'width' => 100,
                'depth' => 100,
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
