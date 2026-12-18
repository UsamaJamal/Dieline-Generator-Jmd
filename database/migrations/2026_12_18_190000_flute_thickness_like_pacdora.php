<?php

use App\Models\Material;
use Illuminate\Database\Migrations\Migration;

/**
 * The thickness a flute starts at, as Pacdora sets it when the flute is picked (2026-12-18): N-flute
 * 1 mm, F-flute 1.2 mm, BE-flute 4 mm. The customer may change it inside the flute's range
 * (FLUTE_RANGE in resources/js/lib/three/boxStock.ts).
 */
return new class extends Migration
{
    private const NEW = ['corrugated-n' => 1, 'corrugated-f' => 1.2, 'corrugated-be' => 4];

    private const OLD = ['corrugated-n' => 0.8, 'corrugated-f' => 0.9, 'corrugated-be' => 4.5];

    public function up(): void
    {
        $this->set(self::NEW);
    }

    public function down(): void
    {
        $this->set(self::OLD);
    }

    /** @param array<string, float|int> $thickness */
    private function set(array $thickness): void
    {
        foreach ($thickness as $slug => $mm) {
            $material = Material::where('slug', $slug)->first();
            if (! $material) {
                continue;
            }
            $material->properties = [...($material->properties ?? []), 'thicknessMm' => $mm];
            $material->save();
        }
    }
};
