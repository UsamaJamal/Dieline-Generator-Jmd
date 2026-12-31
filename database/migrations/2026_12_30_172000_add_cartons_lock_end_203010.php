<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the lock-end carton with a lid (Pacdora 203010) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'cartons-lock-end-203010';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Custom dimensions cartons lock-end dieline 203010',
            'style' => 'lock-end',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'lock-end',
                'length' => 322,
                'width' => 204,
                'depth' => 102,
                'thickness' => 3,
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
