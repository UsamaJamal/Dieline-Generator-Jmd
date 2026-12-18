<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Luxury Box with Lid (Pacdora 366010) to the box library, under Gift. */
return new class extends Migration
{
    private const SLUG = 'luxury-box-with-lid';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Luxury Box with Lid',
            'slug' => self::SLUG,
            'style' => 'rigid-lid-base',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-lid-base',
                'length' => 180,
                'width' => 100,
                'depth' => 40,
                'thickness' => 2,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 15, 'lidClearance' => 1.4],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', self::SLUG)->delete();
    }
};
