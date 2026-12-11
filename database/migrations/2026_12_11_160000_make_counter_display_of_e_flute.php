<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** The counter display is made of E-flute (1.5 mm), as Pacdora's, not of 0.5 mm paperboard. */
return new class extends Migration
{
    public function up(): void
    {
        $this->changeThickness(0.5, 1.5);
    }

    public function down(): void
    {
        $this->changeThickness(1.5, 0.5);
    }

    /** Leaves a thickness an admin has set alone. */
    private function changeThickness(float $from, float $to): void
    {
        $product = Product::where('slug', 'display-box')->first();
        $params = $product?->default_params ?? [];
        if (! $product || ($params['unit'] ?? 'mm') !== 'mm' || (float) ($params['thickness'] ?? 0) !== $from) {
            return;
        }

        $params['thickness'] = $to;
        $product->forceFill(['default_params' => $params])->save();
    }
};
