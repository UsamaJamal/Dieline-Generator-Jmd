<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the gusseted polygonal tube box with integrated lid (Pacdora 181230) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'gusseted-polygonal-tube-box-with-integrated-lid';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Gusseted polygonal tube box with integrated lid dieline',
            'style' => 'gusseted-polygon-tube',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'gusseted-polygon-tube',
                'length' => 60,
                'width' => 60,
                'depth' => 200,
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
