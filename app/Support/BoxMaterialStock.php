<?php

namespace App\Support;

/**
 * Server-side mirror of the editor's material validation for the seven
 * Pacdora boxes (resources/js/lib/dieline/index.ts validateParams, with
 * the stock table in resources/js/lib/three/boxStock.ts).
 *
 * The editor greys out stocks Pacdora does not offer for a box, but the
 * API accepted any material slug with any thickness, so a greyed stock
 * (Drawer C-flute, Sweet BB-flute, 0427 kraft 120 g, 0300 triple-wall)
 * could be saved or shared by posting the design JSON directly. This
 * class is the same check in PHP: keep the two in step when Pacdora's
 * lists change.
 *
 * Scope is exactly the editor's: the six boxes with a material menu
 * (FEFCO 0217 112310, FEFCO 0300 160010, Sweet 15001002, Square
 * Cosmetics Jar 10001038, Drawer Gift 128020, FEFCO 0427 150011) plus
 * the Flip Top Magnetic 361011 chipboard range. Other boxes and
 * colour-only materials ('white', 'kraft', a custom hex) pass, as in
 * the editor, so admin-added materials keep working.
 */
class BoxMaterialStock
{
    /** Flute thickness ranges in mm (boxStock.ts FLUTE_RANGE). */
    private const FLUTE_RANGE = [
        'n' => [0.8, 1], 'f' => [1, 1.2], 'e' => [1.1, 2], 'b' => [2.5, 3],
        'c' => [3.5, 4], 'be' => [4, 5], 'a' => [4.5, 5], 'bb' => [5.5, 6],
        'bc' => [6, 7], 'ab' => [7, 8], 'ac' => [8, 9], 'aa' => [9, 9],
    ];

    /** Custom paperboard / art ranges in mm (boxStock.ts PAPER_RANGE). */
    private const PAPER_RANGE = [
        'white-custom' => [0.2, 0.8],
        'kraft-custom' => [0.2, 0.8],
        'art-custom' => [0.2, 0.5],
    ];

    /** Fixed paperboard/art calipers in mm (index.ts FIXED_CALIPER). */
    private const FIXED_CALIPER = [
        'white-210g' => 0.27, 'white-250g' => 0.35, 'white-300g' => 0.42,
        'white-350g' => 0.5, 'white-400g' => 0.55,
        'kraft-120g' => 0.14, 'kraft-190g' => 0.26, 'kraft-250g' => 0.33,
        'kraft-350g' => 0.46, 'art-200g' => 0.2, 'art-350g' => 0.32,
    ];

    /** Custom corrugated board starts this thin on every box. */
    private const CUSTOM_FLUTE_MIN = 0.8;

    /** Sizes in inches are kept to 4 decimals (index.ts ROUNDING). */
    private const ROUNDING = 0.002;

