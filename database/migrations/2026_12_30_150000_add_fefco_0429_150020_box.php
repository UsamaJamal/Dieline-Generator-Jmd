<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds FEFCO 0429 Tray with Hinged Lid (Pacdora 150020, 313 x 202 x 62 mm E-flute) to the box library. */
return new class extends Migration
{
    private const SLUG = 'fefco-0429-tray-hinged-lid';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'FEFCO 0429 Tray with Hinged Lid',
            'slug' => self::SLUG,
            'style' => 'fefco-0429',
            'construction' => 'corrugated',
            'default_params' => [
                'style' => 'fefco-0429',
                'length' => 313,
                'width' => 202,
                'depth' => 62,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'corrugated',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', self::SLUG)->delete();
    }
};
