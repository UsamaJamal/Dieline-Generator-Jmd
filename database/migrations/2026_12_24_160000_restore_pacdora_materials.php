<?php

use App\Models\Material;
use Illuminate\Database\Migrations\Migration;

/**
 * Restores Pacdora's stock list (White/Kraft/Art paperboard + corrugated
 * flutes, with Pacdora thicknesses) in the materials table. The editor
 * picker offers the active library rows, so a missing or switched-off
 * kraft/art row hid those whole groups (FEFCO 0217 showed White +
 * Corrugated only). Existing rows are reactivated and corrected.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Material::exists()) return;

        $paper = ['folding', 'tray', 'mailer', 'corrugated'];
        $rows = [
            'white-210g' => ['210g white paperboard(0.27mm)', 'White Paperboard', 0.27, 10, '#f8fafc', '#eef1f4', 0.72, 0, $paper],
            'white-250g' => ['250g white paperboard(0.35mm)', 'White Paperboard', 0.35, 20, '#f8fafc', '#eef1f4', 0.74, 0, $paper],
            'white-300g' => ['300g white paperboard(0.42mm)', 'White Paperboard', 0.42, 30, '#f8fafc', '#eef1f4', 0.76, 0, $paper],
            'white-350g' => ['350g white paperboard(0.5mm)', 'White Paperboard', 0.5, 40, '#f8fafc', '#eef1f4', 0.78, 0, $paper],
            'white-400g' => ['400g white paperboard(0.55mm)', 'White Paperboard', 0.55, 50, '#f8fafc', '#eef1f4', 0.8, 0, $paper],
            'white-custom' => ['Custom white paperboard', 'White Paperboard', null, 55, '#f8fafc', '#eef1f4', 0.75, 0, [...$paper, 'paper']],
            'kraft-120g' => ['120g kraft paperboard(0.14mm)', 'Kraft Paperboard', 0.14, 60, '#c8a27a', '#b98f63', 0.9, 0.12, $paper],
            'kraft-190g' => ['190g kraft paperboard(0.26mm)', 'Kraft Paperboard', 0.26, 70, '#c8a27a', '#b98f63', 0.91, 0.14, $paper],
            'kraft-250g' => ['250g kraft paperboard(0.33mm)', 'Kraft Paperboard', 0.33, 80, '#c8a27a', '#b98f63', 0.92, 0.14, $paper],
            'kraft-350g' => ['350g kraft paperboard(0.46mm)', 'Kraft Paperboard', 0.46, 90, '#c8a27a', '#b98f63', 0.93, 0.15, $paper],
            'kraft-custom' => ['Custom kraft paperboard', 'Kraft Paperboard', null, 100, '#c8a27a', '#b98f63', 0.92, 0.14, [...$paper, 'paper', 'rigid']],
            'art-200g' => ['200g art paper(0.2mm)', 'Art Paper', 0.2, 110, '#fcfcfd', '#f1f5f9', 0.42, 0, $paper],
            'art-350g' => ['350g art paper(0.32mm)', 'Art Paper', 0.32, 120, '#fcfcfd', '#f1f5f9', 0.45, 0, $paper],
            'art-custom' => ['Custom art paper', 'Art Paper', null, 130, '#fcfcfd', '#f1f5f9', 0.44, 0, [...$paper, 'paper', 'rigid']],
            'corrugated-n' => ['N-flute', 'Corrugated Board', 1, 140, '#c8a27a', '#b98f63', 0.88, 0.16, ['tray', 'mailer', 'corrugated']],
            'corrugated-f' => ['F-flute', 'Corrugated Board', 1.2, 150, '#c8a27a', '#b98f63', 0.88, 0.16, ['tray', 'mailer', 'corrugated']],
            'corrugated-e' => ['E-flute', 'Corrugated Board', 1.5, 160, '#c8a27a', '#b98f63', 0.9, 0.18, ['tray', 'mailer', 'corrugated']],
            'corrugated-b' => ['B-flute', 'Corrugated Board', 3, 170, '#c8a27a', '#b98f63', 0.92, 0.2, ['tray', 'mailer', 'corrugated']],
            'corrugated-c' => ['C-flute', 'Corrugated Board', 4, 171, '#c8a27a', '#b98f63', 0.92, 0.2, ['tray', 'mailer', 'corrugated']],
            'corrugated-be' => ['BE-flute', 'Corrugated Board', 4, 172, '#c8a27a', '#b98f63', 0.92, 0.2, ['tray', 'mailer', 'corrugated']],
            'corrugated-a' => ['A-flute', 'Corrugated Board', 5, 173, '#c8a27a', '#b98f63', 0.92, 0.2, ['tray', 'mailer', 'corrugated']],
            'corrugated-custom' => ['Custom corrugated board', 'Corrugated Board', null, 180, '#c8a27a', '#b98f63', 0.9, 0.18, ['tray', 'mailer', 'corrugated']],
        ];

        foreach ($rows as $slug => [$name, $group, $thicknessMm, $sortOrder, $outside, $inside, $roughness, $bumpScale, $constructions]) {
            Material::updateOrCreate(['slug' => $slug], [
                'name' => $name,
                'category' => 'board',
                'active' => true,
                'properties' => array_filter([
                    'group' => $group,
                    'thicknessMm' => $thicknessMm,
                    'customizable' => $thicknessMm === null ? true : null,
                    'sortOrder' => $sortOrder,
                    'outside' => $outside,
                    'inside' => $inside,
                    'roughness' => $roughness,
                    'bumpScale' => $bumpScale,
                    'constructions' => $constructions,
                ], fn ($v) => $v !== null),
            ]);
        }
    }

    public function down(): void
    {
        // Stock list only; nothing to undo.
    }
};
