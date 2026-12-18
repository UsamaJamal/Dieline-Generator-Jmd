<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

/** Adds the Open Square Mailer Box to the box library (under Shipping & Mailing and Gift & Luxury). */
return new class extends Migration
{
    private const SLUG = 'open-square-mailer-box';

    public function up(): void
    {
        // An empty table is filled by ProductSeeder, which has this box.
        if (! Product::exists() || Product::where('slug', self::SLUG)->exists()) return;

        Product::create([
            'name' => 'Open Square Mailer Box',
            'slug' => self::SLUG,
            'style' => 'square-mailer',
            'construction' => 'folding',
            'default_params' => [
                'style' => 'square-mailer',
                'length' => 150,
                'width' => 150,
                'depth' => 50,
                'thickness' => 1.5,
                'unit' => 'mm',
                'construction' => 'folding',
            ],
            'active' => true,
        ]);
    }

    public function down(): void
    {
        Product::where('slug', self::SLUG)->delete();
    }
};
