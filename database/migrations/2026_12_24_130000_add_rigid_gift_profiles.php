<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $this->add('surprise-gift-box', 'Surprise Gift Box', 'rigid-lid-base', 360012, 100, 100, 110);
        $this->add('custom-dimensions-luxury-box-gifts-box', 'Custom Dimensions Luxury Box Gifts Box', 'rigid-magnetic', 360150, 120, 110, 110);
    }

    private function add(string $slug, string $name, string $style, int $model, float $length, float $width, float $depth): void
    {
        Product::firstOrCreate(['slug' => $slug], [
            'name' => $name,
            'style' => $style,
            'construction' => 'rigid',
            'default_params' => [
                'style' => $style, 'construction' => 'rigid', 'unit' => 'mm',
                'length' => $length, 'width' => $width, 'depth' => $depth, 'thickness' => 2,
                'rigidCoreProfile' => $model,
                'rigid' => ['boardThickness' => 2, 'turnIn' => 15, 'lidDepth' => 22],
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::whereIn('slug', ['surprise-gift-box', 'custom-dimensions-luxury-box-gifts-box'])->update(['active' => false]);
    }
};
