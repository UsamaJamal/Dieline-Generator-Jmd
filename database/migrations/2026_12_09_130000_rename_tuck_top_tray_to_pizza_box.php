<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('products')->where('slug', 'tuck-top-tray')->update(['name' => 'Pizza Box']);
    }

    public function down(): void
    {
        DB::table('products')->where('slug', 'tuck-top-tray')->where('name', 'Pizza Box')->update(['name' => 'Tuck Top Tray (Cake / Pizza)']);
    }
};
