<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'fefco-0409-gift'], [
            'name' => 'FEFCO Five panel folder (FPF)', 'style' => 'fefco-0409', 'construction' => 'corrugated',
            'default_params' => ['style' => 'fefco-0409', 'length' => 305, 'width' => 202, 'depth' => 62, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'], 'active' => true,
        ]);
    }
    public function down(): void { Product::where('slug', 'fefco-0409-gift')->delete(); }
};
