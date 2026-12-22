<?php

namespace Tests\Feature;

use App\Filament\Resources\Products\Pages\EditProduct;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\MoreBoxStylesSeeder;
use Database\Seeders\ProductSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Livewire\Livewire;
use Tests\TestCase;

class BoxCatalogueTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([ProductSeeder::class, MoreBoxStylesSeeder::class]);
    }

    public function test_every_seeded_box_is_listed_in_a_category(): void
    {
        foreach (Product::all() as $product) {
            $this->assertArrayHasKey($product->style, Product::STYLES, $product->slug);
            $this->assertNotEmpty($product->categoryKeys(), $product->slug);
        }
        foreach (Product::DEFAULT_CATEGORIES as $slug => $keys) {
            $this->assertSame([], array_diff($keys, array_keys(Product::CATEGORIES)), $slug);
        }
    }

    public function test_seeders_keep_the_measured_catalogue_available(): void
    {
        $rows = file(base_path('docs/pacdora-box-status-2026-12-21.csv'), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        $header = str_getcsv(array_shift($rows), escape: '');
        $column = array_search('Local slug', $header, true);
        $this->assertNotFalse($column);
        $slugs = array_map(fn ($row) => str_getcsv($row, escape: '')[$column], $rows);
        $this->assertCount(88, array_unique($slugs));

        $active = Product::where('active', true)->pluck('slug')->all();
        $this->assertSame([], array_diff($slugs, $active));
    }

    public function test_the_library_lists_all_boxes_and_counts_each_category(): void
    {
        $gifts = Product::all()->filter(fn (Product $p) => in_array('gift', $p->categoryKeys(), true))->count();

        $this->get('/boxes')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->component('boxes')
            ->where('category', null)
            ->has('products', Product::count())
            ->has('categories', count(Product::CATEGORIES))
            ->where('categories.0.key', 'gift')
            ->where('categories.0.count', $gifts));
    }

    public function test_a_category_has_its_own_address(): void
    {
        $this->get('/boxes/gift')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->where('category', 'gift'));
        $this->get('/boxes/nothing')->assertNotFound();
    }

    public function test_categories_set_in_the_admin_replace_the_ones_a_box_starts_with(): void
    {
        $box = Product::where('slug', 'mailer-box')->firstOrFail();
        $this->assertSame(['gift', 'shipping'], $box->categoryKeys());

        $box->update(['categories' => ['retail', 'removed-category']]);
        $this->assertSame(['retail'], $box->fresh()->categoryKeys());
        $box->update(['categories' => []]);
        $this->assertSame([], $box->fresh()->categoryKeys());

        $this->actingAs(User::factory()->create(['is_admin' => true]))
            ->get("/admin/products/{$box->id}/edit")->assertOk()->assertSee('Gift &amp; Luxury', false);
    }

    public function test_the_admin_form_starts_with_the_boxes_own_categories_and_saves_changes(): void
    {
        $box = Product::where('slug', 'mailer-box')->firstOrFail();
        $this->actingAs(User::factory()->create(['is_admin' => true]));

        Livewire::test(EditProduct::class, ['record' => $box->id])
            ->assertFormSet(['categories' => ['gift', 'shipping']])
            ->call('save')->assertHasNoFormErrors();
        $this->assertSame(['gift', 'shipping'], $box->fresh()->categoryKeys());

        Livewire::test(EditProduct::class, ['record' => $box->id])
            ->fillForm(['categories' => ['food']])
            ->call('save')->assertHasNoFormErrors();
        $this->assertSame(['food'], $box->fresh()->categoryKeys());
    }

    public function test_hidden_boxes_are_not_listed(): void
    {
        Product::where('slug', 'mailer-box')->firstOrFail()->update(['active' => false]);

        $this->get('/boxes')->assertInertia(fn (AssertableInertia $page) => $page->has('products', Product::count() - 1));
    }
}
