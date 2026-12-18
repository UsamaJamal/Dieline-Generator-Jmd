<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'barbie-gift-box'], [
            'name' => 'Barbie gift box', 'style' => 'barbie-gift', 'construction' => 'folding',
            'default_params' => ['style' => 'barbie-gift', 'length' => 120, 'width' => 60, 'depth' => 180, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'], 'active' => true,
        ]);
    }
    public function down(): void { Product::where('slug', 'barbie-gift-box')->delete(); }
};
