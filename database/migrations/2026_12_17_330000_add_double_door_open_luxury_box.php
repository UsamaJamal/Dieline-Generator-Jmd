<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the edge-wrap 362080 variant without changing the full-lining double door box. */
return new class extends Migration
{
    public function up(): void
    {
        Product::firstOrCreate(['slug' => 'double-door-open-luxury-box'], [
            'name' => 'Double Door Open Luxury Box',
            'style' => 'rigid-double-door-open',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-double-door-open', 'length' => 120, 'width' => 100, 'depth' => 40,
                'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'rigid',
                'rigid' => ['boardThickness' => 1.5, 'turnIn' => 15, 'lidClearance' => 1.4],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Do not remove an existing catalogue record that may already have associated designs.
    }
};
