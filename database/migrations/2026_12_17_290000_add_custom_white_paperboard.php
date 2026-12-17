<?php

use App\Models\Material;
use Illuminate\Database\Migrations\Migration;

/** Adds "Custom white paperboard", which Pacdora offers for every box, beside the custom kraft, art and corrugated boards. */
return new class extends Migration
{
    public function up(): void
    {
        // An empty table is filled by LibrarySeeder, which has it.
        if (! Material::exists()) return;

        Material::firstOrCreate(['slug' => 'white-custom'], [
            'name' => 'Custom white paperboard',
            'category' => 'board',
            'active' => true,
            'properties' => [
                'group' => 'White Paperboard',
                'customizable' => true,
                'sortOrder' => 55,
                'outside' => '#f8fafc',
                'inside' => '#eef1f4',
                'roughness' => 0.75,
                'bumpScale' => 0,
                'constructions' => ['folding', 'tray', 'paper'],
            ],
        ]);
    }

    public function down(): void
    {
        Material::where('slug', 'white-custom')->delete();
    }
};
