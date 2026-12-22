import type { BoxParams } from '@/types/design';
import { polygonsToPath, pt } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import profiles from '../reference/burger-158140-editor.json';

// 158140 has a measured print contour around the two interlocking trays.
// Keep the existing parametric cuts, scores and folding model. Only the
// exact standard Manufacture profiles have a captured print contour.
export function burgerPrint(params: BoxParams) {
    const stock = params.measuredEditorStock;
    if (params.style !== 'burger' || !stock || !Object.hasOwn(profiles.stocks, stock)
        || params.unit !== 'mm' || params.construction !== 'folding' || !params.flapSizes?.standard
        || params.length !== 115 || params.width !== 115 || params.depth !== 85
        || Object.values(params.options ?? {}).some(Boolean)
        || Object.entries(params.flapSizes).some(([k, v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)) return;
    const row = profiles.stocks[stock as keyof typeof profiles.stocks];
    if (Math.abs(params.thickness - row.t) > 1e-7) return;
    const bleed = Math.max(0, Math.min(15, params.flapSizes.bleed ?? row.bleedMm));
    if (bleed !== row.bleedMm) return { bleed };
    const contour = profiles.margins[String(bleed) as keyof typeof profiles.margins];
    const contours = svgPathToPolylines(contour);
    const bleedPath = polygonsToPath(contours.map(c => c.pts.map(p => pt(p.x - bleed, p.y - bleed))));
    return { bleed, bleedPath };
}
