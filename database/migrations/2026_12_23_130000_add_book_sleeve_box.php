<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 128021, manufacture size on 350 g white paperboard.
        Product::firstOrCreate(['slug' => 'book-sleeve-box'], [
            'name' => 'Book sleeve box',
            'style' => 'book-sleeve',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'book-sleeve',
                'length' => 241.6,
                'width' => 341.6,
                'depth' => 61,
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