    /**
     * The validation error for this design's material, or null when it
     * may be saved. $params is the design's source.params, $material
     * its selected stock slug (or colour).
     *
     * @param  array<string, mixed>  $params
     */
    public static function error(array $params, ?string $material): ?string
    {
        $unit = ($params['unit'] ?? 'mm') === 'in' ? 'in' : 'mm';
        $toMm = fn ($value) => is_numeric($value) ? (float) $value * ($unit === 'in' ? 25.4 : 1) : NAN;

        // Pacdora 361011 (Flip Top Magnetic) is rigid chipboard with no
        // material menu: its board is 0.5-4 mm (default 2 mm).
        if (($params['style'] ?? null) === 'rigid-magnetic' && (int) ($params['rigidCoreProfile'] ?? 0) === 361011) {
            $board = $toMm($params['rigid']['boardThickness'] ?? $params['thickness'] ?? null);
            if (! is_finite($board) || self::outside($board, 0.5, 4)) {
                return 'Chipboard must be between 0.5 and 4 mm for this box.';
            }

            return null;
        }

        if (! self::isMaterialBox($params)) {
            return null;
        }

        // 128020 only: PHP's $ also matches before a trailing newline,
        // JS's does not, so "white-250g\n" at 3 mm (fixed 0.35 mm) and
        // "corrugated-custom\n" at 0.2 mm (range 0.8-3 mm) passed here
        // while validateParams refuses both slugs. A slug with a
        // trailing newline is not a stock or colour on this box.
        if (self::isDrawer128020($params)
            && (($material !== null && str_ends_with($material, "\n"))
                || (is_string($params['measuredEditorStock'] ?? null)
                    && str_ends_with($params['measuredEditorStock'], "\n")))) {
            return 'This material is not available for this box.';
        }

        // JS validateParams requires real numbers (Number.isFinite),
        // but Laravel's numeric rule also accepts "50" / "0.5"
        // strings, which the API would save raw and the editor then
        // refuse to draw. All three closed-list boxes (10001038,
        // 150011, 128020), like the non-string measuredEditorStock
        // guard below: JS refuses string dimensions on every box,
        // and these three are the ones this guard covers.
        if (self::hasClosedStockList($params)) {
            foreach (['length', 'width', 'depth', 'thickness'] as $key) {
                if (isset($params[$key]) && ! is_int($params[$key]) && ! is_float($params[$key])) {
                    return 'Length, width, depth and thickness must be numbers for this box.';
                }
            }
        }

        // Closed-list boxes (10001038, 150011, 128020): JS
        // validateParams also refuses a length, width or depth
        // outside the editor's dimension limits (LIMITS in index.ts,
        // 20-1200 mm after unit conversion) and generateDieline
        // throws, but the API rules only require gt:0, so a 19 mm or
        // 10000 mm design could be saved/shared and then not draw.
        // Mirror the editor limits here, as the string-dimension
        // guard above does. This is not a Pacdora limit claim:
        // Pacdora's own size limits for these boxes are not checked
        // yet, and both sides move together if a capture proves a
        // different range.
        if (self::hasClosedStockList($params)) {
            // Pacdora 128020, White 210, one field changed from the mm preset.
            $drawer210 = self::isDrawer128020($params) && $unit === 'mm'
                && ($params['measuredEditorStock'] ?? $material) === 'white-210g'
                && ($params['drawer128020SizeMode'] ?? 'manufacture') === 'manufacture'
                && $toMm($params['thickness'] ?? null) === 0.27;
            $drawerBounds = $drawer210 ? [
                'length' => $toMm($params['width'] ?? null) === 241.6 && $toMm($params['depth'] ?? null) === 61.0 ? [48.8, 2000] : null,
                'width' => $toMm($params['length'] ?? null) === 341.6 && $toMm($params['depth'] ?? null) === 61.0 ? [48.8, 2000] : null,
                'depth' => $toMm($params['length'] ?? null) === 341.6 && $toMm($params['width'] ?? null) === 241.6 ? [10.5, 241.6] : null,
            ] : [];
            foreach (['length', 'width', 'depth'] as $key) {
                $mm = $toMm($params[$key] ?? null);
                if (isset($drawerBounds[$key])) {
                    [$min, $max] = $drawerBounds[$key];
                    if (is_finite($mm) && self::outside($mm, $min, $max)) {
                        return sprintf('%s must be between %s and %s mm.', ucfirst($key), $min, $max);
                    }
                    continue;
                }
                if (is_finite($mm) && self::outside($mm, 20, 1200)) {
                    return 'Length, width and depth must be between 20 and 1200 mm for this box.';
                }
            }
        }

        // The greyed/none verdict does not depend on thickness, so it
        // runs before the thickness early return below: the caller
        // rules only require thickness for parametric designs, so a
        // non-parametric kind carrying drawer params without a
        // thickness used to save a greyed stock (128020 kraft-120g) past the picker.
        if ($material !== null && self::isStockSlug($material)) {
            $state = self::stockState($params, $material);
            if ($state === 'greyed' || $state === 'none') {
                return 'This material is not available for this box.';
            }
        }

        // 128020 only: the closed-list verdicts below the thickness
        // early return are likewise thickness-independent, so the
        // same non-parametric/no-thickness route must not save an
        // unlisted board slug (greyboard-2, '#corrugated-b', an admin
        // row), a greyed/non-string measuredEditorStock behind a
        // colour, or a measured stock disagreeing with the material
        // (bleed keys off the measured slug). Scoped to 128020; the
        // checks below still run unchanged when thickness is present.
        if (self::isDrawer128020($params)) {
            $isColourEarly = fn (?string $slug) => $slug === 'white' || $slug === 'kraft'
                || ($slug !== null && (bool) preg_match('/^#[0-9a-f]{6}$/i', $slug));
            if ($material !== null && ! $isColourEarly($material) && ! self::isStockSlug($material)) {
                return 'This material is not available for this box.';
            }
            $measuredEarly = $params['measuredEditorStock'] ?? null;
            if ($measuredEarly !== null && ! is_string($measuredEarly)) {
                return 'This material is not available for this box.';
            }
            if (is_string($measuredEarly) && ! $isColourEarly($measuredEarly)) {
                $state = self::isStockSlug($measuredEarly) ? self::stockState($params, $measuredEarly) : 'none';
                if ($state === 'greyed' || $state === 'none') {
                    return 'This material is not available for this box.';
                }
            }
            if ($material !== null && self::isStockSlug($material)
                && is_string($measuredEarly) && $measuredEarly !== $material
                && (self::isStockSlug($measuredEarly) || $isColourEarly($measuredEarly))) {
                return 'This material is not available for this box.';
            }
        }

        $t = $toMm($params['thickness'] ?? null);
        if (! is_finite($t)) {
            return null; // The numeric thickness rule reports this.
        }

        // 10001038, 150011 and 128020 have closed lists
        // (White/Kraft/Art/Corrugated only, census 2026-12-28): a
        // board slug outside the stock pattern (greyboard-2,
        // envelope-white-100g, an admin row) is not a colour, so it
        // must not leak past the closed list either. Colours
        // (white/kraft/#rrggbb) say nothing about the stock. Only a
        // real custom colour (#rrggbb, the editor's isHex) is exempt:
        // '#corrugated-b' or '#greyboard-2' is a board slug wearing a
        // '#', not a colour, and must not leak either.
        $isColour = fn (?string $slug) => $slug === 'white' || $slug === 'kraft'
            || ($slug !== null && (bool) preg_match('/^#[0-9a-f]{6}$/i', $slug));
        if (self::hasClosedStockList($params) && $material !== null && ! $isColour($material)
            && ! self::isStockSlug($material)) {
            return 'This material is not available for this box.';
        }

        // 10001038, 150011 and 128020 have no recorded-geometry
        // exception for a greyed stock (10001038 greyed B clicks
        // convert to custom corrugated, Kraft 120 g is click-rejected
        // on all three, 150011 custom
        // kraft/art are greyed), so a greyed/unlisted stock smuggled
        // in measuredEditorStock behind a colour material is refused
        // too. Other boxes keep their saved recorded-stock path
        // (e.g. 112310 B-flute).
        $measured = $params['measuredEditorStock'] ?? null;
        // A non-string measuredEditorStock (['corrugated-b'], true, 123)
        // is not a slug at all: JS validateParams refuses it on all
        // three closed-list boxes (10001038, 150011, 128020), so the
        // API must not save what the editor rejects on any of them.
        if (self::hasClosedStockList($params) && $measured !== null && ! is_string($measured)) {
            return 'This material is not available for this box.';
        }
        if (self::hasClosedStockList($params) && is_string($measured) && ! $isColour($measured)) {
            $state = self::isStockSlug($measured) ? self::stockState($params, $measured) : 'none';
            if ($state === 'greyed' || $state === 'none') {
                return 'This material is not available for this box.';
            }
        }

        // 128020 only: a stock material and a different stock in
        // measuredEditorStock must not both pass just because each
        // is enabled. The generator keys bleed off the measured
        // slug (paper 3 mm, corrugated 5 mm), so white-210g at
        // 0.27 mm carrying measured corrugated-b drew a 5 mm bleed
        // design area, and kraft-custom at 0.8 mm carrying measured
        // corrugated-custom did too, while both guards passed.
        // The editor sets measuredEditorStock from the selected
        // stock (drawingForMaterial), so on this box the two slugs
        // agree whenever both name a stock. A colour in
        // measuredEditorStock behind a stock material disagrees
        // the same way: corrugated-custom at 0.8 mm carrying
        // measured 'white' drew the 3 mm paper bleed, because the
        // generator's corrugated test is the measured slug or a
        // caliper above 0.8 mm. A colour material behind a
        // measured stock stays allowed (range-checked below).
        // Mirrors validateParams in index.ts.
        if (self::isDrawer128020($params) && $material !== null && self::isStockSlug($material)
            && is_string($measured) && $measured !== $material
            && (self::isStockSlug($measured) || $isColour($measured))) {
            return 'This material is not available for this box.';
        }

        // A colour (or absent) material must not bypass the measured
        // stock's own range on the closed-list boxes: white-350g is
        // fixed at 0.5 mm and 10001038 E-flute is 1.1-1.5 mm however
        // the design is posted, so the measured stock is
        // range-checked too.
        $rangeSlug = $material !== null && self::isStockSlug($material) ? $material
            : (self::hasClosedStockList($params) && is_string($measured) && self::isStockSlug($measured) ? $measured : $material);
        $range = $rangeSlug !== null ? self::stockThicknessRange($params, $rangeSlug) : null;
        if ($range !== null && self::outside($t, $range[0], $range[1])) {
            return $range[0] === $range[1]
                ? "Thickness must be {$range[0]} mm for this material."
                : "Thickness must be between {$range[0]} and {$range[1]} mm for this material.";
        }

        // Enabled-stock envelope: custom corrugated fills the gaps
        // between grades, so it is one interval. The floor is the
        // thinnest grade the box takes (120 g kraft, 0.14 mm;
        // 150011, 128020 and 10001038 grey 120 g kraft out,
        // click-proven 2026-12-28, and their thinnest enabled stock
        // is art 200 g / custom paper at 0.2 mm, so their floor is
        // 0.2 mm) and the top is the thickest board.
        $min = (self::isFefco0427($params) || self::isDrawer128020($params) || self::isCosmeticsJar($params))
            ? self::FIXED_CALIPER['art-200g'] : self::FIXED_CALIPER['kraft-120g'];
        $max = self::boxMaxThickness($params) ?? 10;
        if (self::outside($t, $min, $max)) {
            return "Thickness must be between {$min} and {$max} mm for this box.";
        }

        return null;
    }

