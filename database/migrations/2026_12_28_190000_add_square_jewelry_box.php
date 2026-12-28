<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36018006, DXF at 55 x 55 x 27 mm Manufacture on 1 mm
        // rigid board: two identical halves over a V-slot interior frame.
        // Keep existing admin edits.
        Product::firstOrCreate(['slug' => 'square-jewelry-box'], [
            'name' => 'Square Jewelry Box',
            'style' => 'rigid-vslot-frame',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-vslot-frame',
                'length' => 55,
                'width' => 55,
                'depth' => 27,
                'thickness' => 1,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 1, 'turnIn' => 15],
                'flapSizes' => ['standard' => true],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // The product may predate this migration or be used by saved designs.
    }
};
