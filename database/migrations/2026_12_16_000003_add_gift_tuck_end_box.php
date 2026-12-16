<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Product::firstOrCreate(
            ['slug' => 'gift-tuck-end-box'],
            [
                'name' => 'Tuck End Box',
                'style' => 'straight-tuck',
                'construction' => 'folding',
                'default_params' => [
                    'style' => 'straight-tuck',
                    'length' => 120,
                    'width' => 60,
                    'depth' => 160,
                    'thickness' => 0.4,
                    'unit' => 'mm',
                    'construction' => 'folding',
                    'options' => ['giftTuckEnd' => true],
                    'flapSizes' => ['standard' => true, 'glue' => 15.5, 'tuck' => 14.5],
                ],
                'active' => true,
            ],
        );
    }

    public function down(): void
    {
        Product::where('slug', 'gift-tuck-end-box')->delete();
    }
};
