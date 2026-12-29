<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36101111 "Cosmetics box with lid": rigid greyboard + wrap,
        // manufacture dimensions 180 x 150 x 40 mm, custom thickness 2 mm (0.5-3).
        // turnIn is the cover wrap turn-in (29.6 mm) and lidDepth the first
        // cover-board panel (42.5 mm), as measured from the Pacdora .ai export.
        Product::firstOrCreate(['slug' => 'cosmetics-box-with-lid'], [
            'name' => 'Cosmetics box with lid',
            'style' => 'rigid-lid-base',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-lid-base', 'construction' => 'rigid', 'unit' => 'mm',
                'length' => 180, 'width' => 150, 'depth' => 40, 'thickness' => 2,
                'rigidCoreProfile' => 36101111,
                'rigid' => ['boardThickness' => 2, 'turnIn' => 29.6, 'lidDepth' => 42.5],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'cosmetics-box-with-lid')->update(['active' => false]);
    }
};
