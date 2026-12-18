<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'custom-dimensions-flip-top-flip-covers'], [
            'name' => 'Custom Dimensions Flip Top Boxes Flip Covers Dieline',
            'style' => 'flip-cover-151070',
            'construction' => 'corrugated',
            'default_params' => ['style' => 'flip-cover-151070', 'length' => 300, 'width' => 205, 'depth' => 50, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'custom-dimensions-flip-top-flip-covers')->delete();
    }
};
