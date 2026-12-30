<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    // Pacdora 102052 was inserted with the same slug as 102051
    // ("hanging-flip-top-window-box"). This migration gives 102052
    // its own unique slug so both products can coexist independently.
    // Do NOT touch 102051's slug (hanging-flip-top-window-box).

    private const OLD_SLUG = 'hanging-flip-top-window-box';
    private const NEW_SLUG = 'hanging-flip-top-window-box-102052';

    public function up(): void
    {
        // If a row already exists with the duplicate slug AND it has the
        // hanging102052 flag in its default_params, re-slug it.
        $product = Product::where('slug', self::OLD_SLUG)
            ->whereJsonContains('default_params->hanging102052', true)
            ->first();

        if ($product) {
            $product->slug = self::NEW_SLUG;
            $product->save();
            return;
        }

        // If the 102052 row was never created (because 102051 won the
        // firstOrCreate race), create it now with the correct slug.
        Product::firstOrCreate(['slug' => self::NEW_SLUG], [
            'name'           => 'Hanging flip-top window box (102052)',
            'style'          => 'flip-top',
            'construction'   => 'folding',
            'default_params' => [
                'style'        => 'flip-top',
                'construction' => 'folding',
                'unit'         => 'mm',
                'length'       => 180,
                'width'        => 50,
                'depth'        => 120,
                'thickness'    => 0.5,
                'hanging102052' => true,
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Revert the rename (puts it back to conflicting, but that is the
        // pre-fix state — only used in test rollbacks).
        $product = Product::where('slug', self::NEW_SLUG)->first();
        if ($product) {
            $product->slug = self::OLD_SLUG;
            $product->save();
        }
    }
};
