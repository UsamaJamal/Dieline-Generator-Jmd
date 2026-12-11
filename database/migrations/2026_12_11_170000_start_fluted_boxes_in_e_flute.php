<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Boxes whose dieline is drawn for E-flute (1.5 mm) start in it, not in 0.5 mm paperboard. */
return new class extends Migration
{
    private const SLUGS = ['carry-handle-box', 'box-insert', 'four-corner-tray', 'tuck-top-tray'];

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
        foreach (Product::whereIn('slug', self::SLUGS)->get() as $product) {
            $params = $product->default_params ?? [];
            if (($params['unit'] ?? 'mm') !== 'mm' || (float) ($params['thickness'] ?? 0) !== $from) {
                continue;
            }

            $params['thickness'] = $to;
            $product->forceFill(['default_params' => $params])->save();
        }
    }
};
