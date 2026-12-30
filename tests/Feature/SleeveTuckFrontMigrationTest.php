<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SleeveTuckFrontMigrationTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRATION = 'migrations/2026_12_23_160000_add_sleeve_tuck_front_box.php';

    public function test_migrations_alone_install_the_sleeve_tuck_front_preset(): void
    {
        $box = Product::where('slug', 'sleeve-tuck-front')->sole();
        $this->assertTrue($box->active);
        $this->assertSame('Sleeve Box (Tuck Front)', $box->name);
        $this->assertSame('sleeve-tuck-front', $box->style);
        $this->assertSame('folding', $box->construction);
        $this->assertEquals([
            'style' => 'sleeve-tuck-front',
            'length' => 300,
            'width' => 200,
            'depth' => 60,
            'thickness' => 0.5,
            'unit' => 'mm',
            'construction' => 'folding',
        ], $box->default_params);
        $this->assertSame(['gift', 'retail'], $box->categoryKeys());
    }

    public function test_reapplying_and_rolling_back_preserve_all_existing_products(): void
    {
        $migration = require database_path(self::MIGRATION);
        $box = Product::where('slug', 'sleeve-tuck-front')->sole();
        $box->update([
            'name' => 'Custom Sleeve',
            'active' => false,
            'default_params' => array_replace($box->default_params, ['length' => 320]),
        ]);
        $before = DB::table('products')->orderBy('id')->get()->all();

        $migration->up();
        $this->assertEquals($before, DB::table('products')->orderBy('id')->get()->all());
        $migration->down();
        $this->assertEquals($before, DB::table('products')->orderBy('id')->get()->all());
    }
}
