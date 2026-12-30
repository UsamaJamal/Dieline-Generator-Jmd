<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/**
 * FEFCO 0427 Roll End Tray with Locking Cover (Pacdora 150011).
 * The slug and the fefco0427 layout option already existed
 * (2026_12_17_130000_set_fefco0427_layout) but no product row was ever
 * seeded, so the box was absent from the catalogue. Pacdora 150011
 * checked 2026-12-24: E 1.5 design 590 x 576, inner 300 x 200 x 60,
 * outer 316 x 204.5 x 63, flaps N 81 / K 2 / DC 63.5 / M 60.5 / TRH 52;
 * A 5 design 590 x 597, inner 269 x 196 x 56, outer 319 x 211 x 66.
 * Cut/crease panel-by-panel and flap min/max: not checked.
 */
return new class extends Migration
{
    public function up(): void
    {
        // updateOrCreate: the slug may already exist with older defaults.
        Product::updateOrCreate(['slug' => 'fefco-0427-roll-end-tray'], [
            'name' => 'FEFCO 0427 Roll End Tray with Locking Cover',
            'style' => 'mailer',
            'construction' => 'corrugated',
            'default_params' => [
                'style' => 'mailer',
                'length' => 315,
                'width' => 202,
                'depth' => 62,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'corrugated',
                'options' => ['fefco0427' => true],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve products and saved designs on rollback.
    }
};
