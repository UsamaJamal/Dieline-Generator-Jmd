<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 110430 "Tuck end bottle box": folding, manufacture
        // dimensions 89 x 89 x 237 mm, 350g white paperboard t 0.5 mm.
        Product::firstOrCreate(['slug' => 'tuck-end-bottle-box'], [
            'name' => 'Tuck end bottle box',
            'style' => 'tuck-auto-lock-bottom',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'tuck-auto-lock-bottom', 'construction' => 'folding', 'unit' => 'mm',
                'length' => 89, 'width' => 89, 'depth' => 237, 'thickness' => 0.5,
                'tuckBottle110430' => true,
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'tuck-end-bottle-box')->update(['active' => false]);
    }
};
