<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora models assigned to Farukh: 128060, 310370, 36201103.
        // Square drawer uses a model-suffixed slug because square-drawer-gift-box is 36201101
        // and its sleeve wrap is 2 mm shorter than the 36201103 DXF.
        $rows = [
            ['Sleeve food box', 'sleeve-food-box', 'gift-sleeve', 'folding',
                ['style' => 'gift-sleeve', 'length' => 201.6, 'width' => 100.6, 'depth' => 50.6, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding', 'options' => ['sleeveFoodBox' => true]], ['gift', 'food']],
            ['Custom dimensions inserts/dividers', 'custom-dimensions-inserts-dividers-310370', 'inserts-dividers', 'folding',
                ['style' => 'inserts-dividers', 'length' => 200.6, 'width' => 200.6, 'depth' => 40.6, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'folding', 'options' => ['inserts310370' => true]], ['gift']],
            ['Square drawer gift box', 'square-drawer-gift-box-36201103', 'rigid-drawer', 'rigid',
                ['style' => 'rigid-drawer', 'length' => 210, 'width' => 210, 'depth' => 60, 'thickness' => 2, 'unit' => 'mm', 'construction' => 'rigid', 'options' => ['squareDrawer36201103' => true], 'rigid' => ['boardThickness' => 2, 'turnIn' => 16, 'lidClearance' => 1.5, 'ribbonPull' => true]], ['gift']],
        ];
        foreach ($rows as [$name, $slug, $style, $construction, $params, $categories]) {
            Product::firstOrCreate(
                ['slug' => $slug],
                ['name' => $name, 'style' => $style, 'construction' => $construction, 'default_params' => $params, 'categories' => $categories, 'active' => true],
            );
        }
    }

    public function down(): void
    {
        // Preserve the products and any existing designs using them.
    }
};
