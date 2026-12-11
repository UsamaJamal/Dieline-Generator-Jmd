<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/**
 * "Regular Slotted Carton (0201)" was the Shipping Box a second time (same style, size and board),
 * so choosing it always showed the Shipping Box as chosen. The 'rsc' style itself stays.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Product::where('slug', 'shipping-box')->exists()) return;

        Product::where('slug', 'rsc')->where('style', 'rsc')->delete();
    }

    public function down(): void
    {
        Product::firstOrCreate(['slug' => 'rsc'], [
            'name' => 'Regular Slotted Carton (0201)',
            'style' => 'rsc',
            'construction' => 'corrugated',
            'default_params' => [
                'style' => 'rsc',
                'length' => 300,
                'width' => 200,
                'depth' => 150,
                'thickness' => 3,
                'unit' => 'mm',
                'construction' => 'corrugated',
            ],
            'active' => true,
        ]);
    }
};
