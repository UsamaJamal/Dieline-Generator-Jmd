<?php

use App\Models\Product;
use Database\Seeders\GiftTuckSeeder;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration {
    public function up(): void
    {
        (new GiftTuckSeeder())->run();
    }

    public function down(): void
    {
        Product::whereIn('slug', array_column(GiftTuckSeeder::products(), 'slug'))->delete();
    }
};
