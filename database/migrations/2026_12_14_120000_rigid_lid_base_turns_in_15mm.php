<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** The Rigid Lid & Base is drawn as Pacdora's telescope box (366010), whose wrap turns in 15 mm, not 18. */
return new class extends Migration
{
    public function up(): void
    {
        $this->changeTurnIn(18, 15);
    }

    public function down(): void
    {
        $this->changeTurnIn(15, 18);
    }

    /** Leaves a turn-in an admin has set alone. */
    private function changeTurnIn(float $from, float $to): void
    {
        $product = Product::where('slug', 'rigid-lid-base')->first();
        if (! $product) return;

        $params = $product->default_params ?? [];
        if (($params['unit'] ?? 'mm') !== 'mm' || (float) ($params['rigid']['turnIn'] ?? 0) !== $from) return;

        $params['rigid']['turnIn'] = $to;
        $product->forceFill(['default_params' => $params])->save();
    }
};
