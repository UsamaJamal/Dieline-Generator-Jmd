<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Inertia\Inertia;
use Inertia\Response;

/** /boxes/{category?}: every box we make, by what it is used for. */
class BoxCatalogueController extends Controller
{
    public function __invoke(?string $category = null): Response
    {
        abort_if($category !== null && ! array_key_exists($category, Product::CATEGORIES), 404);

        // ?draw-pictures: every box drawn in the browser, for scripts/box-pictures.mjs to keep.
        $draw = request()->has('draw-pictures');
        $products = Product::query()
            ->where('active', true)
            ->orderBy('id')
            ->get()
            ->map(fn (Product $product) => [
                ...$product->only(['id', 'name', 'slug', 'style', 'construction', 'default_params', 'glb_url']),
                'thumbnail' => $draw ? null : $product->pictureUrl(),
                'categories' => $product->categoryKeys(),
            ]);

        return Inertia::render('boxes', [
            'products' => $products,
            'category' => $category,
            // Categories without a box are left out, except the one that was asked for.
            'categories' => collect(Product::CATEGORIES)
                ->map(fn (array $info, string $key) => [
                    'key' => $key,
                    ...$info,
                    'count' => $products->filter(fn (array $product) => in_array($key, $product['categories'], true))->count(),
                ])
                ->filter(fn (array $info) => $info['count'] > 0 || $info['key'] === $category)
                ->values(),
        ]);
    }
}
