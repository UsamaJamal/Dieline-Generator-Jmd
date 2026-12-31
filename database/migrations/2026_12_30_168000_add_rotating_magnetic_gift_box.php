<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Rotating Gift Box (Pacdora 184130) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'rotating-magnetic-gift-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'Rotating magnetic gift box dieline',
            'style' => 'rotating-gift',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'rotating-gift',
                'length' => 100.6,
                'width' => 60.6,
                'depth' => 21.1,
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
