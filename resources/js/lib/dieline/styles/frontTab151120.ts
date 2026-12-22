import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { polygonToPath, pt, segmentToPath } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import profiles from '../reference/front-tab-151120-editor.json';

// Face and crease indices in Pacdora 151120 Manufacture. The lid is wider
// than the base, and its side hinges start partway around the relief arcs.
const walls: [id: string, face: number, score?: number][] = [
    ['front', 0, 4], ['base', 1], ['back', 2, 6], ['lid', 3, 10], ['lid-front-tab', 4, 14],
    ['front-left', 5, 1], ['front-right', 6, 2], ['base-left', 7, 7], ['base-right', 8, 5],
    ['back-left', 9, 11], ['back-right', 10, 9], ['lid-left', 11, 15], ['lid-right', 12, 13],
    ['lid-front-tab-left', 13, 18], ['lid-front-tab-right', 14, 17],
];
const corners: [parent: string, end: string, face: number, score: number][] = [
    ['base-left', 'front', 15, 21], ['base-left', 'back', 16, 20],
    ['base-right', 'front', 17, 22], ['base-right', 'back', 18, 23],
    ['lid-left', 'front', 19, 24], ['lid-right', 'front', 20, 25],
];

export function measuredFrontTab(p: BoxParams, panels: Panel[]): DielineResult | undefined {
    if (!p.frontTab151120 || p.style !== 'flip-top' || p.construction !== 'folding' || p.unit !== 'mm'
        || p.length !== 380 || p.width !== 290 || p.depth !== 57 || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes ?? {}).some(([k, v]) => k !== 'bleed' && v !== undefined)) return;
    const stock = p.measuredEditorStock ?? 'white-350g';
    const key = stock === 'corrugated-custom' && p.thickness < 1 ? stock + '-' + p.thickness : stock;
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) > 1e-7) return;

    const scores = row.scores.map(([x, y, u, v]) => ({ a: pt(x, y), b: pt(u, v) }));
    const cuts = svgPathToPolylines(row.cut, { precise: true });
    const faces = row.faces.map(path => {
        const pts = svgPathToPolylines(path, { precise: true })[0].pts;
        // The source explicitly returns to the first vertex before Z.
        if (Math.hypot(pts[0].x - pts.at(-1)!.x, pts[0].y - pts.at(-1)!.y) < .0005) pts.pop();
        return pts;
    });
    for (const [id, face, score] of walls) {
        const panel = panels.find(item => item.id === id)!;
        panel.polygon = faces[face];
        if (score !== undefined) panel.hinge = scores[score];
        delete panel.creases;
        if (id === 'front') {
            panel.slits = cuts.slice(1).flatMap(({ pts }) => pts.slice(1).map((b, i) => ({ a: pts[i], b })));
        }
    }
    // The six diagonal scores outline separate corner faces. Keep them in
    // the plane of their side walls throughout the existing closure stages.
    for (const [parentId, end, face, score] of corners) {
        panels.push({
            id: parentId + '-' + end, name: parentId + ' ' + end + ' gusset',
            parentId, polygon: faces[face], hinge: scores[score], foldAngle: 0, side: 'inside',
        });
    }

    const value = p.flapSizes?.bleed;
    const bleed = value !== undefined && Number.isFinite(value) ? Math.max(0, Math.min(10, value)) : row.bleedMm;
    const measured = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measured ? 0 : bleed, tidyBleed: true });
    const margin = measured
        ? svgPathToPolylines(row.bleed, { precise: true }).map(path => polygonToPath(path.pts.map(q => pt(q.x - bleed, q.y - bleed)))).join(' ')
        : sheet.bleedPath;
    return {
        ...sheet, bleed, dxfBleed: bleed > 0, bleedPath: bleed ? margin : '',
        cutPath: cuts.map(c => {
            const path = polygonToPath(c.pts);
            return c.closed ? path : path.replace(/ Z$/, '');
        }).join(' '),
        creasePaths: scores.map(segmentToPath),
    };
}
