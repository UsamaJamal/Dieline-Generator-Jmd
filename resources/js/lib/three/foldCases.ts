import products from '../../fixtures/products.json';
import type { BottomStyle, BoxParams, BoxStyle } from '../../types/design';
import { SUPPORTED_STYLES, validateParams } from '../dieline';

/** Same rule as Product::constructionFor (app/Models/Product.php). */
const constructionFor = (style: BoxStyle): BoxParams['construction'] =>
    style.startsWith('rigid-') ? 'rigid' : style === 'mailer' || style === 'rsc' ? 'corrugated' : 'folding';

/** A plain box of a style no product uses yet, so a new generator is checked from day one. */
function plainBox(style: BoxStyle): BoxParams {
    const construction = constructionFor(style);
    const size =
        construction === 'corrugated'
            ? { length: 220, width: 160, depth: 70, thickness: 1.5 }
            : construction === 'rigid'
              ? { length: 200, width: 150, depth: 60, thickness: 2 }
              : { length: 120, width: 80, depth: 40, thickness: 0.4 };
    return { style, ...size, unit: 'mm', construction };
}

/**
 * Every box the 3D open / close animation must get right (tests only): each seeded product,
 * a plain box of every style the engine can draw (even before a product uses it), every option
 * of the tuck end family, and each folding product in a flat and a tall size.
 */
export function foldCases(): { name: string; params: BoxParams }[] {
    const seeded = (products as { slug: string; params: BoxParams }[]).map((p) => ({ name: p.slug, params: p.params }));
    const cases = [...seeded];
    for (const style of SUPPORTED_STYLES) cases.push({ name: `plain ${style}`, params: plainBox(style) });
    const tuck = seeded.find((p) => p.name === 'reverse-tuck')!.params;
    for (const style of ['reverse-tuck', 'straight-tuck'] as const) {
        for (const bottom of ['tuck', 'snap-lock', 'auto-lock'] as BottomStyle[]) {
            for (const hangTab of [false, true]) {
                cases.push({ name: `${style} bottom=${bottom} hang=${hangTab}`, params: { ...tuck, style, options: { bottom, hangTab } } });
            }
        }
    }
    for (const flaps of ['rsc', 'hsc', 'fol'] as const) {
        const rsc = seeded.find((p) => p.params.style === 'rsc')!.params;
        cases.push({ name: `rsc flaps=${flaps}`, params: { ...rsc, options: { flaps } } });
    }
    for (const { name, params } of seeded) {
        if (params.construction === 'rigid') continue;
        cases.push({ name: `${name} flat`, params: { ...params, depth: Math.max(20, Math.round(params.depth * 0.45)) } });
        cases.push({ name: `${name} tall`, params: { ...params, depth: Math.round(params.depth * 2) } });
    }
    // A size the editor would refuse (e.g. a pillow box deeper than half its width) is no case.
    return cases.filter((c) => validateParams(c.params).length === 0);
}
