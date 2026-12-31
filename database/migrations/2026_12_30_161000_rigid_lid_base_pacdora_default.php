<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Rigid Lid & Base default matches Pacdora 366010: 180 x 100 x 40 mm, chipboard 2, turn-in 15, clearance 1.4. */
return new class extends Migration
{
    public function up(): void
    {
        $this->setDefault(180, 100, 40, 15, 1.4);
    }

    public function down(): void
    {
        $this->setDefault(200, 150, 60, 15, 1.5, 30);
    }

    private function setDefault(float $length, float $width, float $depth, float $turnIn, float $clearance, ?float $lidDepth = null): void
    {
        $product = Product::where('slug', 'rigid-lid-base')->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        $params['style'] = 'rigid-lid-base';
        $params['length'] = $length;
        $params['width'] = $width;
        $params['depth'] = $depth;
        $params['thickness'] = 2.0;
        $params['unit'] = 'mm';
        $params['construction'] = 'rigid';
        $params['rigid'] = ['boardThickness' => 2.0, 'turnIn' => $turnIn, 'lidClearance' => $clearance];
        if ($lidDepth !== null) {
            $params['rigid']['lidDepth'] = $lidDepth;
        }

        $product->forceFill(['default_params' => $params])->save();
    }
};
