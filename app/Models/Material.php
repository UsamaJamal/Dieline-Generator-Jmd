<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/**
 * Board and wrap-paper materials. `properties` holds what the editor needs to draw them:
 * outside / inside colour, roughness and bump strength for the 3D view, and which kinds of box
 * can be made of the material.
 */
class Material extends Model
{
    public const CATEGORIES = [
        'board' => 'Board (folding / corrugated)',
        'greyboard' => 'Greyboard (inside a rigid box)',
        'wrap' => 'Wrap paper (rigid)',
    ];

    public const GROUPS = [
        'White Paperboard' => 'White Paperboard',
        'Kraft Paperboard' => 'Kraft Paperboard',
        'Art Paper' => 'Art Paper',
        'Corrugated Board' => 'Corrugated Board',
        'Greyboard' => 'Greyboard',
        'Rigid & Wrap' => 'Rigid & Wrap',
        'Specialty' => 'Specialty',
    ];

    /** Kinds of box, matching BoxKind in resources/js/lib/dieline/boxKind.ts. */
    public const CONSTRUCTIONS = [
        'folding' => 'Folding cartons',
        'tray' => 'Trays & displays',
        'paper' => 'Bags & envelopes',
        'mailer' => 'Mailer boxes',
        'corrugated' => 'Shipping boxes',
        'rigid' => 'Rigid boxes',
    ];

    public const CONSTRUCTION_HINTS = [
        'folding' => 'Tuck, window, snap / auto lock, seal end, sleeve, gable, burger, popcorn, pillow, hexagon, octagon, drawer, lid & base, folder.',
        'tray' => 'Open, self-locking, four corner and tuck top trays, bakery, carry handle, flip top, counter display, box insert, roofing cord box, flip top gift box, hexagon box with lid, board game box with lid, cake paper bag.',
        'paper' => 'Shopping bag, envelope.',
        'mailer' => 'Corrugated mailer box.',
        'corrugated' => 'RSC (0201), 0200, 0203, five panel folder.',
        'rigid' => 'Magnetic, lid & base, drawer, shoulder, book. Greyboards are the board; anything else is the wrap paper.',
    ];

    protected $fillable = [
        'name',
        'slug',
        'image',
        'category',
        'properties',
        'active',
    ];

    protected function casts(): array
    {
        return [
            'properties' => 'array',
            'active' => 'boolean',
        ];
    }

    /** The picker group of a material that has none set. */
    public static function defaultGroup(?string $category): string
    {
        return match ($category) {
            'wrap' => 'Rigid & Wrap',
            'greyboard' => 'Greyboard',
            default => 'White Paperboard',
        };
    }

    /** @param  Builder<Material>  $query */
    public function scopeActive(Builder $query): void
    {
        $query->where('active', true);
    }

    /**
     * Same shape as the editor's MATERIAL_COLORS entries (resources/js/lib/three/materials.ts).
     *
     * @return array<string, mixed>
     */
    public function toLibraryArray(): array
    {
        $p = $this->properties ?? [];

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'category' => $this->category,
            'group' => $p['group'] ?? self::defaultGroup($this->category),
            'thicknessMm' => isset($p['thicknessMm']) && is_numeric($p['thicknessMm']) ? (float) $p['thicknessMm'] : null,
            'customizable' => (bool) ($p['customizable'] ?? false),
            'sortOrder' => (int) ($p['sortOrder'] ?? 0),
            'outside' => $p['outside'] ?? '#f8fafc',
            'inside' => $p['inside'] ?? ($p['outside'] ?? '#eef1f4'),
            'roughness' => (float) ($p['roughness'] ?? 0.8),
            'bumpScale' => (float) ($p['bumpScale'] ?? 0),
            'constructions' => array_values($p['constructions'] ?? array_keys(self::CONSTRUCTIONS)),
            'image_url' => filled($this->image) ? Storage::disk('public')->url($this->image) : null,
        ];
    }
}
