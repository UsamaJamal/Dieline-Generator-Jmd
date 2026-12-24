<?php

use Database\Seeders\PacdoraGiftBoxesSeeder;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        // The seeder is idempotent and preserves any existing product edits.
        (new PacdoraGiftBoxesSeeder)->run();
    }

    public function down(): void
    {
        // Keep catalogue entries on rollback so saved designs never lose their product references.
    }
};
