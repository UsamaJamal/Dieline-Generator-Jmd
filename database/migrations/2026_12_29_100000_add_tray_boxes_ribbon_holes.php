<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 120260, manufacture size in N flute.
        Product::firstOrCreate(['slug' => 'custom-dimensions-tray-boxes-ribbon-holes'], [
            'name' => 'Custom dimensions tray boxes ribbon holes',
            'style' => 'ribbon-tray',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'ribbon-tray',
                'length' => 121,
                'width' => 123,
                'depth' => 83,
                'thickness' => 1,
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
