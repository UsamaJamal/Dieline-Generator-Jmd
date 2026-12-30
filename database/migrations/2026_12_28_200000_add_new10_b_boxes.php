<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // New10-B (2026-12-28), from their Pacdora DXFs at the defaults.
        // Keep existing admin edits.
        Product::firstOrCreate(['slug' => 'drawer-gift-box-36201104'], [
            'name' => 'Drawer Gift Box',
            'style' => 'rigid-drawer',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-drawer', 'length' => 240, 'width' => 166, 'depth' => 80,
                'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'lidClearance' => 1.5],
            ],
            'active' => true,
        ]);
        Product::firstOrCreate(['slug' => 'jewelry-luxury-gift-box-36018003'], [
            'name' => 'Jewelry Luxury Gift Box',
            'style' => 'rigid-vslot-frame',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-vslot-frame', 'length' => 100, 'width' => 100, 'depth' => 30,
                'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 15],
            ],
            'active' => true,
        ]);
        Product::firstOrCreate(['slug' => 'flip-top-square-magnetic-box'], [
            'name' => 'Flip Top Square Magnetic Box',
            'style' => 'rigid-flip-magnetic',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-flip-magnetic', 'length' => 200, 'width' => 200, 'depth' => 100,
                'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 30.3, 'lidDepth' => 102.5, 'lidClearance' => 1.5, 'magnet' => true],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // The products may predate this migration or be used by saved designs.
    }
};
