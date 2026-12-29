<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 112031 "Christmas eve gift box packaging": folding, manufacture
        // dimensions 80 x 80 x 120 mm, 350g white t0.5, overall 335.5x280.
        Product::firstOrCreate(['slug' => 'christmas-eve-gift-box'], [
            'name' => 'Christmas eve gift box packaging',
            'style' => 'flip-top-gift',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'flip-top-gift', 'construction' => 'folding', 'unit' => 'mm',
                'length' => 80, 'width' => 80, 'depth' => 120, 'thickness' => 0.5,
                'christmas112031' => true,
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'christmas-eve-gift-box')->update(['active' => false]);
    }
};
