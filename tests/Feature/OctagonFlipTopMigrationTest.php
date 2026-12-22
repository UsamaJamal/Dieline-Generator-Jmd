<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class OctagonFlipTopMigrationTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRATION = 'migrations/2026_12_22_130000_add_octagon_flip_top_box.php';

    public function test_migrations_alone_install_the_octagon_preset(): void
    {
        $box = Product::where('slug', 'octagon-flip-top')->sole();
        $this->assertTrue($box->active);
        $this->assertSame('Octagon Flip Top Box', $box->name);
        $this->assertSame('octagon-flip-top', $box->style);
        $this->assertSame('corrugated', $box->construction);
        $this->assertEquals([
            'style' => 'octagon-flip-top',
            'length' => 250,
            'width' => 250,
            'depth' => 50,
            'thickness' => 1.5,
            'unit' => 'mm',
            'construction' => 'corrugated',
        ], $box->default_params);
    }

    public function test_reapplying_and_rolling_back_preserve_all_existing_products(): void
    {
        $migration = require database_path(self::MIGRATION);
        $box = Product::where('slug', 'octagon-flip-top')->sole();
        $box->update([
            'name' => 'Custom Octagon',
            'active' => false,
            'default_params' => array_replace($box->default_params, ['length' => 275]),
        ]);
        $before = DB::table('products')->orderBy('id')->get()->all();

        $migration->up();
        $this->assertEquals($before, DB::table('products')->orderBy('id')->get()->all());
        $migration->down();
        $this->assertEquals($before, DB::table('products')->orderBy('id')->get()->all());
    }
}
