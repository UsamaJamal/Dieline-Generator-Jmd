<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();
        $params = [
            'style' => 'reverse-tuck',
            'length' => 80,
            'width' => 60,
            'depth' => 155,
            'thickness' => 0.4,
            'unit' => 'mm',
            'construction' => 'folding',
            'options' => ['bottom' => 'snap-lock', 'buttonholeFaceCream' => true],
            'flapSizes' => ['glue' => 16, 'glueAngle' => 15, 'tuck' => 13, 'lock' => 8, 'tuckRadius' => 7, 'tuckAngle' => 0, 'tuckGap' => 0.5, 'lockOffset' => 0.75, 'lockNotch' => 0.5, 'lockRadius' => 0.5, 'dust' => 37, 'dustRadius' => 11, 'dustAngle' => 13, 'dustGap' => 0.3, 'dustFoot' => 6, 'dustShoulderWidth' => 3, 'dustShoulderHeight' => 3, 'dustLidTop' => 3.5, 'dustLidFoot' => 4.5, 'dustLidGap' => 3.5, 'dustRelief' => 0.65, 'dustOffset' => 0.5, 'bleed' => 3],
        ];
        $product = [
            'name' => 'Buttonhole Face Cream Box',
            'slug' => 'buttonhole-face-cream-box',
            'style' => 'reverse-tuck',
            'construction' => 'folding',
            'default_params' => json_encode($params, JSON_THROW_ON_ERROR),
            'categories' => json_encode(['gift'], JSON_THROW_ON_ERROR),
            'active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ];
        DB::table('products')->updateOrInsert(['slug' => 'buttonhole-face-cream-box'], $product);
    }

    public function down(): void
    {
        DB::table('products')->where('slug', 'buttonhole-face-cream-box')->delete();
    }
};
