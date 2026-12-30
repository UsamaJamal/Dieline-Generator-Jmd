<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 10001018. Some existing catalogues still have the original generic preset.
        $product = Product::firstOrNew(['slug' => 'face-cream-open-tuck-end-box'], [
            'name' => 'Face Cream Open Tuck End Box',
            'style' => 'reverse-tuck',
            'construction' => 'folding',
            'default_params' => ['length' => 65, 'width' => 65, 'depth' => 69, 'thickness' => 0.5, 'unit' => 'mm'],
        ]);
        $params = $product->default_params;
        $params['options']['bottom'] = 'tuck';
        $params['options']['faceCreamOpenTuck'] = true;
        $params['flapSizes'] = ['glue' => 16, 'glueAngle' => 15, 'tuck' => 13, 'lock' => 8, 'tuckRadius' => 7, 'tuckAngle' => 0, 'tuckGap' => 0.5, 'lockOffset' => 0.75, 'lockNotch' => 0.5, 'lockRadius' => 0.5, 'dust' => 32, 'dustRadius' => 9, 'dustAngle' => 13, 'dustGap' => 0.3, 'dustFoot' => 6, 'dustShoulderWidth' => 3, 'dustShoulderHeight' => 3, 'dustLidTop' => 4.5, 'dustLidFoot' => 3.5, 'dustLidGap' => 3.5, 'dustRelief' => 0.65, 'dustOffset' => 0.5, 'bleed' => 3];
        $product->default_params = $params;
        $product->categories = array_values(array_unique([...($product->categories ?? []), 'gift']));
        $product->active = true;
        $product->save();
    }

    public function down(): void
    {
        // Preserve the product and any existing designs using it.
    }
};
