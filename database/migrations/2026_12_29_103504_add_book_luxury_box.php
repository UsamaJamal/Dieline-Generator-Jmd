<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 360091 "Book luxury box": rigid, manufacture
        // dimensions 208.6 x 158.6 x 44.3 mm, rigid t2 (0.5-4), 12 pieces.
        Product::firstOrCreate(['slug' => 'book-luxury-box'], [
            'name' => 'Book luxury box',
            'style' => 'rigid-book',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-book', 'construction' => 'rigid', 'unit' => 'mm',
                'length' => 208.6, 'width' => 158.6, 'depth' => 44.3, 'thickness' => 2,
                'bookLuxury360091' => true,
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'book-luxury-box')->update(['active' => false]);
    }
};
