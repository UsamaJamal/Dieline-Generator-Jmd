<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Product::where('slug', 'gable-box')->update([
            'name' => 'Gable Box with Window',
            'default_params' => [
                'style' => 'gable',
                'length' => 300,
                'width' => 150,
                'depth' => 180,
                'thickness' => 0.4,
                'unit' => 'mm',
                'construction' => 'folding',
                'options' => [
                    'bottom' => 'snap-lock',
                    'window' => true,
                ],
            ],
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'gable-box')->update([
            'name' => 'Gable Box',
            'default_params' => [
                'style' => 'gable',
                'length' => 120,
                'width' => 80,
                'depth' => 120,
                'thickness' => 0.4,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
        ]);
    }
};
