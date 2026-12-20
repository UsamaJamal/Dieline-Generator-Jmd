import type { BoxParams, BoxSource, DielineResult } from '../../types/design';
import { standardMailer150010B3Inside } from './mailer150010B3Manufacture';

// A route-bound, freshly opened editor may offer a reference proof. Symbols survive in-memory
// source updates and undo, but cannot be written to a saved design, draft, or share payload.
const freshMailerInside = Symbol('fresh-mailer-150010-inside');

const plainMailer = (params: BoxParams) =>
    params.style === 'mailer' && params.construction === 'corrugated' &&
    !Object.values(params.options ?? {}).some((value) => value !== false && value !== undefined);

export function freshEditorProductSource(params: BoxParams, routeProductSlug: string | null, productSlug: string): BoxSource {
    const source = { kind: 'parametric' as const, params };
    if (routeProductSlug !== 'mailer-box' || productSlug !== routeProductSlug || !plainMailer(params)) return source;
    const provenSource = { ...source, [freshMailerInside]: true };
    return provenSource;
}

export function measuredMailerProof(source: BoxSource, material: string): DielineResult | undefined {
    if (source.kind !== 'parametric' || !(freshMailerInside in source) || !plainMailer(source.params)) return;
    const { length, width, depth, unit, thickness, flapSizes } = source.params;
    const result = standardMailer150010B3Inside({
        templateId: '150010', sizeMode: 'inside', material, unit, length, width, depth, thickness, flapOverrides: flapSizes,
    });
    return result ? { ...result, panels: [], safePath: '' } : undefined;
}