    /** The six Pacdora boxes with a material menu (index.ts isMaterialBox). */
    private static function isMaterialBox(array $params): bool
    {
        $style = $params['style'] ?? null;
        $options = is_array($params['options'] ?? null) ? $params['options'] : [];

        return ($style === 'fefco-0217' && ! empty($params['measuredPaperPreset']))
            || ($style === 'fefco-0300' && ! empty($params['measuredPaperPreset']))
            || ($style === 'mailer' && ! empty($options['sweetBox']))
            || self::isFefco0427($params)
            || self::isCosmeticsJar($params)
            || self::isDrawer128020($params);
    }

    /** Slugs that name a stock (not a colour such as 'white'/'kraft' or a custom colour). */
    private static function isStockSlug(string $slug): bool
    {
        return (bool) preg_match('/^(white|kraft|art)-(\d+g|custom)$/', $slug)
            || (bool) preg_match('/^corrugated-[a-z]+$/', $slug)
            || in_array($slug, ['transparent', 'leatherette', 'linen', 'wrap-paper'], true);
    }

    /**
     * The flutes each of the six boxes takes (boxStock.ts stockOf),
     * short names: 'e' is corrugated-e.
     *
     * @return string[]
     */
    private static function flutes(array $params): array
    {
        $toE = ['n', 'f', 'e'];
        $toB = [...$toE, 'b'];
        $toA = [...$toB, 'c', 'be', 'a'];

        return match (true) {
            // 112310 also offers B, C, BE and A through 5 mm.
            ($params['style'] ?? null) === 'fefco-0217' => $toA,
            // 160010: every single/double wall on; triple wall greyed.
            ($params['style'] ?? null) === 'fefco-0300' => [...$toA, 'bb', 'bc', 'ab', 'ac', 'aa'],
            // 128020: N/F/E/B and custom on; C/BE/A and double wall greyed.
            ($params['style'] ?? null) === 'drawer' => $toB,
            // 10001038: N/F/E and custom on; B and thicker greyed.
            ($params['style'] ?? null) === 'reverse-tuck' => $toE,
            // 15001002 Sweet and 150011 FEFCO 0427 (mailer): up to A on,
            // double wall greyed.
            default => $toA,
        };
    }

