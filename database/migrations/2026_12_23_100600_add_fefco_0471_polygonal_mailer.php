<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the FEFCO 0471 flip top polygonal mailer (Pacdora 156000) to the box library without reseeding. */
return new class extends Migration
{
    private const SLUG = 'fefco-0471-polygonal-mailer';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists()) return;

        Product::firstOrCreate(['slug' => self::SLUG], [
            'name' => 'FEFCO 0471 custom dimensions flip top boxes polygonal mailer dieline',
            'style' => 'fefco-0471',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'fefco-0471',
                'length' => 165,
                'width' => 102,
                'depth' => 83.5,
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
