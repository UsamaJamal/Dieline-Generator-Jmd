<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SkincareDefaultThicknessMigrationTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRATION = 'migrations/2026_12_26_060000_align_skincare_default_thickness.php';

    public function test_up_sets_2mm_on_drifted_params_and_preserves_everything_else(): void
    {
        // Deliberately not the exact preset the old guard required: edited
        // size/turn-in/clearance, an extra option and string thicknesses.
        $drifted = [
            'style' => 'rigid-lid-base', 'length' => 210, 'width' => 140, 'depth' => 65,
            'thickness' => '2.1', 'unit' => 'mm', 'construction' => 'rigid',
            'options' => ['skincareLid' => true, 'extraOption' => 'keep-me'],
            'skincareSizeMode' => 'outer',
            'rigid' => ['boardThickness' => '2.1', 'turnIn' => 18, 'lidClearance' => 1.5],
        ];
        DB::table('products')->where('slug', 'skincare-box-with-lid')
            ->update(['default_params' => json_encode($drifted)]);
        $neighbourId = DB::table('products')->insertGetId([
            'name' => 'Rigid lid base neighbour', 'slug' => 'rigid-lid-base-neighbour',
            'style' => 'rigid-lid-base', 'construction' => 'rigid',
            'default_params' => json_encode(['style' => 'rigid-lid-base', 'thickness' => 2.1, 'rigid' => ['boardThickness' => 2.1]]),
            'active' => true, 'created_at' => now(), 'updated_at' => now(),
        ]);
        $neighbourBefore = DB::table('products')->where('id', $neighbourId)->first();

        $migration = require database_path(self::MIGRATION);
        $migration->up();

        $expected = $drifted;
        $expected['thickness'] = 2;
        $expected['rigid']['boardThickness'] = 2;
        $this->assertSame($expected, Product::where('slug', 'skincare-box-with-lid')->sole()->default_params);
        $this->assertEquals($neighbourBefore, DB::table('products')->where('id', $neighbourId)->first());

        // Rolling back restores 2.1 in both fields and still preserves the rest.
        $migration->down();
        $expected['thickness'] = 2.1;
        $expected['rigid']['boardThickness'] = 2.1;
        $this->assertSame($expected, Product::where('slug', 'skincare-box-with-lid')->sole()->default_params);
        $this->assertEquals($neighbourBefore, DB::table('products')->where('id', $neighbourId)->first());
    }

    public function test_down_keeps_a_thickness_changed_after_up(): void
    {
        $product = Product::where('slug', 'skincare-box-with-lid')->sole();
        $params = $product->default_params;
        $params['thickness'] = 3;
        $params['rigid']['boardThickness'] = 3;
        $product->update(['default_params' => $params]);

        $migration = require database_path(self::MIGRATION);
        $migration->down();

        $this->assertSame($params, $product->fresh()->default_params);
    }
}