    /**
     * Mirror JS truthiness for a box flag: '0', [] and {} are truthy
     * in JS, so the editor draws the flagged box and refuses greyed
     * stocks for them, but PHP empty() calls them empty and the API
     * used to save a greyed design the editor rejects (10001038 B,
     * 150011 kraft 120 g, 128020 custom white). Only null, false, 0,
     * 0.0 and '' are falsy on both sides.
     */
    private static function jsTruthy($value): bool
    {
        return ! in_array($value, [null, false, 0, 0.0, ''], true);
    }

    private static function isFefco0427(array $params): bool
    {
        $options = $params['options'] ?? null;

        return ($params['style'] ?? null) === 'mailer'
            && self::jsTruthy(is_array($options) ? ($options['fefco0427'] ?? null) : null);
    }

    private static function isDrawer128020(array $params): bool
    {
        return ($params['style'] ?? null) === 'drawer'
            && self::jsTruthy($params['drawer128020'] ?? null);
    }

    private static function isCosmeticsJar(array $params): bool
    {
        $options = $params['options'] ?? null;
        $jar = is_array($options) ? ($options['cosmeticsJar'] ?? null) : null;

        return ($params['style'] ?? null) === 'reverse-tuck' && self::jsTruthy($jar);
    }

    /** Boxes whose Pacdora stock list is closed and has no greyed recorded-stock exception. */
    private static function hasClosedStockList(array $params): bool
    {
        return self::isCosmeticsJar($params) || self::isFefco0427($params) || self::isDrawer128020($params);
    }

