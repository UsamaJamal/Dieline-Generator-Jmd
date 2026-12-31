<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the flip top box with a fixing insert (Pacdora 150440) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'flip-top-boxes-fixed';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Custom dimensions flip top boxes fixed dieline',
            'style' => 'flip-top-fixed',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'flip-top-fixed',
                'length' => 333,
                'width' => 101,
                'depth' => 41,
                'thickness' => 1.5,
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
