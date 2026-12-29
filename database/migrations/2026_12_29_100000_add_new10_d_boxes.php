<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 360120 and 128091, from their 2026-12-28 DXFs.
        // Keep existing admin edits.
        Product::firstOrCreate(['slug' => 'shoulder-neck-box-360120'], [
            'name' => 'Shoulder Neck Box',
            'style' => 'rigid-shoulder',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-shoulder',
                'length' => 304.3,
                'width' => 204.3,
                'depth' => 102.15,
                'thickness' => 2,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 30],
            ],
            'active' => true,
        ]);
        Product::firstOrCreate(['slug' => 'gift-tray-drawer-box-128091'], [
            'name' => 'Gift Tray Drawer Box',
            'style' => 'gift-drawer-insert',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'gift-drawer-insert',
                'length' => 120,
                'width' => 60,
                'depth' => 160,
                'thickness' => 0.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // The products may predate this migration or be used by saved designs.
    }
};
