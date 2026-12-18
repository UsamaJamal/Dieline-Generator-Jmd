<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'tray-boxes-handle'], [
            'name' => 'Custom Dimensions Tray Boxes Handle', 'style' => 'tray-handles', 'construction' => 'folding',
            'default_params' => ['style' => 'tray-handles', 'length' => 91, 'width' => 61, 'depth' => 41, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'], 'active' => true,
        ]);
    }
    public function down(): void { Product::where('slug', 'tray-boxes-handle')->delete(); }
};
