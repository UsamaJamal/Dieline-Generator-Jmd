import type { BoxParams, DielineResult, Pt } from '@/types/design';
import { polygonToPath, pt, segmentToPath } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import ampoule45 from '../reference/ampoule-10201104-45.json';
import profiles from '../reference/paper-editor-20261221.json';

export function squareAmpouleGrade(p: BoxParams, stock = p.measuredEditorStock) {
    if (p.style !== 'buttonhole-ampoule' || !p.measuredPaperPreset || !p.flapSizes?.standard ||
        p.unit !== 'mm' || p.construction !== 'folding' || Object.values(p.options ?? {}).some(Boolean) ||
        p.length !== 45 || p.width !== 45 || p.depth !== 60 || !stock || !Object.hasOwn(ampoule45.stocks, stock)) return;
    return ampoule45.stocks[stock as keyof typeof ampoule45.stocks];
}

// The envelope SVG has a small top margin above the circular seal crown.
// Keep all layers, panel boundaries and the locking slit in one coordinate frame.
const crownY = .4534248285904141 + Math.sqrt(25 - 1.54021119343069 ** 2) - 5;

function contours(d: string, y0: number, margin = 0) {
    return svgPathToPolylines(d, { precise: true }).map(({ pts, closed }) => {
        const points = pts.map(p => pt(p.x - margin, p.y - margin - y0));
        const last = points.at(-1)!;
        if (closed && Math.hypot(points[0].x - last.x, points[0].y - last.y) < 1e-7) points.pop();
        const path = polygonToPath(points);
        return { points, path: closed ? path : path.replace(/ Z$/, '') };
    });
}

export function applyMeasuredPaperLayers(p: BoxParams, result: DielineResult): DielineResult {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !stock || p.unit !== 'mm' || p.construction === 'rigid' ||
        !p.flapSizes?.standard || Object.values(p.options ?? {}).some(Boolean) ||
        Object.entries(p.flapSizes).some(([k,v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)) return result;
    const slug = p.style === 'envelope' ? 'envelope' : p.style === 'barbie-gift' ? 'barbie-gift-box'
        : p.style === 'buttonhole-ampoule' ? 'buttonhole-ampoule-box' : undefined;
    if (!slug) return result;
    const source = slug === 'buttonhole-ampoule-box' && p.length === 45 ? ampoule45 : profiles[slug];
    if (!Object.hasOwn(source.stocks, stock)) return result;
    const grade = (source.stocks as Record<string, {t: number; index: number}>)[stock];
    if ([...source.input, grade.t].some((n,i) => Math.abs(n - [p.length,p.width,p.depth,p.thickness][i]) > 1e-7)) return result;
    const row = source.paths[grade.index];
    const bleed = result.bleed ?? 3;
    // A stock change can retain the preceding bleed. Only share an alternate
    // margin when the entire underlying cutting profile is identical.
    const margin = row.bleedMm === bleed ? row : source.paths.find(r => r.bleedMm === bleed && r.cut === row.cut);
    if (bleed && !margin && source !== ampoule45) return result;
    const y0 = slug === 'envelope' ? crownY : 0;
    const cuts = contours(row.cut, y0);
    if (slug === 'envelope') {
        const ids = ['face', 'seal', 'side-left', 'side-right', 'bottom'];
        const polygons = profiles.envelope.paths[0].panels.map(d => contours(d, y0)[0].points);
        const slit = cuts[1].points;
        for (const panel of result.panels) {
            panel.polygon = polygons[ids.indexOf(panel.id)];
            if (panel.id === 'bottom') panel.slits = slit.slice(1).map((b,i) => ({ a: slit[i], b }));
            if (panel.hinge) {
                const align = (a: Pt) => pt(a.x, (a.y < 110 ? 55 : 165.2) - y0);
                panel.hinge = { ...panel.hinge, a: align(panel.hinge.a), b: align(panel.hinge.b) };
            }
        }
    }
    return {
        ...result,
        cutPath: cuts.map(c => c.path).join(' '),
        creasePaths: row.scores.map(([x,y,u,v]) => segmentToPath({ a: pt(x, y-y0), b: pt(u, v-y0) })),
        bleedPath: margin ? contours(margin.bleed, y0, bleed).map(c => c.path).join(' ') : bleed ? result.bleedPath : '',
        dxfBleed: bleed > 0,
    };
}
