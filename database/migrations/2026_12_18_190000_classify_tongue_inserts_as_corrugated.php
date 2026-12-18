<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        $this->setConstruction('corrugated');
    }

    public function down(): void
    {
        $this->setConstruction('folding');
    }

    private function setConstruction(string $construction): void
    {
        $product = Product::where('slug', 'tuck-tongue-inserts')->first();
        if ($product) {
            $product->update([
                'construction' => $construction,
                'default_params' => array_replace($product->default_params, ['construction' => $construction]),
            ]);
        }
    }
};
