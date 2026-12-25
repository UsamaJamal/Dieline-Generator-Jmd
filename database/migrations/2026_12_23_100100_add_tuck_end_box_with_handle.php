<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Tuck End Box with Handle (Pacdora 112043) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'tuck-end-box-with-handle';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Tuck end box with handle dieline 112043',
            'style' => 'tuck-end-handle',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'tuck-end-handle',
                'length' => 120.6,
                'width' => 60.6,
                'depth' => 200.6,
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
