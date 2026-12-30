<?php

namespace Tests\Feature\Admin;

use App\Models\Product;
use App\Models\User;
use Database\Seeders\MoreBoxStylesSeeder;
use Database\Seeders\ProductSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductResourceTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_open_the_product_list_and_edit_page(): void
    {
        // Only the original 11 (the add_more_box_styles migration seeds more, which page past Mailer Box).
        Product::query()->delete();
        $this->seed(ProductSeeder::class);
        $admin = User::factory()->create(['is_admin' => true]);
        $product = Product::where('slug', 'rigid-lid-base')->firstOrFail();

        $this->actingAs($admin)->get('/admin/products')->assertOk()->assertSee('Mailer Box');
        $this->actingAs($admin)->get("/admin/products/{$product->id}/edit")->assertOk()->assertSee('Rigid box settings');
        $this->actingAs($admin)->get('/admin/products/create')->assertOk();
    }

    public function test_customers_without_is_admin_get_a_403(): void
    {
        $this->actingAs(User::factory()->create())->get('/admin/products')->assertForbidden();
    }

    public function test_guests_are_sent_to_the_admin_login(): void
    {
        $this->get('/admin/products')->assertRedirect('/admin/login');
    }

    public function test_the_new_styles_and_variants_are_seeded_with_their_options(): void
    {
        $this->seed(MoreBoxStylesSeeder::class);

        $this->assertSame(count(MoreBoxStylesSeeder::PRODUCTS), Product::count());
        foreach (Product::all() as $product) {
            $this->assertArrayHasKey($product->style, Product::STYLES, $product->slug);
        }
        $this->assertSame('corrugated', Product::where('slug', 'shipping-box')->value('construction'));
        $this->assertSame(['sides' => 8], Product::where('slug', 'octagon-box')->first()->default_params['options']);
        $this->assertSame(['hangTab' => true, 'window' => true], Product::where('slug', 'hanging-window-box')->first()->default_params['options']);

        // Re-running keeps admin edits.
        Product::where('slug', 'pillow-box')->first()->update(['name' => 'Gift Pillow']);
        $this->seed(MoreBoxStylesSeeder::class);
        $this->assertSame('Gift Pillow', Product::where('slug', 'pillow-box')->value('name'));
    }

    public function test_admin_sees_style_options_for_styles_that_have_them(): void
    {
        $this->seed(MoreBoxStylesSeeder::class);
        $admin = User::factory()->create(['is_admin' => true]);
        $window = Product::where('slug', 'window-box')->firstOrFail();

        $this->actingAs($admin)->get("/admin/products/{$window->id}/edit")->assertOk()->assertSee('Style options')->assertSee('Hang tab');
    }

    public function test_saving_keeps_only_the_options_the_style_understands(): void
    {
        $product = Product::create([
            'name' => 'Hex',
            'slug' => 'hex',
            'style' => 'polygon',
            'construction' => 'folding',
            'default_params' => [
                'length' => 116, 'width' => 100, 'depth' => 120, 'thickness' => 0.4, 'unit' => 'mm',
                'options' => ['sides' => '8', 'window' => false, 'hangTab' => true, 'bottom' => 'auto-lock'],
            ],
            'active' => true,
        ]);
        $this->assertSame(['sides' => 8], $product->fresh()->default_params['options']);

        $product->update(['style' => 'tray', 'default_params' => $product->default_params]);
        $this->assertArrayNotHasKey('options', $product->fresh()->default_params);
    }

    public function test_saving_keeps_default_params_in_sync_with_the_product(): void
    {
        $product = Product::create([
            'name' => 'Test Tray',
            'slug' => 'test-tray',
            'style' => 'tray',
            'construction' => 'folding',
            'default_params' => ['length' => '180', 'width' => '120', 'depth' => '45', 'thickness' => '0.5', 'unit' => 'mm', 'rigid' => ['turnIn' => 18]],
            'active' => true,
        ]);

        $params = $product->fresh()->default_params;
        $this->assertSame('tray', $params['style']);
        $this->assertSame('folding', $params['construction']);
        $this->assertEquals(180, $params['length']);
        $this->assertArrayNotHasKey('rigid', $params);
    }

    public function test_seeding_preserves_variant_options_used_by_the_editor(): void
    {
        $this->seed(ProductSeeder::class);

        foreach ([
            'sweet-box' => ['sweetBox' => true],
            'fefco-0427-roll-end-tray' => ['fefco0427' => true],
            'square-cosmetics-jar-box' => ['cosmeticsJar' => true],
        ] as $slug => $options) {
            $this->assertSame($options, Product::where('slug', $slug)->firstOrFail()->default_params['options']);
        }
    }
}
