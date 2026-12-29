<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 158230 "Flip-top lock box": folding, manufacture
        // dimensions 50.6 x 11.1 x 91.6 mm, 350g white t0.5, overall 173x174.62.
        Product::firstOrCreate(['slug' => 'flip-top-lock-box'], [
            'name' => 'Flip-top lock box',
            'style' => 'flip-top',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'flip-top', 'construction' => 'folding', 'unit' => 'mm',
                'length' => 50.6, 'width' => 11.1, 'depth' => 91.6, 'thickness' => 0.5,
                'flipTop158230' => true,
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'flip-top-lock-box')->update(['active' => false]);
    }
};
