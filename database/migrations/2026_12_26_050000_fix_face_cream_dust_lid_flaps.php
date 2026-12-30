<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 10001018: dustLidTop/dustLidFoot were swapped. The DXF dust flap's
        // lid-end foot is 3.5 mm up and its free edge 4.5 mm in, not the other way round.
        // The restore migration above now carries the same values for fresh installs;
        // this one repairs catalogues that already ran it with the swapped pair.
        $product = Product::where('slug', 'face-cream-open-tuck-end-box')->first();
        if (! $product) {
            return;
        }
        $params = $product->default_params;
        $params['options']['bottom'] = 'tuck';
        $params['options']['faceCreamOpenTuck'] = true;
        $params['flapSizes'] = array_merge($params['flapSizes'] ?? [], [
            'dustLidTop' => 4.5,
            'dustLidFoot' => 3.5,
            'dustLidGap' => 3.5,
            'dustRelief' => 0.65,
            'dustOffset' => 0.5,
            // Bleed stays 3 mm from the DXF; Pacdora Details shows 5 mm.
            'bleed' => 3,
        ]);
        $product->default_params = $params;
        $product->save();
    }

    public function down(): void
    {
        // Preserve the product and any existing designs using it.
    }
};
