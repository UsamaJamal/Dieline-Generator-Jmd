import type { BoxParams, DielineResult, Pt } from '../../../types/design';
import { arcPoints, polygonToPath, pt } from '../geometry';
import { buildDielineResult } from '../result';
import { sleevePanels } from './trays';

export const SLEEVE_240012_WHITE_050 = 'pacdora-240012-manufacture-white-350g-55x20x105';

export function generateMeasuredSleeve240012(
    params: BoxParams,
    selection: { profile?: string; material?: string; sizeMode?: string },
): DielineResult | undefined {
    if (selection.profile !== SLEEVE_240012_WHITE_050 || selection.material !== 'white-350g' || selection.sizeMode !== 'manufacture' ||
        params.style !== 'sleeve' || params.unit !== 'mm' || params.construction !== 'folding' || params.length !== 55 ||
        params.width !== 20 || params.depth !== 105 || params.thickness !== .5 ||
        Object.keys(params.options ?? {}).length || Object.keys(params.flapSizes ?? {}).length) return undefined;

    const g = 7.5, { length: L, width: W, depth: H } = params;
    const r = 8, inset = 8, b = 3;
    const right = g + 2 * L + 2 * W - params.thickness;
    const topStart = g + L + W;
    const bottomCentre = g + inset + r, topCentre = topStart + L - inset - r;
    const roundedFace = (start: number, centre: number) => [
        pt(start, 0), ...arcPoints(pt(centre, 0), r, Math.PI, 0, 90), pt(start + L, 0),
        pt(start + L, H), pt(start, H),
    ];
    const panels = sleevePanels(params).map(panel => {
        if (panel.id === 'bottom') return { ...panel, polygon: roundedFace(g, bottomCentre) };
        if (panel.id === 'top') return { ...panel, polygon: roundedFace(topStart, topCentre) };
        if (panel.id === 'side-left') return { ...panel, polygon: panel.polygon.map(p => pt(Math.min(p.x, right), p.y)) };
        return panel;
    });
    const result = buildDielineResult(panels, { bleed: b });
    // The reference's print contour starts at the glue seam's allowance, excludes
    // the adhesive wing and uses 45° quadratic segments at the thumb-lip reliefs.
    const rb = r - b;
    const relief = (x: number): Pt[] => {
        const curve: Pt[] = [];
        for (let quadrant = 0; quadrant < 4; quadrant++) {
            const a = Math.PI - quadrant * Math.PI / 4, e = a - Math.PI / 4, m = (a + e) / 2;
            const p0 = pt(x + rb * Math.cos(a), rb * Math.sin(a));
            const p1 = pt(x + (rb / Math.cos(Math.PI / 8)) * Math.cos(m), (rb / Math.cos(Math.PI / 8)) * Math.sin(m));
            const p2 = pt(x + rb * Math.cos(e), rb * Math.sin(e));
            for (let i = quadrant ? 1 : 0; i <= 24; i++) {
                const t = i / 24, u = 1 - t;
                curve.push(pt(u * u * p0.x + 2 * t * u * p1.x + t * t * p2.x, u * u * p0.y + 2 * t * u * p1.y + t * t * p2.y));
            }
        }
        return [pt(x - rb, -b), ...curve, pt(x + rb, -b)];
    };
    const bleedPath = polygonToPath([pt(g - b, -b), ...relief(bottomCentre), ...relief(topCentre),
        pt(right + b, -b), pt(right + b, H + b), pt(g - b, H + b)]);
    return { ...result, bleedPath, dxfBleed: true };
}
