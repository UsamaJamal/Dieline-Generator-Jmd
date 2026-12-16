<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Double Door Rigid Gift Box to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'double-door-rigid-gift-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Double Door Rigid Gift Box',
            'slug' => self::SLUG,
            'style' => 'rigid-double-door',
            'construction' => 'rigid',
            // Inside size (Pacdora 362081: 4.8425 × 4.0551 × 1.6339 in with its boards).
            'default_params' => [
                'style' => 'rigid-double-door',
                'length' => 120,
                'width' => 100,
                'depth' => 40,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 1.5, 'turnIn' => 15, 'lidClearance' => 1.4],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', self::SLUG)->delete();
    }
};