    /**
     * Whether Pacdora offers this stock for the box: 'on', 'greyed'
     * (shown, but too thick or too thin), 'none' (not shown), or null
     * when its list says nothing (an admin-added material on a box
     * without a closed list). Mirrors boxStock.ts for the six boxes.
     */
    private static function stockState(array $params, string $slug): ?string
    {
        $style = $params['style'] ?? null;
        $fefco0427 = self::isFefco0427($params);
        $drawer = self::isDrawer128020($params);
        $when = fn (bool $ok) => $ok ? 'on' : 'greyed';

        if (in_array($slug, ['transparent', 'art-157g', 'white', 'kraft', 'envelope-white-100g', 'envelope-kraft-120g'], true)) {
            return 'none';
        }
        // 128020 lists White/Kraft/Art/Corrugated only. Its white list
        // is 210/250/300/350/400 g (live 2026-12-28), so 210 g is on.
        if ($drawer && in_array($slug, ['leatherette', 'linen', 'wrap-paper'], true)) {
            return 'none';
        }

        if (preg_match('/^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/', $slug, $m)) {
            $grade = $m[1];
            if ($style === 'fefco-0217') {
                return 'greyed';
            }
            if ($style === 'fefco-0300') {
                return in_array($grade, ['bcb', 'bac', 'baa', 'aca', 'aaa'], true) ? 'greyed' : 'on';
            }
            // Sweet, 0427, Cosmetics Jar and Drawer list double wall disabled.
            return 'greyed';
        }

        if (preg_match('/^corrugated-(n|f|e|b|c|be|a|custom)$/', $slug, $m)) {
            $flutes = self::flutes($params);

            return $when($m[1] === 'custom' ? $flutes !== [] : in_array($m[1], $flutes, true));
        }

        // White 120/190/230 g are not on the live 128020 list
        // (2026-12-28); greyed on 150011, hidden on the other five.
        if (in_array($slug, ['white-120g', 'white-190g', 'white-230g'], true)) {
            return $fefco0427 ? 'greyed' : 'none'; // not listed on 128020
        }

        // 150011 census 2026-12-28: paperboard selects, thickness
        // locked per grade (white 210-400 g, kraft 190/250/350 g,
        // art 200/350 g, custom white 0.2-0.8 mm); only 120 g kraft
        // is greyed there. Custom kraft/art were not opened on
        // 150011, so they stay greyed there until read (boxStock.ts).
        if (preg_match('/^white-(210|250|300|350|400)g$/', $slug)) {
            return 'on';
        }
        if ($slug === 'kraft-120g') {
            // Greyed on all six, 128020 included (click + wait live
            // 2026-12-28: selection stayed White 350 g). No stock table
            // for the six sets lightKraft/allKraft in boxStock.ts.
            return 'greyed';
        }
        if ($slug === 'kraft-350g') {
            return 'on';
        }
        if ($fefco0427 && in_array($slug, ['kraft-custom', 'art-custom'], true)) {
            return 'greyed';
        }
        if (in_array($slug, ['white-custom', 'kraft-190g', 'kraft-250g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom'], true)) {
            return 'on';
        }

        // Closed Pacdora lists: an admin-library row Pacdora does not
        // list for these templates is not offered. 10001038's picker
        // list is likewise closed (White/Kraft/Art/Corrugated grades
        // only, census 2026-12-28, mirroring boxStock.ts), so an
        // unknown slug is 'none' here too, not a null leak through
        // the API. 160010 keeps the admin-materials feature (null).
        $closedList = $style === 'fefco-0217' || $drawer || self::isCosmeticsJar($params)
            || ($style === 'mailer' && (! empty($params['options']['sweetBox']) || $fefco0427));

        return $closedList ? 'none' : null;
    }

