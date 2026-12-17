<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'house-gift-box'], [
            'name' => 'House Gift Box', 'style' => 'house-gift', 'construction' => 'folding',
            'default_params' => ['style' => 'house-gift', 'length' => 140, 'width' => 125, 'depth' => 105, 'thickness' => .5, 'unit' => 'mm', 'construction' => 'folding'], 'active' => true,
        ]);
        Product::updateOrCreate(['slug' => 'square-double-opening-perfume-box'], [
            'name' => 'Square Double opening perfume box', 'style' => 'rigid-lid-base', 'construction' => 'rigid',
            'default_params' => ['style' => 'rigid-lid-base', 'length' => 230, 'width' => 220, 'depth' => 60, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'rigid' => ['boardThickness' => 2, 'turnIn' => 20, 'lidClearance' => 1.9, 'reference' => 'square-double-opening-perfume']], 'active' => true,
        ]);
    }
    public function down(): void { Product::whereIn('slug', ['house-gift-box', 'square-double-opening-perfume-box'])->delete(); }
};
