<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 15001002 Sweet Box: manufacture 315 x 202 x 80 mm,
        // E-flute 1.5 mm default (live design 648 x 644 mm, bleed 5).
        // The mailer generator with the sweetBox option already existed;
        // the product row was missing from the catalogue.
        $product = Product::firstOrCreate(['slug' => 'sweet-box'], [
            'name' => 'Sweet Box',
            'style' => 'mailer',
            'construction' => 'corrugated',
            'default_params' => ['style' => 'mailer', 'length' => 315, 'width' => 202, 'depth' => 80, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated', 'options' => ['sweetBox' => true]],
            'active' => true,
        ]);

        $params = is_array($product->default_params) ? $product->default_params : json_decode($product->default_params, true);
        if (is_array($params) && empty($params['options']['sweetBox'])) {
            $params['options']['sweetBox'] = true;
            $product->update(['default_params' => $params]);
        }
    }

    public function down(): void
    {
        // Preserve products and saved designs on rollback.
    }
};
