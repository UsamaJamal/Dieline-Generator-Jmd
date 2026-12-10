<?php

use App\Models\Material;
use Illuminate\Database\Migrations\Migration;

/**
 * Materials are offered per kind of box (Material::CONSTRUCTIONS: trays, bags and mailers are now
 * kinds of their own), and rigid boxes get greyboard as their board.
 */
return new class extends Migration
{
    private const BEFORE = ['folding', 'corrugated', 'rigid'];

    /** The starter materials, which every box used to offer. */
    private const STARTERS = [
        'white-210g' => ['folding', 'tray'],
        'white-250g' => ['folding', 'tray'],
        'white-300g' => ['folding', 'tray'],
        'white-350g' => ['folding', 'tray'],
        'white-400g' => ['folding', 'tray'],
        'kraft-120g' => ['paper', 'rigid'],
        'kraft-190g' => ['folding', 'tray'],
        'kraft-250g' => ['folding', 'tray'],
        'kraft-350g' => ['folding', 'tray'],
        'kraft-custom' => ['folding', 'tray', 'paper', 'rigid'],
        'art-200g' => ['folding', 'paper', 'rigid'],
        'art-350g' => ['folding', 'tray'],
        'art-custom' => ['folding', 'tray', 'paper', 'rigid'],
        'corrugated-n' => ['tray', 'mailer'],
        'corrugated-f' => ['tray', 'mailer'],
        'corrugated-e' => ['tray', 'mailer', 'corrugated'],
        'corrugated-b' => ['mailer', 'corrugated'],
        'corrugated-custom' => ['tray', 'mailer', 'corrugated'],
    ];

    public function up(): void
    {
        // A new install is filled by LibrarySeeder.
        if (! Material::exists()) {
            return;
        }

        foreach (Material::all() as $material) {
            $p = $material->properties ?? [];
            $old = $p['constructions'] ?? self::BEFORE;
            $untouched = array_diff(self::BEFORE, $old) === [];
            $p['constructions'] = $untouched && isset(self::STARTERS[$material->slug])
                ? self::STARTERS[$material->slug]
                : $this->kinds($material->slug, $old);
            $material->update(['properties' => $p]);
        }

        $paper = ['group' => 'Art Paper', 'thicknessMm' => 0.15, 'sortOrder' => 105, 'outside' => '#fcfcfd', 'inside' => '#f1f5f9', 'roughness' => 0.42, 'bumpScale' => 0, 'constructions' => ['paper', 'rigid']];
        Material::firstOrCreate(['slug' => 'art-157g'], ['name' => '157g art paper(0.15mm)', 'category' => 'board', 'properties' => $paper, 'active' => true]);

        foreach (['1-5' => 1.5, '2' => 2, '2-5' => 2.5, '3' => 3] as $key => $mm) {
            Material::firstOrCreate(['slug' => "greyboard-{$key}"], [
                'name' => "{$mm}mm greyboard",
                'category' => 'greyboard',
                'properties' => ['group' => 'Greyboard', 'thicknessMm' => $mm, 'sortOrder' => 188 + (int) ($mm * 2), 'outside' => '#a8a59e', 'inside' => '#a8a59e', 'roughness' => 0.95, 'bumpScale' => 0.1, 'constructions' => ['rigid']],
                'active' => true,
            ]);
        }
    }

    /** The same boxes as before, in the new kinds. Transparent board is for folding cartons only. */
    private function kinds(string $slug, array $old): array
    {
        $new = [
            'folding' => $slug === 'transparent' ? ['folding'] : ['folding', 'tray', 'paper'],
            'corrugated' => ['mailer', 'corrugated'],
            'rigid' => ['rigid'],
        ];

        return array_values(array_unique(array_merge(...array_map(fn ($c) => $new[$c] ?? [$c], array_values($old)))));
    }

    public function down(): void
    {
        Material::where('category', 'greyboard')->orWhere('slug', 'art-157g')->delete();

        foreach (Material::all() as $material) {
            $p = $material->properties ?? [];
            $old = ['tray' => 'folding', 'paper' => 'folding', 'mailer' => 'corrugated'];
            $p['constructions'] = isset(self::STARTERS[$material->slug])
                ? self::BEFORE
                : array_values(array_unique(array_map(fn ($c) => $old[$c] ?? $c, $p['constructions'] ?? self::BEFORE)));
            $material->update(['properties' => $p]);
        }
    }
};
