import type { BoxOptions, BoxParams } from '@/types/design';
import type { ProductItem } from './types';

/** Options as a stable string: unset / false values dropped, keys sorted. */
export function optionsKey(options: BoxOptions | undefined): string {
    if (!options) return '';
    const entries = Object.entries(options)
        .filter(([, v]) => v !== undefined && v !== null && v !== false)
        .sort(([a], [b]) => a.localeCompare(b));
    return JSON.stringify(entries);
}

/**
 * The product the current box matches: same style and same options (so "Window Box" and
 * "Reverse Tuck Box", both reverse tuck, are told apart), else the first product of the style.
 */
export function matchProduct(products: ProductItem[], params: BoxParams | null | undefined, preferredSlug?: string | null): ProductItem | undefined {
    if (!params) return undefined;
    // Some catalogue cards have identical parameters (Rigid Lid & Base and Luxury Box with Lid).
    // Keep the card the visitor opened or explicitly picked while its style still matches.
    const preferred = preferredSlug ? products.find(p => p.slug === preferredSlug && p.style === params.style) : undefined;
    if (preferred) return preferred;
    if (params.doubleDoorAlias && params.style === 'rigid-double-door-open' && params.rigidCoreProfile === 362080) {
        const entry = products.find(p => p.slug === 'double-door-luxury-box');
        if (entry) return entry;
    }
    const sameStyle = products.filter((p) => p.style === params.style);
    const key = optionsKey(params.options);
    const sameDimensions = (candidate: BoxParams) =>
        candidate.length === params.length &&
        candidate.width === params.width &&
        candidate.depth === params.depth &&
        candidate.thickness === params.thickness &&
        candidate.unit === params.unit;

    const sameProfile = (candidate: BoxParams) => (candidate.rigidCoreProfile ?? undefined) === (params.rigidCoreProfile ?? undefined)
        && !!candidate.hanging102052 === !!params.hanging102052
        && !!candidate.tuckBottle110430 === !!params.tuckBottle110430
        && !!candidate.christmas112031 === !!params.christmas112031
        && !!candidate.flipTop158230 === !!params.flipTop158230
        && !!candidate.squarePerfume36018008 === !!params.squarePerfume36018008
        && !!candidate.snapCover362110 === !!params.snapCover362110
        && !!candidate.bookLuxury360091 === !!params.bookLuxury360091;
    // The 128020 Drawer Gift Box shares the drawer style and empty options
    // with the generic 128030 drawer; only its drawer128020 flag tells them
    // apart once the size is edited away from either preset.
    const sameDrawerFlag = (p: ProductItem) => !!p.default_params.drawer128020 === !!params.drawer128020;
    // Multiple cards can share a base style (for example Gable Box and Gable Top Box).
    // Match their profile and actual preset dimensions before falling back to the style's first card.
    return (
        sameStyle.find((p) => sameProfile(p.default_params) && sameDrawerFlag(p) && optionsKey(p.default_params.options) === key && sameDimensions(p.default_params)) ??
        sameStyle.find((p) => sameProfile(p.default_params) && sameDrawerFlag(p) && optionsKey(p.default_params.options) === key) ??
        sameStyle.find((p) => sameProfile(p.default_params) && sameDrawerFlag(p)) ??
        sameStyle.find((p) => sameProfile(p.default_params) && optionsKey(p.default_params.options) === key && sameDimensions(p.default_params)) ??
        sameStyle.find((p) => sameProfile(p.default_params) && optionsKey(p.default_params.options) === key) ??
        sameStyle.find((p) => sameProfile(p.default_params)) ??
        sameStyle.find((p) => sameDrawerFlag(p) && optionsKey(p.default_params.options) === key && sameDimensions(p.default_params)) ??
        sameStyle.find((p) => sameDrawerFlag(p) && optionsKey(p.default_params.options) === key) ??
        sameStyle.find(sameDrawerFlag) ??
        sameStyle.find((p) => optionsKey(p.default_params.options) === key && sameDimensions(p.default_params)) ??
        sameStyle.find((p) => optionsKey(p.default_params.options) === key) ??
        sameStyle[0]
    );
}