    /** The thickest board the box takes, in mm (boxStock.ts boxMaxThickness). */
    private static function boxMaxThickness(array $params): ?float
    {
        // 10001038 E-flute and custom corrugated top out at 1.5 mm.
        if (self::isCosmeticsJar($params)) {
            return 1.5;
        }
        // 112310's recorded custom corrugated range is 0.8-5 mm, kept
        // even though the named B+ grades are greyed.
        if (($params['style'] ?? null) === 'fefco-0217') {
            return 5.0;
        }
        $flutes = self::flutes($params);
        $top = null;
        foreach (array_keys(self::FLUTE_RANGE) as $grade) {
            if (in_array($grade, $flutes, true)) {
                $top = $grade;
            }
        }
        if ($top === null) {
            return null;
        }
        [$low, $high] = self::FLUTE_RANGE[$top];
        $order = array_keys(self::FLUTE_RANGE);
        $next = $order[array_search($top, $order, true) + 1] ?? null;

        return $top !== 'ab' && $next !== null && $high >= self::FLUTE_RANGE[$next][0] ? (float) $low : (float) $high;
    }

    /**
     * A stock's thickness range on this box (index.ts
     * stockThicknessRange). Null when the range is not known locally
     * (a library grade such as white 120 g): the envelope still applies.
     *
     * @return array{0: float, 1: float}|null
     */
    private static function stockThicknessRange(array $params, string $slug): ?array
    {
        // No per-box caliper adjustment remains for the six boxes.
        // White 350 g on 128020 is fixed at 0.5 mm (live 2026-12-28,
        // FREE account), so FIXED_CALIPER below gives its range.
        $boxMax = self::boxMaxThickness($params);
        if ($slug === 'corrugated-custom') {
            return [self::CUSTOM_FLUTE_MIN, max($boxMax ?? self::FLUTE_RANGE['ab'][1], self::CUSTOM_FLUTE_MIN)];
        }
        if (preg_match('/^corrugated-([a-z]+)$/', $slug, $m) && isset(self::FLUTE_RANGE[$m[1]])) {
            [$min, $top] = self::FLUTE_RANGE[$m[1]];

            // Cut off at the thickest board the box takes (10001038
            // E-flute tops out at 1.5 mm); a flute past that keeps its
            // own range, so a saved design still validates at its caliper.
            return [(float) $min, $boxMax !== null && $boxMax >= $min ? min($top, $boxMax) : (float) $top];
        }
        if (isset(self::PAPER_RANGE[$slug])) {
            return self::PAPER_RANGE[$slug];
        }
        $fixed = self::FIXED_CALIPER[$slug] ?? null;

        return $fixed === null ? null : [$fixed, $fixed];
    }

    private static function outside(float $mm, float $min, float $max): bool
    {
        return $mm < $min - self::ROUNDING || $mm > $max + self::ROUNDING;
    }
}
