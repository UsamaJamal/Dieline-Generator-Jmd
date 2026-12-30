<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Product::firstOrCreate(['slug' => 'fefco-0217-carrying-handle'], [
            'name' => 'FEFCO 0217 Carrying Handle Box',
            'style' => 'fefco-0217',
            'construction' => 'corrugated',
            'default_params' => ['style' => 'fefco-0217', 'length' => 302, 'width' => 152, 'depth' => 182, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve products and saved designs on rollback.
    }
};
