<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/**
 * The hexagon and octagon boxes are now sized like Pacdora's regular polygons: length is the
 * side, with no width. The seeded sizes become sides that give about the same box: the octagon's
 * 100 × 100 (across the flats) a 42 mm side, the hexagon's 116 × 100 a 58 mm side.
 */
return new class extends Migration
{
    private const SIZES = [
        // slug => [old length, old width, new side]
        'octagon-box' => [100, 100, 42],
        'hexagon-box' => [116, 100, 58],
    ];

    public function up(): void
    {
        foreach (self::SIZES as $slug => [$length, $width, $side]) {
            $this->resize($slug, [$length, $width], [$side, $side]);
        }
    }

    public function down(): void
    {
        foreach (self::SIZES as $slug => [$length, $width, $side]) {
            $this->resize($slug, [$side, $side], [$length, $width]);
        }
    }

    private function resize(string $slug, array $from, array $to): void
    {
        $product = Product::where('slug', $slug)->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        // Only the seeded size: an admin's own size stays.
        if (($params['length'] ?? null) != $from[0] || ($params['width'] ?? null) != $from[1]) return;

        [$params['length'], $params['width']] = $to;
        $product->forceFill(['default_params' => $params])->save();
    }
};
