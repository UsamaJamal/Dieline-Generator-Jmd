<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void {
        if (DB::table('products')->where('slug','lock-flip-top-152020')->exists()) return;
        $params=['style'=>'flip-top','length'=>151.6,'width'=>100.6,'depth'=>60.6,'thickness'=>0.5,'unit'=>'mm','construction'=>'folding','options'=>['lockFlipTop'=>true]];
        DB::table('products')->insert(['name'=>'Lock Flip Top Box','slug'=>'lock-flip-top-152020','style'=>'flip-top','construction'=>'folding','default_params'=>json_encode($params,JSON_THROW_ON_ERROR),'categories'=>json_encode(['gift'],JSON_THROW_ON_ERROR),'active'=>true,'created_at'=>now(),'updated_at'=>now()]);
    }
    public function down():void { DB::table('products')->where('slug','lock-flip-top-152020')->delete(); }
};
