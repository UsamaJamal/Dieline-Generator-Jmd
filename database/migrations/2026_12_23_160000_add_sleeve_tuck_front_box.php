<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 150120, Manufacture dimensions 300 x 200 x 60 mm on 350g
        // white paperboard (public page, 2026-12-23). Keep existing admin edits.
        Product::firstOrCreate(['slug' => 'sleeve-tuck-front'], [
            'name' => 'Sleeve Box (Tuck Front)',
            'style' => 'sleeve-tuck-front',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'sleeve-tuck-front',
                'length' => 300,
                'width' => 200,
                'depth' => 60,
                'thickness' => 0.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // The product may predate this migration or be used by saved designs.
    }
};
