import type { DielineResult, DielineSizeSpec, Panel, Pt } from '@/types/design';
import { bounds, distance, offset, polygonToPath, polygonsToPath, pt, rect, segmentToPath, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import type { gift15001103Row } from './gift15001103Profile';
import { hinge } from './parts';

type Reading = NonNullable<ReturnType<typeof gift15001103Row>>;

// The front is at the left. Single-score sheets omit the two narrow
// side returns. The remaining faces keep the existing artwork IDs.
const layout: Record<string, [face: number, score?: number]> = {
    lid: [0, 3], 'lid-dust-left': [1, 0], 'lid-dust-right': [2, 2], 'lid-front': [3, 1],
    'lid-front-ear-left': [4, 4], 'lid-front-ear-right': [5, 5],
    back: [6, 8], front: [7, 11], 'ear-front-left': [8, 10], 'ear-front-right': [9, 9],
    'ear-back-left': [10, 6], 'ear-back-right': [11, 7], base: [12],
    'side-left': [13, 12], 'side-right': [14, 15],
    'side-left-roll': [15, 18], 'side-right-roll': [16, 19],
    'side-left-inner': [17, 20], 'side-right-inner': [18, 21],
};

function polygon(points: Pt[]) {
    const ring = points.filter((p, i) => !i || distance(p, points[i - 1]) > 1e-6);
    if (distance(ring[0], ring.at(-1)!) < 1e-6) ring.pop();
    return signedArea(ring) < 0 ? ring.reverse() : ring;
}

const guides = new WeakMap<Reading, string>();

export function gift15001103Sheet(row: Reading, panels: Panel[], sizes: DielineSizeSpec, bleed: number): DielineResult {
    const parse = (path: string) => svgPathToPolylines(path, { precise: true, arcSegments: 384 });
    const scores = row.scores.map(([x, y, u, v]) => hinge(pt(x, y), pt(u, v)));
    const cuts = parse(row.cut);
    for (const panel of panels) {
        const [face, score] = layout[panel.id];
        const skip = face >= 17 && row.faces.length === 17 ? 2 : 0;
        panel.polygon = polygon(parse(row.faces[face - skip])[0].pts);
        if (panel.id === 'base') {
            if (cuts[1].closed) {
                const { minX, minY, width, height } = bounds([panel.polygon]);
                panel.polygon = rect(minX, minY, width, height);
                // On the 0.001 mm mask grid a denser tangent can round flat
                // onto the score. Keep the exported knife at full precision.
                panel.holes = svgPathToPolylines(row.cut, { arcSegments: 96 }).slice(1).map(c => polygon(c.pts));
            } else {
                // Paper uses open knife slits shared with the side faces.
                delete panel.holes;
            }
        }
        if (score === undefined) continue;
        const index = score - skip;
        const split = score === 12 || score === 15;
        if (split) panel.creases = scores.slice(index, index + 3);
        const a = scores[index].a;
        const b = scores[split ? index + 2 : index].b;
        // Keep each panel's existing direction after the quarter-turn.
        const axis = panel.hinge!;
        const reverse = (b.x - a.x) * (axis.b.x - axis.a.x) + (b.y - a.y) * (axis.b.y - axis.a.y) < 0;
        panel.hinge = reverse ? hinge(b, a) : hinge(a, b);
    }
    const cutPath = cuts.map(path => {
        const d = polygonToPath(path.pts);
        return path.closed ? d : d.replace(/ Z$/, '');
    }).join(' ');
    const creasePaths = scores.map(segmentToPath);
    const bleedPath = bleed === row.bleedMm
        ? polygonsToPath(parse(row.bleed).map(c => c.pts.map(p => pt(p.x - bleed, p.y - bleed))))
        : bleed > 0 ? polygonsToPath(offset(panels.map(p => p.polygon), bleed, true)) : '';
    let safePath = guides.get(row);
    if (safePath === undefined) {
        safePath = polygonsToPath(offset(row.faces.map(d => polygon(svgPathToPolylines(d)[0].pts)), -SAFE_MM));
        guides.set(row, safePath);
    }
    const { width, height } = bounds([cuts[0].pts]);
    return { panels, cutPath, creasePaths, bleedPath, dxfBleed: bleed > 0, safePath, bleed, sizes,
        foldPlane: 'center', overallSize: { width, height } };
}
