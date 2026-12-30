<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    // Pacdora 102052 was inserted with the same slug as 102051
    // ("hanging-flip-top-window-box"). This migration gives 102052
    // its own unique slug so both products can coexist independently.
    // Do NOT touch 102051's slug (hanging-flip-top-window-box).

    private const OLD_SLUG = 'hanging-flip-top-window-box';
    private const NEW_SLUG = 'hanging-flip-top-window-box-102052';

    public function up(): void
    {
        \Illuminate\Support\Facades\DB::transaction(function () {
            $legacy = Product::where('slug', self::OLD_SLUG)->lockForUpdate()->first();
            $current = Product::where('slug', self::NEW_SLUG)->lockForUpdate()->first();

            if ($current && ! ($current->default_params['hanging102052'] ?? false)) {
                throw new RuntimeException('The 102052 slug belongs to a different product.');
            }

            if ($legacy && ($legacy->default_params['hanging102052'] ?? false)) {
                if ($current) {
                    throw new RuntimeException('Two 102052 products exist. Review their saved designs before merging.');
                }
                // Preserve the existing product ID and any design references.
                $legacy->slug = self::NEW_SLUG;
                $legacy->save();
                // The original registration may have been skipped by firstOrCreate.
                (require __DIR__.'/2026_12_23_100700_add_hanging_flip_top_window_box.php')->up();
            } elseif (! $current) {
                (require __DIR__.'/2026_12_24_151000_add_hanging_flip_top_window_box.php')->up();
            }
        });
    }

    public function down(): void
    {
        // Never return 102052 to 102051's slug. The original 102052
        // migration owns deactivation when the product itself is rolled back.
    }
};
