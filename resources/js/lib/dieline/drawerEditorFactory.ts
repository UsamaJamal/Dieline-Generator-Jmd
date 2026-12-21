import type { BoxParams } from '../../types/design';

/** Recorded Pacdora 128030 input values for a new Drawer Box, not a size-mode conversion. */
export function freshDrawerBoxFactoryParams(params: BoxParams, routeSlug: string | null, productSlug: string, eligible: boolean): BoxParams | undefined {
    if (!eligible || routeSlug !== 'drawer-box' || productSlug !== 'drawer-box' ||
        params.style !== 'drawer' || params.construction !== 'folding' || params.unit !== 'mm' ||
        Object.values(params.options ?? {}).some(Boolean) || Object.values(params.flapSizes ?? {}).some(value => value !== undefined)) return;
    return { ...params, length: 201.6, width: 101.6, depth: 50.6 };
}
