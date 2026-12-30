import type { BoxParams } from '@/types/design';

/**
 * Boxes whose pieces are called something else than their part keys. Pacdora 16302001's cross-shaped piece (`tray`) is
 * the lid and its scalloped one (`insert`) the box: its 3D view, 25 December 2026.
 */
const OWN_PART_NAMES: Partial<Record<BoxParams['style'], Record<string, string>>> = {
    'slide-square-gift': { tray: 'Lid', insert: 'Box' },
};

/** The name of a box's piece where that is not its part key; undefined for every other box. */
export function ownPartName(style: BoxParams['style'] | undefined, part: string | null | undefined): string | undefined {
    return style && part ? OWN_PART_NAMES[style]?.[part] : undefined;
}
