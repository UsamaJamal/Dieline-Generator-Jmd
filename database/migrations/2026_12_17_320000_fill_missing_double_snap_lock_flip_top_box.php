<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Fill a missing Gift catalogue row on existing installations, without changing admin edits. */
return new class extends Migration
{
    public function up(): void
    {
        Product::firstOrCreate(['slug' => 'double-snap-lock-auto-bottom-flip-top-box'], [
            'name' => 'Double Snap Lock Auto Bottom Flip Top Box',
            'style' => 'double-snap-lock',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'double-snap-lock',
                'length' => 306,
                'width' => 201,
                'depth' => 61,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // A seeded or admin-created row with this slug may predate this migration.
        // Never delete a catalogue product here: it may already have related work.
    }
};
