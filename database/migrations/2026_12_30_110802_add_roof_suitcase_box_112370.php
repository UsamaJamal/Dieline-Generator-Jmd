<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 112370 roof suitcase: Manufacture 302x122x203.5, E-flute t1.5 default, design 892x413.5, cut 3794.18, crease 4574.83 (capture 2026-12-29). Generator geometry not yet matched; registration only.
        Product::updateOrCreate(['slug' => 'roof-suitcase-box-112370'], [
            'name' => 'Roof Suitcase Box (Pacdora 112370)',
            'style' => 'tuck-roof-type',
            'construction' => 'corrugated',
            'default_params' => [
                'style' => 'tuck-roof-type',
                'length' => 302,
                'width' => 122,
                'depth' => 203.5,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'corrugated',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'roof-suitcase-box-112370')->update(['active' => false]);
    }
};
