<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // updateOrCreate: the slug may already exist with pre-128020 defaults.
        Product::updateOrCreate(['slug' => 'drawer-gift-box'], [
            'name' => 'Drawer Gift Box',
            'style' => 'drawer',
            'construction' => 'folding',
            'default_params' => ['style' => 'drawer', 'length' => 341.6, 'width' => 241.6, 'depth' => 61, 'thickness' => 0.5, 'unit' => 'mm', 'construction' => 'folding', 'drawer128020' => true],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve products and saved designs on rollback.
    }
};
