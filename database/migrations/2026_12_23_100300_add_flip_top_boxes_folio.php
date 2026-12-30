<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the flip top box, folio (Pacdora 156260) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'flip-top-boxes-folio';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Custom dimensions flip top boxes folio dieline 156260',
            'style' => 'flip-top-folio',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'flip-top-folio',
                'length' => 211,
                'width' => 302,
                'depth' => 62,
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
