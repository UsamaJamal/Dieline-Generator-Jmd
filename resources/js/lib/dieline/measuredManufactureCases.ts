import type { BoxSource } from '../../types/design';
import type { MeasuredManufactureCase } from './measuredManufactureTypes';
import { sealEndManufactureProof } from './measuredSealEndCase';
import { measuredFivePanelManufactureCases, measuredRscManufactureCases } from './measuredFivePanelAndRsc';
import { selfLockTrayManufactureProof } from './selfLockTrayManufactureProof';
import { sleeveManufactureProof, fourCornerManufactureProof } from './smallManufactureProofs';
import { openTrayManufactureProof } from './measuredOpenTrayCase';
import { standardMailerManufactureCases } from './standardMailerManufactureCases';

// Add only cases whose cut, score and bleed have passed against the exact native Manufacture DXF.
const cases: readonly MeasuredManufactureCase[] = [
    sealEndManufactureProof,
    ...measuredFivePanelManufactureCases,
    ...measuredRscManufactureCases,
    selfLockTrayManufactureProof,
    sleeveManufactureProof,
    fourCornerManufactureProof,
    openTrayManufactureProof,
    ...standardMailerManufactureCases,
];

const boundFreshManufacture = Symbol('bound fresh product for measured Manufacture cases');

/** Only called when handling a fresh server-bound product, after the saved/shared branches. */
export function withFreshManufactureProduct(
    source: BoxSource,
    boundSlug: string | null,
    activeProduct: { id: number; slug: string },
    eligibleProduct: boolean,
): BoxSource {
    if (!eligibleProduct || !boundSlug || boundSlug !== activeProduct.slug || source.kind !== 'parametric'
        || !cases.some((candidate) => candidate.slug === boundSlug && candidate.style === source.params.style)) return source;
    const marked = { ...source, [boundFreshManufacture]: boundSlug };
    return marked;
}

export function manufactureCasesForSource(
    source: BoxSource,
    pathname: string | undefined,
    activeSavedDesignId: number | null,
): readonly MeasuredManufactureCase[] {
    if (activeSavedDesignId !== null || source.kind !== 'parametric' || !(boundFreshManufacture in source)) return [];
    const slug = source[boundFreshManufacture];
    if (typeof slug !== 'string' || pathname !== `/editor/${slug}`) return [];
    return cases.filter((candidate) => candidate.slug === slug && candidate.style === source.params.style);
}
