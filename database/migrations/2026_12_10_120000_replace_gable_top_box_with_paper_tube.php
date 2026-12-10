<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/**
 * The "Gable Top Box" card showed nearly the same box as "Gable Box with Window": it becomes the
 * Paper Tube Box, a style nothing else covered. The gable style itself stays, so saved gable
 * designs still open.
 */
return new class extends Migration
{
    public function up(): void
    {
        $product = Product::where('slug', 'gable')->first();
        if (! $product || Product::where('slug', 'paper-tube-box')->exists()) return;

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
            'thumbnail' => null,
        ])->save();
    }

    public function down(): void
    {
        $product = Product::where('slug', 'paper-tube-box')->first();
        if (! $product) return;

        $product->forceFill([
            'name' => 'Gable Top Box',
            'slug' => 'gable',
            'style' => 'gable',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'gable',
                'length' => 120,
                'width' => 80,
                'depth' => 150,
                'thickness' => 0.4,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
        ])->save();
    }
};
