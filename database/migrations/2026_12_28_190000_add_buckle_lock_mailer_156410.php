<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        Product::updateOrCreate(['slug' => 'buckle-lock-mailer-156410'], [
            'name' => 'Custom Dimensions Flip Top Boxes Interlocking Buckles Dieline',
            'style' => 'buckle-lock-mailer',
            'construction' => 'corrugated',
            // Pacdora 156410, E-flute (DXF 2026-12-28: 150 × 132 × 82 mm Manufacture, overall 495 × 539).
            'default_params' => ['style' => 'buckle-lock-mailer', 'length' => 150, 'width' => 132, 'depth' => 82, 'thickness' => 1.5, 'unit' => 'mm', 'construction' => 'corrugated'],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', 'buckle-lock-mailer-156410')->delete();
    }
};
