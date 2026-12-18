<?php

use App\Models\Material;
use Illuminate\Database\Migrations\Migration;

/** Adds the C, BE and A flutes, which Pacdora offers for the larger boxes with a lid, to the material library. */
return new class extends Migration
{
    /** Slug => [name, thickness (mm, the trade's usual one), place in the list]. */
    private const FLUTES = [
        'corrugated-c' => ['C-flute', 4.0, 171],
        'corrugated-be' => ['BE-flute', 4.5, 172],
        'corrugated-a' => ['A-flute', 5.0, 173],
    ];

    public function up(): void
    {
        // An empty table is filled by LibrarySeeder, which has these.
        if (! Material::exists()) return;

        foreach (self::FLUTES as $slug => [$name, $thickness, $order]) {
            Material::firstOrCreate(['slug' => $slug], [
                'name' => $name,
                'category' => 'board',
                'active' => true,
                'properties' => [
                    'group' => 'Corrugated Board',
                    'thicknessMm' => $thickness,
                    'sortOrder' => $order,
                    'outside' => '#c8a27a',
                    'inside' => '#b98f63',
                    'roughness' => 0.92,
                    'bumpScale' => 0.2,
                    'constructions' => ['tray'],
                ],
            ]);
        }
    }

    public function down(): void
    {
        Material::whereIn('slug', array_keys(self::FLUTES))->delete();
    }
};
