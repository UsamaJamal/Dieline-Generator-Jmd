import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { arcPoints, bounds, polygonToPath, pt, segmentToPath, signedArea, union } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import profiles from '../reference/macaron-10263003-editor.json';
import { roundedRect } from './options';

const order = ['glue', 'back', 'side-1', 'front', 'side-2', 'top-dust-1', 'bottom-dust-1',
    'top-dust-2', 'bottom-dust-2', 'top-lid', 'top-tuck', 'bottom-lid', 'bottom-tuck'];

// Reconstruct the sheet from the editor's individual faces. Neither the
// aggregate cut nor the score list is used here. Both are checked separately
// by the DXF comparison at the same Manufacture size and caliper.
export function measuredMacaron(p: BoxParams, panels: Panel[], sizes: DielineResult['sizes'], bleed: number): DielineResult | undefined {
    const stock = p.measuredEditorStock;
    if (!stock || !Object.hasOwn(profiles, stock) || p.construction !== 'folding' || p.unit !== 'mm'
        || p.length !== 60 || p.width !== 60 || p.depth !== 180 || !p.flapSizes?.standard
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([k, v]) => !['standard', 'bleed'].includes(k) && v !== undefined)) return;
    const row = profiles[stock as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) > 1e-7) return;
    const panel = (id: string) => panels.find(v => v.id === id)!;
    const size = (id: string) => bounds([panel(id).polygon]);
    const score = (id: string, a: Pt, b: Pt) => { panel(id).hinge = { a, b }; };
    row.faces.forEach((path, i) => {
        const face = panel(order[i]);
        const points = svgPathToPolylines(path, { precise: true })[0].pts;
        const corners = points.filter((v, j) => !j || Math.hypot(v.x - points[j - 1].x, v.y - points[j - 1].y) > .0005);
        if (corners[0].x === corners.at(-1)!.x && corners[0].y === corners.at(-1)!.y) corners.pop();
        // The dust flaps start and end on their own crease, including
        // the fractional-width shoulder at the circular wall relief.
        if (face.id.includes('-dust-')) score(face.id, corners[0], corners.at(-1)!);
        face.polygon = signedArea(corners) * signedArea(face.polygon) < 0 ? corners.reverse() : corners;
    });

    const back = size('back'), front = size('front');
    score('glue', pt(back.minX, back.minY), pt(back.minX, back.maxY));
    score('back', pt(back.maxX, back.minY), pt(back.maxX, back.maxY));
    score('side-1', pt(front.minX, front.minY), pt(front.minX, front.maxY));
    score('side-2', pt(front.maxX, front.minY), pt(front.maxX, front.maxY));
    const window = roundedRect(front.minX + p.length / 6, front.minY + p.depth / 9, p.length * 2 / 3, p.depth * 7 / 9, 2, 24);
    panel('front').holes = [window];

    const locks: Pt[][] = [];
    const t = row.t;
    for (const end of ['top', 'bottom']) {
        const lid = end + '-lid', tuck = end + '-tuck';
        const top = end === 'top';
        const sign = top ? 1 : -1;
        const base = top ? front.minY : front.maxY;
        const shoulder = top ? size(lid).minY : size(lid).maxY;
        const neck = top ? size(tuck).maxY : size(tuck).minY;
        score(lid, pt(front.minX, base), pt(front.maxX, base));
        score(tuck, pt(front.minX + 6, neck), pt(front.maxX - 6, neck));
        // Leave a full board thickness to the back wall while inserting the tongue.
        const clearance = p.width - Math.abs(neck - base) - t;
        if (clearance > 1e-7) panel(tuck).tuckInsertionClearance = clearance;
        // Each lock turns around a one-caliper quarter circle, then
        // continues into the lid. Nick depths use 0.05 mm increments.
        panel(lid).slits = [1, -1].map(side => {
            const x = side === 1 ? front.minX : front.maxX;
            const lockX = x + side * 6;
            const centre = pt(lockX - side * t, shoulder + sign * t);
            const arc = arcPoints(centre, t, -sign * Math.PI / 2, side === 1 ? 0 : -sign * Math.PI, 16);
            const tip = pt(lockX, neck + sign * Math.round(20 * t) / 20);
            locks.push([pt(x + side * t, shoulder), ...arc, tip]);
            return { a: pt(lockX, neck), b: tip };
        });
    }
    const measuredMargin = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { sizes, bleed: measuredMargin ? 0 : bleed, tidyBleed: true });
    const perimeter = union(sheet.panels.map(p => p.polygon));
    const margin = measuredMargin
        ? svgPathToPolylines(row.bleed, { precise: true }).map(c => polygonToPath(c.pts.map(q => pt(q.x - bleed, q.y - bleed)))).join(' ')
        : sheet.bleedPath;
    return {
        ...sheet, bleed, dxfBleed: bleed > 0, bleedPath: bleed ? margin : '',
        cutPath: [...perimeter.map(polygonToPath), ...locks.map(c => polygonToPath(c).replace(/ Z$/, '')), polygonToPath(window)].join(' '),
        creasePaths: sheet.panels.flatMap(p => p.hinge ? [segmentToPath(p.hinge)] : []),
    };
}
