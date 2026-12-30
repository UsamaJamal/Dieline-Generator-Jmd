<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 361011 (book box / flip top magnetic), rigid, no material menu,
        // board thickness 0.5-4 mm, default 2 mm. Pacdora default Manufacture
        // 184 x 104 x 42.15 mm (inner 180 x 100 x 40, outer 190.3 x 109.3 x 47.6).
        // Stored inside size 180 x 100 x 40.15 keeps the existing rigid generator
        // formula (manufacture = inside + 2 x board, depth + board), so the editor
        // displays the Pacdora Manufacture size. updateOrCreate (not firstOrCreate)
        // so an existing row seeded at the old 220 x 160 x 70 size is corrected;
        // ProductSeeder does the same on re-seed if this migration already ran.
        Product::updateOrCreate(['slug' => 'flip-top-magnetic-gift-box'], [
            'name' => 'Flip Top Magnetic Box',
            'style' => 'rigid-magnetic',
            'construction' => 'rigid',
            'default_params' => [
                'style' => 'rigid-magnetic',
                'length' => 180,
                'width' => 100,
                'depth' => 40.15,
                'thickness' => 2.0,
                'unit' => 'mm',
                'construction' => 'rigid',
                'rigid' => ['boardThickness' => 2.0, 'turnIn' => 18, 'magnet' => true],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        // Preserve products and saved designs on rollback.
    }
};
