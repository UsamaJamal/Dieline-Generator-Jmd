import type { BoxParams, DielineResult } from '@/types/design';
import { bounds, polygonToPath, pt, segmentToPath } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import drawings from '../reference/hook-tongue-editor-20261221.json';

// Manufacture mm at the measured size only. The paper and flute grades
// share some contours but don't necessarily have the same closure slots.
export function stockDrawing(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!stock || p.unit !== 'mm' || p.construction === 'rigid' || !p.flapSizes?.standard ||
        Object.values(p.options ?? {}).some(Boolean) ||
        Object.entries(p.flapSizes).some(([k,v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)) return;
    const source = p.style === 'hook-window' ? drawings['square-hanging-toy-box-with-window']
        : p.style === 'tuck-tongue-inserts' ? drawings[p.style] : undefined;
    if (!source || !Object.hasOwn(source.stocks, stock)) return;
    const grade = (source.stocks as Record<string, { t: number; index: number }>)[stock];
    if ([...source.input, grade.t].some((n,i) => Math.abs(n - [p.length,p.width,p.depth,p.thickness][i]) > 1e-7)) return;
    return source.paths[grade.index];
}

function linework(data: string, margin = 0) {
    return svgPathToPolylines(data, { precise: true }).map(({pts, closed}) => {
        const points = pts.map(p => pt(p.x - margin, p.y - margin));
        const last = points.at(-1)!;
        if (closed && Math.hypot(points[0].x-last.x, points[0].y-last.y) < 1e-7) points.pop();
        const path = polygonToPath(points);
        return { points, path: closed ? path : path.replace(/ Z$/, '') };
    });
}

export function hookTongueEditor(p: BoxParams, sheet: DielineResult): DielineResult {
    const row = stockDrawing(p);
    if (!row) return sheet;
    const cuts = linework(row.cut);
    const {width, height} = bounds(cuts.map(c => c.points));
    const bleed = sheet.bleed ?? row.bleedMm;
    // The doubled hook has one shared score drawn twice in the editor.
    // Only one pass of the scoring tool is needed there.
    const scores = row.scores.map(([x,y,u,v]) => segmentToPath({a:pt(x,y), b:pt(u,v)}));
    return {
        ...sheet,
        cutPath: cuts.map(c => c.path).join(' '),
        overallSize: {width, height},
        creasePaths: [...new Set(scores)],
        bleedPath: bleed === 0 ? '' : bleed === row.bleedMm ? linework(row.bleed, bleed).map(c => c.path).join(' ') : sheet.bleedPath,
        dxfBleed: bleed > 0,
    };
}
