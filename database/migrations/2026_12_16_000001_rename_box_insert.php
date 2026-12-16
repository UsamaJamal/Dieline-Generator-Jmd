<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('products')->where('slug', 'box-insert')->where('name', 'Box Insert')->update(['name' => '6 Pack Insert Box']);
    }

    public function down(): void
    {
        DB::table('products')->where('slug', 'box-insert')->where('name', '6 Pack Insert Box')->update(['name' => 'Box Insert']);
    }
};
