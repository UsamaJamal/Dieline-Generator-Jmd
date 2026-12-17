<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'buttonhole-ampoule-box'], [
            'name' => 'Buttonhole Ampoule Box Dieline',
            'style' => 'buttonhole-ampoule',
            'construction' => 'folding',
            'default_params' => ['style' => 'buttonhole-ampoule', 'length' => 44, 'width' => 39, 'depth' => 60, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding'],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'buttonhole-ampoule-box')->delete();
    }
};
