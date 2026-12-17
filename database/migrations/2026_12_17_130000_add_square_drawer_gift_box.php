<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'square-drawer-gift-box'], [
            'name' => 'Square Drawer Gift Box',
            'style' => 'rigid-drawer',
            'construction' => 'rigid',
            'default_params' => ['style' => 'rigid-drawer', 'length' => 210, 'width' => 210, 'depth' => 60, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 16, 'lidClearance' => 1.5, 'ribbonPull' => true]],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'square-drawer-gift-box')->delete();
    }
};
