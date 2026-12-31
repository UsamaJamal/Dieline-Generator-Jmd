<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Easy lock-top tuck end ampoule box (Pacdora 10201801) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'easy-lock-top-tuck-end-ampoule-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Easy lock-top tuck end ampoule box dieline',
            'style' => 'ampoule-lock-top',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'ampoule-lock-top',
                'length' => 50,
                'width' => 50,
                'depth' => 70,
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
