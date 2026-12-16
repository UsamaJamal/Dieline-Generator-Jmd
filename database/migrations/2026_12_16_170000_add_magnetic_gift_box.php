<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Magnetic Gift Box to the box library (under Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'magnetic-gift-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Magnetic Gift Box',
            'slug' => self::SLUG,
            'style' => 'rigid-magnetic-gift',
            'construction' => 'rigid',
            // Inside size (Pacdora 36101102: 11.8898 × 8.4646 × 2.9921 in with its boards).
            'default_params' => [
                'style' => 'rigid-magnetic-gift',
                'length' => 298,
                'width' => 211,
                'depth' => 74,
                'thickness' => 2,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 30, 'lidClearance' => 1.5, 'magnet' => true],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', self::SLUG)->delete();
    }
};
