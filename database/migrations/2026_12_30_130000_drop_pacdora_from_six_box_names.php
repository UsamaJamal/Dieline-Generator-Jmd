<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Six boxes are listed by their own name and model number, without "Pacdora". */
return new class extends Migration
{
    private const NAMES = [
        'flip-top-tuck-front-mailer-151030' => ['Flip Top Tuck Front Mailer', '151030'],
        'rotary-chocolate-box-150233' => ['Rotary Chocolate Box', '150233'],
        'roof-suitcase-box-112370' => ['Roof Suitcase Box', '112370'],
        'tuck-end-auto-bottom-snap-lock-102012' => ['Tuck End Auto Bottom Snap Lock', '102012'],
        'sleeve-pen-box-36201107' => ['Sleeve Pen Box', '36201107'],
        'square-gift-cake-161012' => ['Square Gift Cake', '161012'],
    ];

    public function up(): void
    {
        // Only the old name: one given in the admin since stays.
        foreach (self::NAMES as $slug => [$name, $model]) {
            Product::where('slug', $slug)->where('name', "$name (Pacdora $model)")->update(['name' => "$name $model"]);
        }
    }

    public function down(): void
    {
        foreach (self::NAMES as $slug => [$name, $model]) {
            Product::where('slug', $slug)->where('name', "$name $model")->update(['name' => "$name (Pacdora $model)"]);
        }
    }
};
