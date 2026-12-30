<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'double-door-open-gift-boxes-dieline'], [
            'name' => 'Double Door Open Gift Box',
            'style' => 'rigid-double-door-open',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-double-door-open',
                'construction' => 'rigid',
                'length' => 200,
                'width' => 200,
                'depth' => 50,
                'thickness' => 2,
                'unit' => 'mm',
                'rigidCoreProfile' => 362030,
                'rigidSizeMode' => 'manufacture',
                'rigid' => ['boardThickness' => 2, 'turnIn' => 15],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'double-door-open-gift-boxes-dieline')->update(['active' => false]);
    }
};
