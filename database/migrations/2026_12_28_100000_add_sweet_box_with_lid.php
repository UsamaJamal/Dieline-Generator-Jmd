<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 16101202, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'sweet-box-with-lid'], [
            'name' => 'Sweet box with lid',
            'style' => 'sweet-lid-base',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'sweet-lid-base',
                'length' => 300,
                'width' => 200,
                'depth' => 50,
                'thickness' => 0.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve existing catalogue entries and saved designs.
    }
};
