<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Cake Box with Handle (Pacdora 11208301) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'cake-box-with-handle';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Cake box with handle dieline',
            'style' => 'cake-handle',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'cake-handle',
                'length' => 150,
                'width' => 150,
                'depth' => 151,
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
