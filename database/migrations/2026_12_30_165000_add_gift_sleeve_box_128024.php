<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Gift Sleeve Box (Pacdora 128024) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'gift-sleeve-box-128024';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Gift sleeve box dieline',
            'style' => 'gift-sleeve-128024',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'gift-sleeve-128024',
                'length' => 200.6,
                'width' => 110.6,
                'depth' => 50.6,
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
