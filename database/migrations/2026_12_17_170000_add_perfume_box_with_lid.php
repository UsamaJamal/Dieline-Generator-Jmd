<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void {
        if (DB::table('products')->where('slug','perfume-box-with-lid')->exists()) return;
        $params=['style'=>'lid-base','length'=>240,'width'=>200,'depth'=>60,'thickness'=>1.5,'unit'=>'mm','construction'=>'folding','options'=>['perfumeLid'=>true]];
        DB::table('products')->insert(['name'=>'Perfume Box with Lid','slug'=>'perfume-box-with-lid','style'=>'lid-base','construction'=>'folding','default_params'=>json_encode($params,JSON_THROW_ON_ERROR),'categories'=>json_encode(['gift','beauty'],JSON_THROW_ON_ERROR),'active'=>true,'created_at'=>now(),'updated_at'=>now()]);
    }
    public function down():void { DB::table('products')->where('slug','perfume-box-with-lid')->delete(); }
};
