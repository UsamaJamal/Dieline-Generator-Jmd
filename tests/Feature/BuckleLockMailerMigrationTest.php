<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BuckleLockMailerMigrationTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRATION = 'migrations/2026_12_28_190000_add_buckle_lock_mailer_156410.php';

    public function test_migrations_alone_install_the_buckle_lock_mailer_preset(): void
    {
        $box = Product::where('slug', 'buckle-lock-mailer-156410')->sole();
        $this->assertTrue($box->active);
        $this->assertSame('Custom Dimensions Flip Top Boxes Interlocking Buckles Dieline', $box->name);
        $this->assertSame('buckle-lock-mailer', $box->style);
        $this->assertSame('corrugated', $box->construction);
        $this->assertEquals([
            'style' => 'buckle-lock-mailer',
            'length' => 150,
            'width' => 132,
            'depth' => 82,
            'thickness' => 1.5,
            'unit' => 'mm',
            'construction' => 'corrugated',
        ], $box->default_params);
        $this->assertSame(['gift', 'shipping'], $box->categoryKeys());
    }

    public function test_reapplying_is_idempotent_and_rollback_removes_only_this_box(): void
    {
        $migration = require database_path(self::MIGRATION);
        $before = Product::count();

        $migration->up();
        $this->assertSame($before, Product::count());

        $migration->down();
        $this->assertSame($before - 1, Product::count());
        $this->assertDatabaseMissing('products', ['slug' => 'buckle-lock-mailer-156410']);
    }
}
