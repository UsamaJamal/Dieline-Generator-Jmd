<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 151110, manufacture size in E-flute.
        Product::firstOrCreate(['slug' => 'fefco-0416-one-piece-folder'], [
            'name' => 'FEFCO 0416 one piece folder (OPF) with dust and tuck flaps',
            'style' => 'one-piece-folder',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'one-piece-folder',
                'length' => 155,
                'width' => 155,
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
