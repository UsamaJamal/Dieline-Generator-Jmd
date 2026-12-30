<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 151030 flip top tuck front mailer: Manufacture 309x204.5x102, E-flute t1.5 default, design 620x753.5, cut 5148.3, crease 5134.61 (capture 2026-12-29). Generator geometry not yet matched; registration only.
        Product::updateOrCreate(['slug' => 'flip-top-tuck-front-mailer-151030'], [
            'name' => 'Flip Top Tuck Front Mailer (Pacdora 151030)',
            'style' => 'mailer',
            'construction' => 'corrugated',
            'default_params' => [
                'style' => 'mailer',
                'length' => 309,
                'width' => 204.5,
                'depth' => 102,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'corrugated',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'flip-top-tuck-front-mailer-151030')->update(['active' => false]);
    }
};
