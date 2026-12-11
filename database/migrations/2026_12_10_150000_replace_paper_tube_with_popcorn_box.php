<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/**
 * The "Paper Tube Box" card becomes the Popcorn Box. The rigid-tube style itself stays, so saved
 * tube designs still open.
 */
return new class extends Migration
{
    public function up(): void
    {
        $product = Product::where('slug', 'paper-tube-box')->first();
        if (! $product || Product::where('slug', 'popcorn-box')->exists()) return;

        $product->forceFill([
            'name' => 'Popcorn Box',
            'slug' => 'popcorn-box',
            'style' => 'popcorn',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'popcorn',
                'length' => 64,
                'width' => 64,
                'depth' => 106,
                'thickness' => 0.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'thumbnail' => null,
        ])->save();
    }

    public function down(): void
    {
        $product = Product::where('slug', 'popcorn-box')->first();
        if (! $product) return;

        $product->forceFill([
            'name' => 'Paper Tube Box',
            'slug' => 'paper-tube-box',
            'style' => 'rigid-tube',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-tube',
                'length' => 80,
                'width' => 80,
                'depth' => 150,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 1.5, 'turnIn' => 10, 'lidDepth' => 40, 'lidClearance' => 0.5],
            ],
        ])->save();
    }
};
