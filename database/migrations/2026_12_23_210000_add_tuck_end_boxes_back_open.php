<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 103090, manufacture size in E-flute.
        Product::firstOrCreate(['slug' => 'tuck-end-boxes-back-open'], [
            'name' => 'Custom dimensions tuck end boxes back open',
            'style' => 'tuck-back-open',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'tuck-back-open',
                'length' => 204,
                'width' => 139,
                'depth' => 130,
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
