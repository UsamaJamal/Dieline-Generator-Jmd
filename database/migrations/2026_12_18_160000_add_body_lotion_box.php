<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        if (DB::table('products')->where('slug', 'body-lotion-box')->exists()) return;
        $params = ['style'=>'reverse-tuck', 'length'=>60, 'width'=>45, 'depth'=>120, 'thickness'=>0.5, 'unit'=>'mm', 'construction'=>'folding', 'options'=>['bottom'=>'tuck', 'bodyLotion'=>true], 'flapSizes'=>['glue'=>13, 'glueAngle'=>15, 'tuck'=>13, 'lock'=>6, 'tuckRadius'=>7, 'tuckAngle'=>0, 'tuckGap'=>0.5, 'lockOffset'=>0.75, 'lockNotch'=>0.5, 'lockRadius'=>0.5, 'dust'=>29, 'dustRadius'=>7, 'dustAngle'=>13, 'dustGap'=>0.3, 'dustFoot'=>4, 'dustShoulderWidth'=>3, 'dustShoulderHeight'=>3, 'dustLidTop'=>3.5, 'dustLidFoot'=>4.5, 'dustLidGap'=>3.5, 'dustRelief'=>0.65, 'dustOffset'=>0.5, 'bleed'=>3]];
        DB::table('products')->insert(['name'=>'Body Lotion Box', 'slug'=>'body-lotion-box', 'style'=>'reverse-tuck', 'construction'=>'folding', 'default_params'=>json_encode($params, JSON_THROW_ON_ERROR), 'categories'=>json_encode(['gift','beauty'], JSON_THROW_ON_ERROR), 'active'=>true, 'created_at'=>now(), 'updated_at'=>now()]);
    }
    public function down(): void { DB::table('products')->where('slug', 'body-lotion-box')->delete(); }
};
