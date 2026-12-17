<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('products')->where('slug', 'box-insert')->whereIn('name', ['Box Insert', '6 Pack Insert Box'])->update(['name' => 'Circular Insert Tray Box']);
    }

    public function down(): void
    {
        DB::table('products')->where('slug', 'box-insert')->where('name', 'Circular Insert Tray Box')->update(['name' => '6 Pack Insert Box']);
    }
};
