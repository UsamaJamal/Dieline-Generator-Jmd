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
export function matchProduct(products: ProductItem[], params: BoxParams | null | undefined): ProductItem | undefined {
    if (!params) return undefined;
    const sameStyle = products.filter((p) => p.style === params.style);
    const key = optionsKey(params.options);
    return sameStyle.find((p) => optionsKey(p.default_params.options) === key) ?? sameStyle[0];
}
