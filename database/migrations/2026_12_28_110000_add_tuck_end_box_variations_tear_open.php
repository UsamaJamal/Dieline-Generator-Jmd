<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 114090, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'tuck-end-box-variations-tear-open'], [
            'name' => 'Custom dimensions tuck end box variations tear open',
            'style' => 'tear-open',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'tear-open',
                'length' => 150.6,
                'width' => 100.6,
                'depth' => 20.1,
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
