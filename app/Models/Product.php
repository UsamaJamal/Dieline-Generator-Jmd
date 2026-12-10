<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    /** Box styles, matching BoxStyle in resources/js/types/design.ts. */
    public const STYLES = [
        'mailer' => 'Mailer',
        'reverse-tuck' => 'Reverse Tuck',
        'straight-tuck' => 'Straight Tuck',
        'burger' => 'Burger',
        'tray' => 'Tray',
        'sleeve' => 'Sleeve',
        'rigid-lid-base' => 'Rigid Lid & Base',
        'rigid-magnetic' => 'Rigid Magnetic',
        'rigid-drawer' => 'Rigid Drawer',
        'rigid-shoulder' => 'Rigid Shoulder',
        'rigid-book' => 'Rigid Book',
        'rigid-tube' => 'Paper Tube Box (cylinder)',
        'rsc' => 'Shipping Box (FEFCO 0201 / 0200 / 0203)',
        'lid-base' => 'Lid & Base (folding)',
        'self-lock-tray' => 'Self-Locking Tray',
        'hinged-lid-tray' => 'Tuck Top Tray (cake / pizza)',
        'drawer' => 'Drawer Box (folding)',
        'gable' => 'Gable Box',
        'carry-handle' => 'Carry Handle Box',
        'flip-top' => 'Flip Top Box',
        'display' => 'Counter Display Box',
        'pillow' => 'Pillow Box',
        'shopping-bag' => 'Paper Shopping Bag',
        'polygon' => 'Hexagon / Octagon Box',
        'popcorn' => 'Popcorn Box',
        'envelope' => 'Envelope',
        'folder' => 'Presentation Folder',
        'insert' => 'Box Insert',
    ];

    /**
     * Options each style understands, matching STYLE_OPTIONS in resources/js/lib/dieline/index.ts.
     * The admin form only shows these; a product of one style can be saved with different options
     * to make a variant (e.g. "Window Box" = reverse tuck + window).
     */
    public const STYLE_OPTIONS = [
        'reverse-tuck' => ['bottom', 'hangTab', 'window'],
        'straight-tuck' => ['bottom', 'hangTab', 'window'],
        'gable' => ['bottom', 'window'],
        'carry-handle' => ['bottom', 'window'],
        'flip-top' => ['bottom', 'window'],
        'rsc' => ['flaps'],
        'lid-base' => ['window'],
        'hinged-lid-tray' => ['window'],
        'drawer' => ['window'],
        'pillow' => ['window'],
        'shopping-bag' => ['window'],
        'polygon' => ['sides', 'window'],
        'envelope' => ['window'],
        'insert' => ['holes'],
    ];

    public const BOTTOMS = ['tuck' => 'Tuck', 'snap-lock' => 'Snap lock (1-2-3)', 'auto-lock' => 'Auto lock (crash lock)'];

    public const FLAPS = ['rsc' => 'Flaps meet (RSC, 0201)', 'fol' => 'Full overlap (0203)', 'hsc' => 'Open top (HSC, 0200)'];

    protected $fillable = [
        'name',
        'slug',
        'style',
        'construction',
        'default_params',
        'glb_url',
        'thumbnail',
        'active',
    ];

    protected function casts(): array
    {
        return [
            'default_params' => 'array',
            'active' => 'boolean',
        ];
    }

    public static function constructionFor(string $style): string
    {
        return match (true) {
            str_starts_with($style, 'rigid-') => 'rigid',
            in_array($style, ['mailer', 'rsc'], true) => 'corrugated',
            default => 'folding',
        };
    }

    public static function supportsOption(?string $style, string $option): bool
    {
        return in_array($option, self::STYLE_OPTIONS[$style] ?? [], true);
    }

    /** Keeps only the options the style understands, with the types the dieline engine expects. */
    public static function cleanOptions(string $style, array $options): array
    {
        $clean = [];
        foreach (self::STYLE_OPTIONS[$style] ?? [] as $key) {
            $value = $options[$key] ?? null;
            if ($value === null || $value === '' || $value === []) {
                continue;
            }
            $clean[$key] = match ($key) {
                'window', 'hangTab' => (bool) $value,
                'sides' => (int) $value === 8 ? 8 : 6,
                'holes' => [
                    'rows' => max(1, min(12, (int) ($value['rows'] ?? 2))),
                    'cols' => max(1, min(12, (int) ($value['cols'] ?? 3))),
                    'shape' => ($value['shape'] ?? 'round') === 'square' ? 'square' : 'round',
                ],
                default => (string) $value,
            };
            if ($clean[$key] === false) {
                unset($clean[$key]);
            }
        }

        return $clean;
    }

    protected static function booted(): void
    {
        // The editor reads style/construction from default_params (BoxParams), so keep them in sync.
        static::saving(function (Product $product) {
            $params = $product->default_params ?? [];
            $params['style'] = $product->style;
            $params['construction'] = $product->construction;
            foreach (['length', 'width', 'depth', 'thickness'] as $key) {
                if (isset($params[$key]) && is_numeric($params[$key])) {
                    $params[$key] = (float) $params[$key];
                }
            }
            if ($product->construction !== 'rigid') {
                unset($params['rigid']);
            } elseif (isset($params['rigid']) && is_array($params['rigid'])) {
                $params['rigid'] = array_map(
                    fn ($v) => is_numeric($v) ? (float) $v : $v,
                    array_filter($params['rigid'], fn ($v) => $v !== null && $v !== ''),
                );
            }
            $options = self::cleanOptions($product->style, is_array($params['options'] ?? null) ? $params['options'] : []);
            if ($options) {
                $params['options'] = $options;
            } else {
                unset($params['options']);
            }
            $product->default_params = $params;
        });
    }
}
