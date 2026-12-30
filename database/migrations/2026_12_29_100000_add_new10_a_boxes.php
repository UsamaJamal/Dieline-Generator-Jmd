<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // New10-A (2026-12-29), from their Pacdora DXFs at the defaults.
        // Keep existing admin edits.
        Product::firstOrCreate(['slug' => 'square-magnetic-gift-box-36012001'], [
            'name' => 'Square Magnetic Gift Box',
            'style' => 'rigid-flip-magnetic',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-flip-magnetic', 'length' => 180, 'width' => 180, 'depth' => 180,
                'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 30, 'lidClearance' => 1.5, 'magnet' => true],
            ],
            'active' => true,
        ]);
        Product::firstOrCreate(['slug' => 'square-magnetic-gift-box-36010101'], [
            'name' => 'Square Magnetic Gift Box',
            'style' => 'rigid-book',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-book', 'length' => 110, 'width' => 110, 'depth' => 50,
                'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 15],
            ],
            'active' => true,
        ]);
        Product::firstOrCreate(['slug' => 'open-square-magnetic-gift-box-36010102'], [
            'name' => 'Open Square Magnetic Gift Box',
            'style' => 'rigid-book',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-book', 'length' => 215, 'width' => 215, 'depth' => 90,
                'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 20],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // The products may predate this migration or be used by saved designs.
    }
};
