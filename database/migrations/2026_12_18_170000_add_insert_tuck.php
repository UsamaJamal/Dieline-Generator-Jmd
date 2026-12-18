<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the tuck end folding insert (Pacdora 310190) to the box library (under Trays & Inserts). */
return new class extends Migration
{
    private const SLUG = 'custom-dimensions-tuck-end-folding-inserts';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Custom Dimensions Tuck End Folding Inserts',
            'slug' => self::SLUG,
            'style' => 'insert-tuck',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'insert-tuck',
                'length' => 302,
                'width' => 202,
                'depth' => 52,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', self::SLUG)->delete();
    }
};
