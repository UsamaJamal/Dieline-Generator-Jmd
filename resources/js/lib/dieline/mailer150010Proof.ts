import { customMailerManufacture, mailer150010Manufacture, mailer150010Stock } from './styles/mailer150010Stock';
import type { BoxParams, BoxSource, DielineResult } from '../../types/design';
import {
    standardMailer150010B3Inside, standardMailer150010B3Manufacture,
    standardMailer150010E15Manufacture, standardMailer150010White50Manufacture,
} from './mailer150010B3Manufacture';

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
    if (mailer150010Manufacture(source.params, material)) return;
    const { length, width, depth, unit, thickness, flapSizes } = source.params;
    const result = standardMailer150010B3Inside({
        templateId: '150010', sizeMode: 'inside', material, unit, length, width, depth, thickness, flapOverrides: flapSizes,
    });
    return result ? { ...result, panels: [], safePath: '' } : undefined;
}

const cases = [
    { material: 'white-350g', thickness: .5, generate: standardMailer150010White50Manufacture },
    { material: 'corrugated-e', thickness: 1.5, generate: standardMailer150010E15Manufacture },
    { material: 'corrugated-b', thickness: 3, generate: standardMailer150010B3Manufacture },
] as const;
type Status = 'inside' | 'manufacture';
const close = (a: number, b: number) => Math.abs(a - b) < .001;

function activeStock(source: BoxSource, material: string) {
    if (source.kind !== 'parametric' || !(freshMailerInside in source) || !plainMailer(source.params)
        || source.params.unit !== 'mm' || Object.values(source.params.flapSizes ?? {}).some(v => v !== undefined)) return;
    return cases.find(c => material === c.material && close(source.params.thickness, c.thickness));
}

/** New designs use the entered knife dimensions directly. Older editors store the inverse inside sizes. */
export function measuredMailerEditorInputs(source: BoxSource, material: string, mode: Status): Partial<BoxParams> | undefined {
    const stock = activeStock(source, material);
    if (!stock || (mode === 'inside' && stock.material !== 'corrugated-b')) return;
    if (source.kind === 'parametric' && (source.params.mailer150010Manufacture === 'all-stocks' || source.params.mailer150010Manufacture === 'custom')) {
        return { length: 315, width: 202, depth: 62, mailer150010BInside: mode === 'inside' ? true : undefined };
    }
    if (mode === 'inside') return { length: 315, width: 202, depth: 62 };
    const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));
    const t = stock.thickness;
    const inset = clamp(3 * t, 2.5, 9) + clamp(.4 * t, .3, 1.5);
    const caliper = clamp(1.35 * t, t, 4);
    return { length: 315 - 2 * (inset + 1.65 * t), width: 202 - caliper, depth: 62 - caliper };
}

/** The verified 2D machining vectors: the editable panel map and 3D geometry remain unchanged. */
export function measuredMailerEditorSheet(source: BoxSource, material: string, ordinary: DielineResult | null) {
    const stock = activeStock(source, material);
    if (!stock || !ordinary || source.kind !== 'parametric') return;
    if (mailer150010Manufacture(source.params, material) && ordinary.dxfBleed) {
        return { mode: 'manufacture' as const, sheet: ordinary };
    }
    // A resized Manufacture profile does not have an archived proof at that size.
    if (customMailerManufacture(source.params, material)) return;
    // Inner 300 × 200 × 60 on E also gives a 315 × 202 × 62 knife.
    // Keep the active stock's inner contour instead of substituting the archive.
    if (mailer150010Stock({ ...source.params, measuredEditorStock: material }) && ordinary.dxfBleed) {
        return { mode: 'inside' as const, sheet: ordinary };
    }
    const { length, width, depth } = source.params;
    const inside = stock.material === 'corrugated-b' && close(length, 315) && close(width, 202) && close(depth, 62);
    const knife = ordinary.sizes?.knife;
    if (!inside && (!knife || !close(knife.length, 315) || !close(knife.width, 202) || !close(knife.depth, 62))) return;
    const input = { templateId: '150010', unit: 'mm', length: 315, width: 202, depth: 62, material: stock.material, thickness: stock.thickness };
    const mode: Status = inside ? 'inside' : 'manufacture';
    const vectors = (inside ? standardMailer150010B3Inside : stock.generate)({ ...input, sizeMode: mode });
    if (!vectors || !close(ordinary.overallSize.width, vectors.overallSize.width) || !close(ordinary.overallSize.height, vectors.overallSize.height)) return;
    return { mode, sheet: { ...ordinary, ...vectors, safePath: '', solidCreasePaths: undefined } };
}
