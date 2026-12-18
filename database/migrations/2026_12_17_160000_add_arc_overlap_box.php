<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void {
        if (DB::table('products')->where('slug','arc-overlap-lids-box')->exists()) return;
        $params = ['style'=>'reverse-tuck','length'=>163.5,'width'=>62,'depth'=>208,'thickness'=>1.5,'unit'=>'mm','construction'=>'folding','options'=>['arcOverlap'=>true],'flapSizes'=>['glue'=>5,'bleed'=>3]];
        DB::table('products')->insert(['name'=>'Tuck End Box with Arc Overlap Lids','slug'=>'arc-overlap-lids-box','style'=>'reverse-tuck','construction'=>'folding','default_params'=>json_encode($params, JSON_THROW_ON_ERROR),'categories'=>json_encode(['gift'], JSON_THROW_ON_ERROR),'active'=>true,'created_at'=>now(),'updated_at'=>now()]);
    }
    public function down(): void { DB::table('products')->where('slug','arc-overlap-lids-box')->delete(); }
};
