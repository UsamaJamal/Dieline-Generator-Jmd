<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Product::firstOrCreate(['slug' => 'fefco-0300-full-telescope'], [
            'name' => 'FEFCO 0300 Full Telescope Side Slotted Box',
            'style' => 'fefco-0300',
            'construction' => 'corrugated',
            'default_params' => ['style' => 'fefco-0300', 'length' => 302, 'width' => 204, 'depth' => 61, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve products and saved designs on rollback.
    }
};
