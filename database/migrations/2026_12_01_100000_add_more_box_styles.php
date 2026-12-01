<?php

use App\Models\Product;
use Database\Seeders\MoreBoxStylesSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Adds the products for the 15 new box styles and the option variants to existing databases
 * (the Docker MySQL dump included). Rows that already exist by slug are left as they are.
 */
return new class extends Migration
{
    public function up(): void
    {
        (new MoreBoxStylesSeeder)->run();
    }

    public function down(): void
    {
        Product::whereIn('slug', array_column(MoreBoxStylesSeeder::PRODUCTS, 1))->delete();
    }
};
