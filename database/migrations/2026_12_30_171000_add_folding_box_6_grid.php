<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the folding box with six cells (Pacdora 204030) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'folding-box-6-grid';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Custom dimensions folding box 6 grid dieline',
            'style' => 'six-grid',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'six-grid',
                'length' => 304,
                'width' => 204,
                'depth' => 130,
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
