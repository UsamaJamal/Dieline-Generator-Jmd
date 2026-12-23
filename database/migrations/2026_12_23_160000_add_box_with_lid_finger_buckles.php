<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 160161, manufacture size in E-flute.
        Product::firstOrCreate(['slug' => 'box-with-lid-finger-buckles'], [
            'name' => 'Custom dimensions boxes with lid finger buckles',
            'style' => 'finger-lid-base',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'finger-lid-base',
                'length' => 361,
                'width' => 261,
                'depth' => 52,
                'thickness' => 1.5,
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
