import type { DielineResult, Panel, Pt } from '@/types/design';
import { bounds, distance, mergeSegments, offset, polygonEdges, polygonsToPath, pt, segmentToPath, segmentsToPath, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { hinge } from './parts';

type Reading = {
    faces: string[]; cut: string; scores: number[][]; bleed: string; bleedMm: number; originY?: number;
};
type Profile = {
    layout: Record<string, [face: number, score?: number, secondScore?: number]>;
    openings: Record<string, number>;
    arcSegments: number;
    adjust?: (panel: (id: string) => Panel) => ReturnType<typeof hinge>[];
};

// The editor masks each handle as a U around its grip. Its axis spans
// two scores, with an exposed cut along the intervening roof edge.
function polygon(points: Pt[]) {
    const ring = points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 1e-6);
    if (distance(ring[0], ring.at(-1)!) < 1e-6) ring.pop();
    return signedArea(ring) < 0 ? ring.reverse() : ring;
}

/** Apply measured geometry to the template's existing panel IDs and fold tree. */
export function measuredHandleSheet(row: Reading, { layout, openings, arcSegments, adjust }: Profile) {
    const dy = -(row.originY ?? 0);
    const point = (p: Pt) => pt(p.x, p.y + dy);
    const parse = (path: string) => svgPathToPolylines(path, { precise: true, arcSegments });
    // The preview inset depends only on the recorded masks.
    let safeGuide: string | undefined;
    return (panels: Panel[], bleed = row.bleedMm): DielineResult => {
        const panel = (id: string) => panels.find(p => p.id === id)!;
        const scores = row.scores.map(([x, y, u, v]) => x > u || (x === u && y > v)
            ? hinge(pt(u, v + dy), pt(x, y + dy)) : hinge(pt(x, y + dy), pt(u, v + dy)));
        for (const [id, [face, score, second]] of Object.entries(layout)) {
            const p = panel(id);
            p.polygon = polygon(parse(row.faces[face])[0].pts.map(point));
            if (score === undefined) continue;
            if (second === undefined) p.hinge = scores[score];
            else {
                delete p.holes;
                p.creases = [scores[score], scores[second]];
                p.hinge = hinge(scores[score].a, scores[second].b);
            }
        }
        const cuts = parse(row.cut);
        const holes = Object.entries(openings).map(([id, index]) => {
            const ring = polygon(cuts[index].pts.map(point));
            panel(id).holes = [ring];
            return ring;
        });
        const joins = adjust?.(panel) ?? [];
        const outline = mergeSegments(panels.flatMap(p => polygonEdges(p.polygon)), [...scores, ...joins]);
        const cutPath = segmentsToPath(outline) + ' ' + polygonsToPath(holes);
        const creasePaths = scores.map(segmentToPath);
        const bleedPath = bleed === row.bleedMm
            ? polygonsToPath(parse(row.bleed).map(path => path.pts.map(p => pt(p.x - bleed, p.y - bleed + dy))))
            : bleed > 0 ? polygonsToPath(offset(panels.filter(p => p.id !== 'glue').map(p => p.polygon), bleed, true)) : '';
        const safePath = safeGuide ??= polygonsToPath(offset(
            row.faces.map(face => polygon(svgPathToPolylines(face)[0].pts.map(point))), -SAFE_MM,
        ));
        const { width, height } = bounds(panels.map(p => p.polygon));
        return { panels, cutPath, creasePaths, safePath, bleed, bleedPath, dxfBleed: bleed > 0, overallSize: { width, height } };
    };
}
