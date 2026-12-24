<?php

use Database\Seeders\PacdoraGiftBoxesSeeder;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // Pacdora 36018006. The seeder holds the product so both stay in step; existing rows are kept.
        (new PacdoraGiftBoxesSeeder)->run();
    }

    public function down(): void
    {
        // The product may be used by saved designs.
    }
};
