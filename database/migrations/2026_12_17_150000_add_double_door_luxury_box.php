<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void {
        if (DB::table('products')->where('slug', 'double-door-luxury-box')->exists()) return;
        $params = ['style'=>'rigid-book','length'=>123,'width'=>103,'depth'=>41.5,'thickness'=>1.5,'unit'=>'mm','construction'=>'rigid','rigid'=>['boardThickness'=>1.5,'turnIn'=>18], 'options'=>['doubleDoor'=>true]];
        DB::table('products')->insert(['name'=>'Double Door Open Luxury Box','slug'=>'double-door-luxury-box','style'=>'rigid-book','construction'=>'rigid','default_params'=>json_encode($params, JSON_THROW_ON_ERROR),'categories'=>json_encode(['gift'], JSON_THROW_ON_ERROR),'active'=>true,'created_at'=>now(),'updated_at'=>now()]);
    }
    public function down(): void { DB::table('products')->where('slug','double-door-luxury-box')->delete(); }
};
